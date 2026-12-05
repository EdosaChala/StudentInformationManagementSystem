import {
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams } from "react-router-dom";

import {
  getMyCourseSlips,
  getMyCourseSlip,
  downloadCourseSlipPdf,
} from "../services/courseSlipService";

import "./MyCourseSlips.css";

/* =========================================================
   STATUS LABEL
========================================================= */

function formatStatus(status) {
  return String(status || "UNKNOWN")
    .replaceAll("_", " ")
    .replace(
      /\b\w/g,
      (character) =>
        character.toUpperCase()
    );
}

/* =========================================================
   NUMBER FORMAT
========================================================= */

function numberValue(value) {
  const parsed =
    Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : 0;
}

function formatNumber(value, digits = 2) {
  return numberValue(
    value
  ).toFixed(digits);
}

/* =========================================================
   DATE FORMAT
========================================================= */

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "—";
  }

  return date.toLocaleDateString(
    undefined,
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );
}

/* =========================================================
   STUDENT NAME
========================================================= */

function getStudentName(student) {
  const first =
    String(
      student?.firstName || ""
    ).trim();

  const last =
    String(
      student?.lastName || ""
    ).trim();

  return (
    `${first} ${last}`.trim() ||
    student?.user?.firstName ||
    student?.user?.email ||
    "Student"
  );
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

function MyCourseSlips() {
  const { id: urlSlipId } = useParams();

  const [
    slips,
    setSlips,
  ] = useState([]);

  const [
    selectedSlip,
    setSelectedSlip,
  ] = useState(null);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    loadingSlipId,
    setLoadingSlipId,
  ] = useState(null);

  const [
    downloading,
    setDownloading,
  ] = useState(false);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    success,
    setSuccess,
  ] = useState("");

  /* =======================================================
     LOAD ALL STUDENT SLIPS
  ======================================================= */

  async function loadSlips(
    showRefreshState = false
  ) {
    try {
      if (showRefreshState) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response =
        await getMyCourseSlips();

      const rows =
        Array.isArray(
          response?.slips
        )
          ? response.slips
          : [];

      setSlips(rows);

      /*
        Automatically select the latest slip.
      */

      if (
        rows.length > 0
      ) {
        const existingSelectedId =
          selectedSlip?.id;

        const selectedExists =
          rows.some(
            (slip) =>
              Number(
                slip.id
              ) ===
              Number(
                existingSelectedId
              )
          );

        const targetSlip =
          urlSlipId &&
          rows.some(
            (slip) =>
              Number(slip.id) ===
              Number(urlSlipId)
          )
            ? rows.find(
                (slip) =>
                  Number(slip.id) ===
                  Number(urlSlipId)
              )
            : selectedExists
            ? rows.find(
                (slip) =>
                  Number(
                    slip.id
                  ) ===
                  Number(
                    existingSelectedId
                  )
              )
            : rows[0];

        if (targetSlip) {
          await loadSlipDetails(
            targetSlip.id
          );
        }
      } else {
        setSelectedSlip(
          null
        );
      }
    } catch (err) {
      console.error(
        "loadSlips error:",
        err
      );

      setError(
        err.message ||
          "Failed to load your course slips."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  /* =======================================================
     LOAD ONE SLIP
  ======================================================= */

  async function loadSlipDetails(
    slipId
  ) {
    try {
      setLoadingSlipId(
        slipId
      );

      setError("");

      const response =
        await getMyCourseSlip(
          slipId
        );

      if (!response?.slip) {
        throw new Error(
          "Course slip data was not returned by the server."
        );
      }

      setSelectedSlip(
        response.slip
      );
    } catch (err) {
      console.error(
        "loadSlipDetails error:",
        err
      );

      setError(
        err.message ||
          "Failed to load the selected course slip."
      );
    } finally {
      setLoadingSlipId(
        null
      );
    }
  }

  /* =======================================================
     INITIAL LOAD
  ======================================================= */

  useEffect(() => {
    loadSlips();
  }, [urlSlipId]);

  /* =======================================================
     SELECT SLIP
  ======================================================= */

  async function handleSelectSlip(
    slipId
  ) {
    setSuccess("");

    await loadSlipDetails(
      slipId
    );
  }

  /* =======================================================
     DOWNLOAD PDF
  ======================================================= */

  async function handleDownloadPdf() {
    if (
      !selectedSlip?.id
    ) {
      return;
    }

    try {
      setDownloading(true);

      setError("");
      setSuccess("");

      const blob =
        await downloadCourseSlipPdf(
          selectedSlip.id
        );

      if (
        !blob ||
        blob.size === 0
      ) {
        throw new Error(
          "The server returned an empty PDF."
        );
      }

      const url =
        window.URL.createObjectURL(
          blob
        );

      const studentId =
        selectedSlip.student
          ?.studentId ||
        selectedSlip.studentId ||
        "student";

      const academicYear =
        selectedSlip.batch
          ?.academicTerm
          ?.academicYear ||
        "academic-year";

      const semester =
        selectedSlip.batch
          ?.academicTerm
          ?.semester ||
        "semester";

      const filename =
        `course-slip-${studentId}-${academicYear}-S${semester}.pdf`;

      const anchor =
        document.createElement(
          "a"
        );

      anchor.href =
        url;

      anchor.download =
        filename;

      document.body.appendChild(
        anchor
      );

      anchor.click();

      document.body.removeChild(
        anchor
      );

      window.URL.revokeObjectURL(
        url
      );

      setSuccess(
        "Course slip PDF downloaded successfully."
      );

      /*
        Update local status so the UI reflects
        that the document was downloaded.
      */

      setSelectedSlip(
        (current) =>
          current
            ? {
                ...current,
                status:
                  "DOWNLOADED",
                downloadedAt:
                  new Date().toISOString(),
              }
            : current
      );

      setSlips(
        (current) =>
          current.map(
            (slip) =>
              Number(
                slip.id
              ) ===
              Number(
                selectedSlip.id
              )
                ? {
                    ...slip,
                    status:
                      "DOWNLOADED",
                    downloadedAt:
                      new Date().toISOString(),
                  }
                : slip
          )
      );
    } catch (err) {
      console.error(
        "handleDownloadPdf error:",
        err
      );

      setError(
        err.message ||
          "Failed to download course slip PDF."
      );
    } finally {
      setDownloading(false);
    }
  }

  /* =======================================================
     PRINT
  ======================================================= */

  function handlePrint() {
    if (
      !selectedSlip
    ) {
      return;
    }

    setError("");
    setSuccess("");

    window.print();
  }

  /* =======================================================
     TOTALS
  ======================================================= */

  const totals =
    useMemo(() => {
      const items =
        Array.isArray(
          selectedSlip?.items
        )
          ? selectedSlip.items
          : [];

      return items.reduce(
        (result, item) => {
          result.creditHours +=
            numberValue(
              item.creditHours
            );

          result.lectureHours +=
            numberValue(
              item.lectureHours
            );

          result.labHours +=
            numberValue(
              item.labHours
            );

          result.tutorialHours +=
            numberValue(
              item.tutorialHours
            );

          result.hsHours +=
            numberValue(
              item.hsHours
            );

          return result;
        },
        {
          creditHours: 0,
          lectureHours: 0,
          labHours: 0,
          tutorialHours: 0,
          hsHours: 0,
        }
      );
    }, [selectedSlip]);

  /* =======================================================
     LOADING
  ======================================================= */

  if (loading) {
    return (
      <div className="my-course-slips-page">
        <div className="my-course-slips-loading">
          <div className="loading-spinner" />

          <h2>
            Loading Course Slips
          </h2>

          <p>
            Please wait while your academic
            course slips are loaded.
          </p>
        </div>
      </div>
    );
  }

  /* =======================================================
     MAIN RENDER
  ======================================================= */

  return (
    <div className="my-course-slips-page">
      {/* ===================================================
          PAGE HEADER
      =================================================== */}

      <header className="my-course-slips-header no-print">
        <div>
          <div className="page-eyebrow">
            STUDENT ACADEMIC SERVICES
          </div>

          <h1>
            My Course Slip
          </h1>

          <p>
            View your generated course slips,
            course details, academic workload,
            and printable academic document.
          </p>
        </div>

        <button
          type="button"
          className="refresh-button"
          onClick={() =>
            loadSlips(true)
          }
          disabled={refreshing}
        >
          <span
            className={
              refreshing
                ? "button-spinner"
                : ""
            }
          >
            ↻
          </span>

          {refreshing
            ? "Refreshing..."
            : "Refresh"}
        </button>
      </header>

      {/* ===================================================
          ALERTS
      =================================================== */}

      {error && (
        <div
          className="course-slip-message error no-print"
          role="alert"
        >
          <span className="message-icon">
            !
          </span>

          <div>
            <strong>
              Request failed
            </strong>

            <p>
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setError("")
            }
            className="message-close"
            aria-label="Close error"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div
          className="course-slip-message success no-print"
          role="status"
        >
          <span className="message-icon">
            ✓
          </span>

          <div>
            <strong>
              Success
            </strong>

            <p>
              {success}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setSuccess("")
            }
            className="message-close"
            aria-label="Close success message"
          >
            ×
          </button>
        </div>
      )}

      {/* ===================================================
          NO SLIPS
      =================================================== */}

      {slips.length ===
      0 ? (
        <section className="course-slip-empty no-print">
          <div className="empty-icon">
            📑
          </div>

          <h2>
            No Course Slip Available
          </h2>

          <p>
            Your Department has not generated
            a course slip for your current
            academic placement yet.
          </p>

          <button
            type="button"
            className="refresh-button"
            onClick={() =>
              loadSlips(true)
            }
            disabled={refreshing}
          >
            {refreshing
              ? "Checking..."
              : "Check Again"}
          </button>
        </section>
      ) : (
        <div className="course-slip-workspace">
          {/* =================================================
              LEFT: SLIP HISTORY
          ================================================= */}

          <aside className="slip-history-panel no-print">
            <div className="panel-header">
              <div>
                <h2>
                  Course Slips
                </h2>

                <span>
                  {slips.length} document
                  {slips.length === 1
                    ? ""
                    : "s"}
                </span>
              </div>
            </div>

            <div className="slip-history-list">
              {slips.map(
                (slip) => {
                  const isActive =
                    Number(
                      selectedSlip?.id
                    ) ===
                    Number(
                      slip.id
                    );

                  const isLoading =
                    Number(
                      loadingSlipId
                    ) ===
                    Number(
                      slip.id
                    );

                  return (
                    <button
                      key={
                        slip.id
                      }
                      type="button"
                      className={`slip-history-card ${
                        isActive
                          ? "active"
                          : ""
                      }`}
                      onClick={() =>
                        handleSelectSlip(
                          slip.id
                        )
                      }
                      disabled={
                        isLoading
                      }
                    >
                      <div className="history-card-top">
                        <span className="history-document-icon">
                          📄
                        </span>

                        <span
                          className={`status-badge ${String(
                            slip.status ||
                              "GENERATED"
                          ).toLowerCase()}`}
                        >
                          {formatStatus(
                            slip.status
                          )}
                        </span>
                      </div>

                      <strong>
                        Year{" "}
                        {
                          slip.batch
                            ?.yearLevel
                        }
                        {" • "}
                        Semester{" "}
                        {
                          slip.batch
                            ?.academicTerm
                            ?.semester
                        }
                      </strong>

                      <span>
                        Academic Year{" "}
                        {
                          slip.batch
                            ?.academicTerm
                            ?.academicYear
                        }
                      </span>

                      <small>
                        Generated{" "}
                        {
                          formatDate(
                            slip.generatedAt
                          )
                        }
                      </small>
                    </button>
                  );
                }
              )}
            </div>
          </aside>

          {/* =================================================
              RIGHT: DOCUMENT
          ================================================= */}

          <main className="course-slip-document-area">
            {selectedSlip ? (
              <>
                {/* ===========================================
                    ACTIONS
                =========================================== */}

                <div className="document-toolbar no-print">
                  <div>
                    <span className="document-status-label">
                      Status
                    </span>

                    <span
                      className={`status-badge large ${String(
                        selectedSlip.status ||
                          "GENERATED"
                      ).toLowerCase()}`}
                    >
                      {formatStatus(
                        selectedSlip.status
                      )}
                    </span>
                  </div>

                  <div className="document-actions">
                    <button
                      type="button"
                      className="secondary-action"
                      onClick={
                        handlePrint
                      }
                    >
                      🖨 Print
                    </button>

                    <button
                      type="button"
                      className="primary-action"
                      onClick={
                        handleDownloadPdf
                      }
                      disabled={
                        downloading
                      }
                    >
                      {downloading ? (
                        <>
                          <span className="button-spinner" />
                          Preparing PDF...
                        </>
                      ) : (
                        <>
                          ↓ Download PDF
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* ===========================================
                    PRINTABLE DOCUMENT
                =========================================== */}

                <article className="course-slip-paper">
                  {/* -----------------------------------------
                      UNIVERSITY HEADER
                  ----------------------------------------- */}

                  <div className="paper-header">
                    <div className="paper-brand">
                      <div className="paper-logo">
                        SIMS
                      </div>

                      <div>
                        <div className="paper-university">
                          MEKDELA AMBA UNIVERSITY
                        </div>

                        <div className="paper-department">
                          {
                            selectedSlip
                              .batch
                              ?.department
                              ?.name ||
                            "Department"
                          }
                        </div>
                      </div>
                    </div>

                    <div className="paper-title-area">
                      <h1>
                        COURSE SLIP
                      </h1>

                      <p>
                        Student Academic Registration
                        Document
                      </p>
                    </div>
                  </div>

                  {/* -----------------------------------------
                      STUDENT INFORMATION
                  ----------------------------------------- */}

                  <section className="paper-section">
                    <div className="section-heading">
                      STUDENT INFORMATION
                    </div>

                    <div className="student-information-grid">
                      <InfoField
                        label="Student ID"
                        value={
                          selectedSlip
                            .student
                            ?.studentId
                        }
                      />

                      <InfoField
                        label="Student Name"
                        value={getStudentName(
                          selectedSlip.student
                        )}
                      />

                      <InfoField
                        label="Program"
                        value={
                          selectedSlip
                            .student
                            ?.program
                            ?.name
                        }
                      />

                      <InfoField
                        label="Curriculum"
                        value={
                          selectedSlip
                            .student
                            ?.curriculum
                            ?.name
                        }
                      />

                      <InfoField
                        label="Academic Year"
                        value={
                          selectedSlip
                            .batch
                            ?.academicTerm
                            ?.academicYear
                        }
                      />

                      <InfoField
                        label="Semester"
                        value={
                          selectedSlip
                            .batch
                            ?.academicTerm
                            ?.semester
                        }
                      />

                      <InfoField
                        label="Year of Study"
                        value={
                          selectedSlip
                            .batch
                            ?.yearLevel
                        }
                      />

                      <InfoField
                        label="Slip Status"
                        value={formatStatus(
                          selectedSlip.status
                        )}
                      />
                    </div>
                  </section>

                  {/* -----------------------------------------
                      COURSE TABLE
                  ----------------------------------------- */}

                  <section className="paper-section">
                    <div className="section-heading">
                      REGISTERED COURSES
                    </div>

                    {(
                      selectedSlip.items ||
                      []
                    ).length === 0 ? (
                      <div className="paper-empty">
                        No courses are included
                        in this course slip.
                      </div>
                    ) : (
                      <div className="paper-table-container">
                        <table className="course-slip-table">
                          <thead>
                            <tr>
                              <th>
                                #
                              </th>

                              <th>
                                Course Code
                              </th>

                              <th className="course-name-column">
                                Course Name
                              </th>

                              <th>
                                Credit
                              </th>

                              <th>
                                Lecture
                              </th>

                              <th>
                                Lab
                              </th>

                              <th>
                                Tutorial
                              </th>

                              <th>
                                HS
                              </th>

                              <th>
                                Category
                              </th>

                              <th>
                                Option
                              </th>

                              <th>
                                Remark
                              </th>
                            </tr>
                          </thead>

                          <tbody>
                            {(
                              selectedSlip.items ||
                              []
                            )
                              .slice()
                              .sort(
                                (
                                  first,
                                  second
                                ) =>
                                  numberValue(
                                    first.sequenceNo
                                  ) -
                                  numberValue(
                                    second.sequenceNo
                                  )
                              )
                              .map(
                                (
                                  item,
                                  index
                                ) => (
                                  <tr
                                    key={
                                      item.id ||
                                      `${item.courseId}-${index}`
                                    }
                                  >
                                    <td>
                                      {item.sequenceNo ||
                                        index +
                                          1}
                                    </td>

                                    <td className="course-code-cell">
                                      {
                                        item.courseCode
                                      }
                                    </td>

                                    <td className="course-name-cell">
                                      {
                                        item.courseName
                                      }
                                    </td>

                                    <td className="number-cell">
                                      {formatNumber(
                                        item.creditHours
                                      )}
                                    </td>

                                    <td className="number-cell">
                                      {formatNumber(
                                        item.lectureHours,
                                        1
                                      )}
                                    </td>

                                    <td className="number-cell">
                                      {formatNumber(
                                        item.labHours,
                                        1
                                      )}
                                    </td>

                                    <td className="number-cell">
                                      {formatNumber(
                                        item.tutorialHours,
                                        1
                                      )}
                                    </td>

                                    <td className="number-cell">
                                      {formatNumber(
                                        item.hsHours,
                                        1
                                      )}
                                    </td>

                                    <td>
                                      {
                                        item.category ||
                                        "—"
                                      }
                                    </td>

                                    <td>
                                      {
                                        item.option ||
                                        "—"
                                      }
                                    </td>

                                    <td>
                                      {
                                        item.remark ||
                                        "—"
                                      }
                                    </td>
                                  </tr>
                                )
                              )}
                          </tbody>

                          <tfoot>
                            <tr>
                              <td
                                colSpan={
                                  3
                                }
                              >
                                TOTAL
                              </td>

                              <td className="number-cell">
                                {formatNumber(
                                  totals.creditHours
                                )}
                              </td>

                              <td className="number-cell">
                                {formatNumber(
                                  totals.lectureHours,
                                  1
                                )}
                              </td>

                              <td className="number-cell">
                                {formatNumber(
                                  totals.labHours,
                                  1
                                )}
                              </td>

                              <td className="number-cell">
                                {formatNumber(
                                  totals.tutorialHours,
                                  1
                                )}
                              </td>

                              <td className="number-cell">
                                {formatNumber(
                                  totals.hsHours,
                                  1
                                )}
                              </td>

                              <td
                                colSpan={
                                  3
                                }
                              />
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* -----------------------------------------
                      DOCUMENT SUMMARY
                  ----------------------------------------- */}

                  <section className="document-summary">
                    <div className="summary-box">
                      <span>
                        Total Courses
                      </span>

                      <strong>
                        {
                          selectedSlip
                            .items
                            ?.length || 0
                        }
                      </strong>
                    </div>

                    <div className="summary-box">
                      <span>
                        Total Credits
                      </span>

                      <strong>
                        {formatNumber(
                          totals.creditHours
                        )}
                      </strong>
                    </div>

                    <div className="summary-box">
                      <span>
                        Status
                      </span>

                      <strong>
                        {formatStatus(
                          selectedSlip.status
                        )}
                      </strong>
                    </div>
                  </section>

                  {/* -----------------------------------------
                      REMARKS
                  ----------------------------------------- */}

                  <section className="paper-section remarks-section">
                    <div className="section-heading">
                      REMARKS
                    </div>

                    <div className="remarks-box">
                      {selectedSlip
                        .batch
                        ?.notes ||
                        "No additional remarks."}
                    </div>
                  </section>

                  {/* -----------------------------------------
                      SIGNATURES
                  ----------------------------------------- */}

                  <section className="signature-section">
                    <div className="signature-block">
                      <strong>
                        Department Head
                      </strong>

                      <div className="signature-line">
                        ______________________________
                      </div>

                      <span>
                        Signature
                      </span>
                    </div>

                    <div className="signature-block">
                      <strong>
                        Student
                      </strong>

                      <div className="signature-line">
                        ______________________________
                      </div>

                      <span>
                        Signature
                      </span>
                    </div>

                    <div className="signature-block">
                      <strong>
                        Date
                      </strong>

                      <div className="signature-line">
                        ______________________________
                      </div>

                      <span>
                        Date
                      </span>
                    </div>
                  </section>

                  {/* -----------------------------------------
                      FOOTER
                  ----------------------------------------- */}

                  <footer className="paper-footer">
                    <span>
                      Mekdela Amba University
                    </span>

                    <span>
                      Student Information
                      Management System
                    </span>

                    <span>
                      Generated:
                      {" "}
                      {formatDate(
                        selectedSlip.generatedAt
                      )}
                    </span>
                  </footer>
                </article>
              </>
            ) : (
              <div className="select-slip-empty">
                <div className="empty-icon">
                  📄
                </div>

                <h2>
                  Select a Course Slip
                </h2>

                <p>
                  Select a course slip from
                  the list to view its details.
                </p>
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   INFORMATION FIELD
========================================================= */

function InfoField({
  label,
  value,
}) {
  return (
    <div className="information-field">
      <span>
        {label}
      </span>

      <strong>
        {value ===
          null ||
        value ===
          undefined ||
        value === ""
          ? "—"
          : value}
      </strong>
    </div>
  );
}

export default MyCourseSlips;