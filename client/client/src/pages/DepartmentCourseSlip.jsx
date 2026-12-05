import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  getAcademicTerms,
  getCourseSlipBatches,
  getCourseSlipBatch,
  generateCourseSlipBatch,
  sendCourseSlipBatch,
  downloadCourseSlipPdf,
} from "../services/courseSlipService";

import "./DepartmentCourseSlip.css";

function DepartmentCourseSlip() {
  const [
    terms,
    setTerms,
  ] = useState([]);

  const [
    batches,
    setBatches,
  ] = useState([]);

  const [
    selectedTermId,
    setSelectedTermId,
  ] = useState("");

  const [
    selectedYearLevel,
    setSelectedYearLevel,
  ] = useState("1");

  const [
    selectedBatch,
    setSelectedBatch,
  ] = useState(null);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    generating,
    setGenerating,
  ] = useState(false);

  const [
    sendingId,
    setSendingId,
  ] = useState(null);

  const [
    message,
    setMessage,
  ] = useState("");

  const [
    error,
    setError,
  ] = useState("");

  const [
    pdfLoadingId,
    setPdfLoadingId,
  ] = useState(null);

  /* =======================================================
     LOAD
  ======================================================= */

  async function loadPage() {
    try {
      setLoading(true);
      setError("");

      const [
        termResponse,
        batchResponse,
      ] = await Promise.all([
        getAcademicTerms(),
        getCourseSlipBatches(),
      ]);

      const termRows =
        termResponse?.terms ||
        termResponse?.academicTerms ||
        termResponse?.rows ||
        [];

      const batchRows =
        batchResponse?.batches ||
        [];

      setTerms(
        Array.isArray(
          termRows
        )
          ? termRows
          : []
      );

      setBatches(
        Array.isArray(
          batchRows
        )
          ? batchRows
          : []
      );

      const currentTerm =
        termRows.find(
          (term) =>
            term.isCurrent ||
            term.termStatus ===
              "ACTIVE"
        );

      if (
        currentTerm &&
        !selectedTermId
      ) {
        setSelectedTermId(
          String(
            currentTerm.id
          )
        );
      }
    } catch (err) {
      setError(
        err.message ||
          "Failed to load course-slip data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPage();
  }, []);

  /* =======================================================
     CURRENT TERM
  ======================================================= */

  const selectedTerm = useMemo(
    () =>
      terms.find(
        (term) =>
          String(term.id) ===
          String(
            selectedTermId
          )
      ),

    [
      terms,
      selectedTermId,
    ]
  );

  /* =======================================================
     GENERATE
  ======================================================= */

  async function handleGenerate(
    event
  ) {
    event.preventDefault();

    if (
      !selectedTermId
    ) {
      setError(
        "Please select an academic term."
      );
      return;
    }

    try {
      setGenerating(true);
      setMessage("");
      setError("");

      const response =
        await generateCourseSlipBatch(
          {
            academicTermId:
              Number(
                selectedTermId
              ),

            yearLevel:
              Number(
                selectedYearLevel
              ),
          }
        );

      setMessage(
        response.message ||
          "Course slips generated successfully."
      );

      await loadPage();

      if (
        response.batch?.id
      ) {
        const details =
          await getCourseSlipBatch(
            response.batch.id
          );

        setSelectedBatch(
          details.batch
        );
      }
    } catch (err) {
      setError(
        err.message ||
          "Failed to generate course slips."
      );
    } finally {
      setGenerating(false);
    }
  }

  /* =======================================================
     SEND
  ======================================================= */

  async function handleSend(
    batchId
  ) {
    const confirmed =
      window.confirm(
        "Send the generated course slips to all students in this batch?"
      );

    if (!confirmed) {
      return;
    }

    try {
      setSendingId(
        batchId
      );

      setMessage("");
      setError("");

      const response =
        await sendCourseSlipBatch(
          batchId
        );

      setMessage(
        response.message ||
          "Course slips sent."
      );

      await loadPage();

      const details =
        await getCourseSlipBatch(
          batchId
        );

      setSelectedBatch(
        details.batch
      );
    } catch (err) {
      setError(
        err.message ||
          "Failed to send course slips."
      );
    } finally {
      setSendingId(null);
    }
  }

  /* =======================================================
     VIEW BATCH
  ======================================================= */

  async function handleViewBatch(
    batchId
  ) {
    try {
      setError("");

      const response =
        await getCourseSlipBatch(
          batchId
        );

      setSelectedBatch(
        response.batch
      );
    } catch (err) {
      setError(
        err.message ||
          "Failed to load course-slip batch."
      );
    }
  }

  /* =======================================================
     PDF
  ======================================================= */

  async function handlePdf(
    slipId,
    studentId
  ) {
    try {
      setPdfLoadingId(
        slipId
      );

      const blob =
        await downloadCourseSlipPdf(
          slipId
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
        `course-slip-${studentId || slipId}.pdf`;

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
          "Failed to download PDF."
      );
    } finally {
      setPdfLoadingId(
        null
      );
    }
  }

  /* =======================================================
     RENDER
  ======================================================= */

  if (loading) {
    return (
      <div className="course-slip-page">
        <div className="course-slip-loading">
          Loading course-slip management...
        </div>
      </div>
    );
  }

  return (
    <div className="course-slip-page">
      <div className="course-slip-header">
        <div>
          <h1>
            Course Slip Management
          </h1>

          <p>
            Generate and send course slips
            for students in your department.
          </p>
        </div>
      </div>

      {message && (
        <div className="course-slip-alert success">
          {message}
        </div>
      )}

      {error && (
        <div className="course-slip-alert error">
          {error}
        </div>
      )}

      <div className="course-slip-grid">
        {/* ================================================
            GENERATE
        ================================================= */}

        <section className="course-slip-card">
          <div className="card-title">
            Generate Course Slips
          </div>

          <form
            onSubmit={
              handleGenerate
            }
          >
            <label>
              Academic Term
            </label>

            <select
              value={
                selectedTermId
              }
              onChange={(event) =>
                setSelectedTermId(
                  event.target.value
                )
              }
            >
              <option value="">
                Select Academic Term
              </option>

              {terms.map(
                (term) => (
                  <option
                    key={term.id}
                    value={term.id}
                  >
                    {term.academicYear} -
                    Semester{" "}
                    {term.semester}
                    {term.isCurrent
                      ? " (Current)"
                      : ""}
                  </option>
                )
              )}
            </select>

            <label>
              Year of Study
            </label>

            <select
              value={
                selectedYearLevel
              }
              onChange={(event) =>
                setSelectedYearLevel(
                  event.target.value
                )
              }
            >
              {Array.from(
                {
                  length: 10,
                },
                (_, index) => (
                  <option
                    key={
                      index + 1
                    }
                    value={
                      index + 1
                    }
                  >
                    Year{" "}
                    {index + 1}
                  </option>
                )
              )}
            </select>

            {selectedTerm && (
              <div className="term-preview">
                <strong>
                  Selected term
                </strong>

                <span>
                  Academic Year{" "}
                  {
                    selectedTerm.academicYear
                  }
                  {" • "}
                  Semester{" "}
                  {
                    selectedTerm.semester
                  }
                </span>
              </div>
            )}

            <button
              type="submit"
              className="primary-button"
              disabled={
                generating
              }
            >
              {generating
                ? "Generating..."
                : "Generate for All Students"}
            </button>
          </form>
        </section>

        {/* ================================================
            BATCHES
        ================================================= */}

        <section className="course-slip-card">
          <div className="card-title">
            Generated Batches
          </div>

          {batches.length ===
          0 ? (
            <div className="empty-state">
              No course-slip batches
              have been generated.
            </div>
          ) : (
            <div className="batch-list">
              {batches.map(
                (batch) => (
                  <div
                    className="batch-row"
                    key={
                      batch.id
                    }
                  >
                    <div>
                      <strong>
                        Year{" "}
                        {
                          batch.yearLevel
                        }{" "}
                        • Semester{" "}
                        {
                          batch.academicTerm
                            ?.semester
                        }
                      </strong>

                      <small>
                        Academic Year{" "}
                        {
                          batch.academicTerm
                            ?.academicYear
                        }
                      </small>

                      <small>
                        Students:{" "}
                        {
                          batch.studentCount
                        }
                      </small>
                    </div>

                    <div className="batch-actions">
                      <span
                        className={`status-badge ${String(
                          batch.status
                        ).toLowerCase()}`}
                      >
                        {
                          batch.status
                        }
                      </span>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() =>
                          handleViewBatch(
                            batch.id
                          )
                        }
                      >
                        View
                      </button>

                      {batch.status !==
                        "SENT" && (
                        <button
                          type="button"
                          className="primary-button small"
                          disabled={
                            sendingId ===
                            batch.id
                          }
                          onClick={() =>
                            handleSend(
                              batch.id
                            )
                          }
                        >
                          {sendingId ===
                          batch.id
                            ? "Sending..."
                            : "Send"}
                        </button>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </section>
      </div>

      {/* ===================================================
          BATCH DETAILS
      ================================================= */}

      {selectedBatch && (
        <section className="course-slip-card details-card">
          <div className="details-header">
            <div>
              <h2>
                Course Slip Batch #
                {
                  selectedBatch.id
                }
              </h2>

              <p>
                {
                  selectedBatch.department
                    ?.name
                }{" "}
                • Year{" "}
                {
                  selectedBatch.yearLevel
                }{" "}
                • Semester{" "}
                {
                  selectedBatch.academicTerm
                    ?.semester
                }
              </p>
            </div>

            {selectedBatch.status !==
              "SENT" && (
              <button
                type="button"
                className="primary-button"
                onClick={() =>
                  handleSend(
                    selectedBatch.id
                  )
                }
              >
                Send to Students
              </button>
            )}
          </div>

          <div className="slip-table-wrapper">
            <table className="slip-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Student ID</th>
                  <th>Student Name</th>
                  <th>Program</th>
                  <th>Courses</th>
                  <th>Status</th>
                  <th>PDF</th>
                </tr>
              </thead>

              <tbody>
                {(
                  selectedBatch.slips ||
                  []
                ).map(
                  (
                    slip,
                    index
                  ) => (
                    <tr
                      key={
                        slip.id
                      }
                    >
                      <td>
                        {
                          index +
                          1
                        }
                      </td>

                      <td>
                        {
                          slip.student
                            ?.studentId
                        }
                      </td>

                      <td>
                        {
                          slip.student
                            ?.firstName
                        }{" "}
                        {
                          slip.student
                            ?.lastName
                        }
                      </td>

                      <td>
                        {
                          slip.student
                            ?.program
                            ?.name
                        }
                      </td>

                      <td>
                        {
                          slip.items
                            ?.length ||
                          0
                        }
                      </td>

                      <td>
                        <span
                          className={`status-badge ${String(
                            slip.status
                          ).toLowerCase()}`}
                        >
                          {
                            slip.status
                          }
                        </span>
                      </td>

                      <td>
                        <button
                          type="button"
                          className="secondary-button small"
                          disabled={
                            pdfLoadingId ===
                            slip.id
                          }
                          onClick={() =>
                            handlePdf(
                              slip.id,
                              slip.student
                                ?.studentId
                            )
                          }
                        >
                          {pdfLoadingId ===
                          slip.id
                            ? "..."
                            : "PDF"}
                        </button>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

export default DepartmentCourseSlip;