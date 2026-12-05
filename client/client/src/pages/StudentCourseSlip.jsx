import {
  useEffect,
  useState,
} from "react";

import {
  getMyCourseSlips,
  getMyCourseSlip,
  downloadCourseSlipPdf,
} from "../services/courseSlipService";

import "./StudentCourseSlip.css";

function StudentCourseSlip() {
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
    pdfLoading,
    setPdfLoading,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  /* =======================================================
     LOAD
  ======================================================= */

  async function loadSlips() {
    try {
      setLoading(true);
      setError("");

      const response =
        await getMyCourseSlips();

      const rows =
        response?.slips || [];

      setSlips(rows);

      if (
        rows.length > 0
      ) {
        const latest =
          rows[0];

        const details =
          await getMyCourseSlip(
            latest.id
          );

        setSelectedSlip(
          details.slip
        );
      }
    } catch (err) {
      setError(
        err.message ||
          "Failed to load course slips."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSlips();
  }, []);

  /* =======================================================
     SELECT
  ======================================================= */

  async function handleSelect(
    slipId
  ) {
    try {
      setError("");

      const response =
        await getMyCourseSlip(
          slipId
        );

      setSelectedSlip(
        response.slip
      );
    } catch (err) {
      setError(
        err.message ||
          "Failed to load course slip."
      );
    }
  }

  /* =======================================================
     PDF
  ======================================================= */

  async function handleDownload() {
    if (
      !selectedSlip
    ) {
      return;
    }

    try {
      setPdfLoading(true);
      setError("");

      const blob =
        await downloadCourseSlipPdf(
          selectedSlip.id
        );

      const url =
        window.URL.createObjectURL(
          blob
        );

      const anchor =
        document.createElement(
          "a"
        );

      anchor.href = url;

      anchor.download =
        `course-slip-${selectedSlip.student?.studentId || selectedSlip.id}.pdf`;

      document.body.appendChild(
        anchor
      );

      anchor.click();

      anchor.remove();

      window.URL.revokeObjectURL(
        url
      );
    } catch (err) {
      setError(
        err.message ||
          "Failed to download course slip."
      );
    } finally {
      setPdfLoading(false);
    }
  }

  /* =======================================================
     PRINT
  ======================================================= */

  function handlePrint() {
    window.print();
  }

  /* =======================================================
     TOTALS
  ======================================================= */

  const totalCredits =
    (
      selectedSlip?.items ||
      []
    ).reduce(
      (
        total,
        item
      ) =>
        total +
        Number(
          item.creditHours ||
            0
        ),

      0
    );

  /* =======================================================
     RENDER
  ======================================================= */

  if (loading) {
    return (
      <div className="student-slip-page">
        <div className="student-slip-loading">
          Loading your course slips...
        </div>
      </div>
    );
  }

  return (
    <div className="student-slip-page">
      <div className="student-slip-header no-print">
        <div>
          <h1>
            My Course Slip
          </h1>

          <p>
            View, print, and download your
            generated course slip.
          </p>
        </div>
      </div>

      {error && (
        <div className="student-slip-alert error no-print">
          {error}
        </div>
      )}

      {slips.length ===
      0 ? (
        <div className="student-slip-empty">
          <h2>
            No Course Slip Available
          </h2>

          <p>
            Your Department has not generated
            a course slip for you yet.
          </p>
        </div>
      ) : (
        <div className="student-slip-layout">
          {/* ==========================================
              HISTORY
          ========================================== */}

          <aside className="student-slip-history no-print">
            <h2>
              Course Slips
            </h2>

            {slips.map(
              (slip) => (
                <button
                  key={
                    slip.id
                  }
                  type="button"
                  className={`slip-history-item ${
                    selectedSlip?.id ===
                    slip.id
                      ? "active"
                      : ""
                  }`}
                  onClick={() =>
                    handleSelect(
                      slip.id
                    )
                  }
                >
                  <strong>
                    Year{" "}
                    {
                      slip.batch
                        ?.yearLevel
                    }{" "}
                    • Semester{" "}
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
                    {
                      slip.status
                    }
                  </small>
                </button>
              )
            )}
          </aside>

          {/* ==========================================
              CURRENT SLIP
          ========================================== */}

          {selectedSlip && (
            <main className="student-slip-document">
              <div className="slip-actions no-print">
                <button
                  type="button"
                  className="secondary-slip-button"
                  onClick={
                    handlePrint
                  }
                >
                  Print
                </button>

                <button
                  type="button"
                  className="primary-slip-button"
                  disabled={
                    pdfLoading
                  }
                  onClick={
                    handleDownload
                  }
                >
                  {pdfLoading
                    ? "Downloading..."
                    : "Download PDF"}
                </button>
              </div>

              <div className="printable-slip">
                <div className="university-header">
                  <h2>
                    MEKDELA AMBA UNIVERSITY
                  </h2>

                  <p>
                    {
                      selectedSlip
                        .batch
                        ?.department
                        ?.name
                    }
                  </p>

                  <h1>
                    COURSE SLIP
                  </h1>
                </div>

                <div className="student-info-grid">
                  <InfoField
                    label="Student ID"
                    value={
                      selectedSlip
                        .student
                        ?.studentId
                    }
                  />

                  <InfoField
                    label="Name"
                    value={`${
                      selectedSlip
                        .student
                        ?.firstName ||
                      ""
                    } ${
                      selectedSlip
                        .student
                        ?.lastName ||
                      ""
                    }`}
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
                </div>

                <table className="student-slip-table">
                  <thead>
                    <tr>
                      <th>
                        #
                      </th>

                      <th>
                        Course Code
                      </th>

                      <th>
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
                    ).map(
                      (
                        item,
                        index
                      ) => (
                        <tr
                          key={
                            item.id
                          }
                        >
                          <td>
                            {
                              item.sequenceNo ||
                              index +
                                1
                            }
                          </td>

                          <td>
                            {
                              item.courseCode
                            }
                          </td>

                          <td>
                            {
                              item.courseName
                            }
                          </td>

                          <td>
                            {
                              item.creditHours
                            }
                          </td>

                          <td>
                            {
                              item.lectureHours
                            }
                          </td>

                          <td>
                            {
                              item.labHours
                            }
                          </td>

                          <td>
                            {
                              item.tutorialHours
                            }
                          </td>

                          <td>
                            {
                              item.hsHours
                            }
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
                        Total
                      </td>

                      <td>
                        {
                          totalCredits.toFixed(
                            2
                          )
                        }
                      </td>

                      <td
                        colSpan={
                          7
                        }
                      />
                    </tr>
                  </tfoot>
                </table>

                <div className="signature-grid">
                  <div>
                    <strong>
                      Department Head
                    </strong>

                    <div>
                      __________________________
                    </div>
                  </div>

                  <div>
                    <strong>
                      Student
                    </strong>

                    <div>
                      __________________________
                    </div>
                  </div>
                </div>

                <div className="document-footer">
                  Generated by SIMS
                </div>
              </div>
            </main>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   INFO FIELD
========================================================= */

function InfoField({
  label,
  value,
}) {
  return (
    <div className="info-field">
      <span>
        {label}
      </span>

      <strong>
        {value ||
          "—"}
      </strong>
    </div>
  );
}

export default StudentCourseSlip;