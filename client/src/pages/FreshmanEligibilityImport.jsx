import {
  useMemo,
  useState,
} from "react";

import {
  previewFreshmanEligibilityCsv,
  importFreshmanEligibilityCsv,
  downloadFreshmanEligibilityTemplate,
} from "../services/freshmanEligibilityImportApi";

import "./FreshmanEligibilityImport.css";

const MAX_FILE_SIZE =
  5 * 1024 * 1024;

const REQUIRED_COLUMNS = [
  "NationalID",
  "FirstName",
  "MiddleName",
  "LastName",
  "DateOfBirth",
  "Gender",
  "AcademicYear",
  "Stream",
  "PreviousSchool",
  "Region",
  "City",
  "Woreda",
];

function FreshmanEligibilityImport() {
  const [selectedFile, setSelectedFile] =
    useState(null);

  const [isDragging, setIsDragging] =
    useState(false);

  const [previewLoading, setPreviewLoading] =
    useState(false);

  const [importLoading, setImportLoading] =
    useState(false);

  const [previewResult, setPreviewResult] =
    useState(null);

  const [importResult, setImportResult] =
    useState(null);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [searchTerm, setSearchTerm] =
    useState("");

  const [errorSearch, setErrorSearch] =
    useState("");

  const [showErrorsOnly, setShowErrorsOnly] =
    useState(false);

  const [showAllPreviewRows, setShowAllPreviewRows] =
    useState(false);

  const user = useMemo(() => {
    try {
      return JSON.parse(
        localStorage.getItem(
          "sims_user"
        ) || "null"
      );
    } catch {
      return null;
    }
  }, []);

  const currentRole = String(
    user?.role || ""
  )
    .trim()
    .toUpperCase();

  const isAuthorized =
    currentRole === "ADMIN" ||
    currentRole === "REGISTRAR";

  /*
  |--------------------------------------------------------------------------
  | File validation
  |--------------------------------------------------------------------------
  */

  function validateSelectedFile(file) {
    if (!file) {
      return "Please select a CSV file.";
    }

    const fileName =
      String(
        file.name || ""
      ).toLowerCase();

    if (
      !fileName.endsWith(".csv")
    ) {
      return "Only .csv files are allowed.";
    }

    if (file.size <= 0) {
      return "The selected CSV file is empty.";
    }

    if (file.size > MAX_FILE_SIZE) {
      return "The CSV file must not be larger than 5 MB.";
    }

    return "";
  }

  /*
  |--------------------------------------------------------------------------
  | Select file
  |--------------------------------------------------------------------------
  */

  function handleFileSelection(file) {
    setError("");
    setSuccess("");
    setImportResult(null);
    setPreviewResult(null);
    setSearchTerm("");
    setErrorSearch("");
    setShowErrorsOnly(false);
    setShowAllPreviewRows(false);

    const validationError =
      validateSelectedFile(file);

    if (validationError) {
      setSelectedFile(null);
      setError(validationError);
      return;
    }

    setSelectedFile(file);
  }

  /*
  |--------------------------------------------------------------------------
  | Input change
  |--------------------------------------------------------------------------
  */

  function handleFileInput(event) {
    const file =
      event.target.files?.[0] ||
      null;

    handleFileSelection(file);

    /*
     * Allow the same file to be selected again.
     */
    event.target.value = "";
  }

  /*
  |--------------------------------------------------------------------------
  | Drag and drop
  |--------------------------------------------------------------------------
  */

  function handleDragEnter(event) {
    event.preventDefault();
    event.stopPropagation();

    setIsDragging(true);
  }

  function handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();

    setIsDragging(true);
  }

  function handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();

    setIsDragging(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();

    setIsDragging(false);

    const file =
      event.dataTransfer?.files?.[0] ||
      null;

    handleFileSelection(file);
  }

  /*
  |--------------------------------------------------------------------------
  | Preview
  |--------------------------------------------------------------------------
  */

  async function handlePreview() {
    setError("");
    setSuccess("");
    setImportResult(null);

    if (!selectedFile) {
      setError(
        "Please select a CSV file first."
      );
      return;
    }

    const validationError =
      validateSelectedFile(
        selectedFile
      );

    if (validationError) {
      setError(
        validationError
      );
      return;
    }

    try {
      setPreviewLoading(true);

      const result =
        await previewFreshmanEligibilityCsv(
          selectedFile
        );

      setPreviewResult(result);

      if (
        result?.summary?.invalidRows > 0
      ) {
        setError(
          "CSV validation completed. Please correct the invalid rows before importing."
        );
      } else {
        setSuccess(
          "CSV validation completed successfully. All records are valid and ready for import."
        );
      }
    } catch (err) {
      console.error(
        "CSV preview error:",
        err
      );

      setPreviewResult(null);

      setError(
        err?.message ||
          "Unable to validate the CSV file."
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Import
  |--------------------------------------------------------------------------
  */

  async function handleImport() {
    setError("");
    setSuccess("");
    setImportResult(null);

    if (!selectedFile) {
      setError(
        "Please select a CSV file first."
      );
      return;
    }

    if (!previewResult) {
      setError(
        "Please preview and validate the CSV before importing."
      );
      return;
    }

    const totalRows =
      Number(
        previewResult?.summary
          ?.totalRows
      ) || 0;

    const validRows =
      Number(
        previewResult?.summary
          ?.validRows
      ) || 0;

    const invalidRows =
      Number(
        previewResult?.summary
          ?.invalidRows
      ) || 0;

    if (totalRows <= 0) {
      setError(
        "There are no records available for import."
      );
      return;
    }

    if (invalidRows > 0) {
      setError(
        "Import is blocked because the CSV contains invalid rows."
      );
      return;
    }

    if (validRows <= 0) {
      setError(
        "There are no valid records to import."
      );
      return;
    }

    const confirmed =
      window.confirm(
        `Import ${validRows} official freshman eligibility record(s)?\n\nThis will add the records to the university eligibility database.`
      );

    if (!confirmed) {
      return;
    }

    try {
      setImportLoading(true);

      const result =
        await importFreshmanEligibilityCsv(
          selectedFile
        );

      setImportResult(result);

      setSuccess(
        result?.message ||
          "Freshman eligibility records imported successfully."
      );

      /*
       * Remove the preview because the CSV has now
       * been consumed and imported.
       */
      setPreviewResult(null);
      setSelectedFile(null);
      setSearchTerm("");
      setErrorSearch("");
      setShowErrorsOnly(false);
      setShowAllPreviewRows(false);
    } catch (err) {
      console.error(
        "CSV import error:",
        err
      );

      setError(
        err?.message ||
          "Unable to import the CSV file."
      );
    } finally {
      setImportLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Clear
  |--------------------------------------------------------------------------
  */

  function handleClear() {
    if (
      previewLoading ||
      importLoading
    ) {
      return;
    }

    setSelectedFile(null);
    setPreviewResult(null);
    setImportResult(null);
    setError("");
    setSuccess("");
    setSearchTerm("");
    setErrorSearch("");
    setShowErrorsOnly(false);
    setShowAllPreviewRows(false);
  }

  /*
  |--------------------------------------------------------------------------
  | Format file size
  |--------------------------------------------------------------------------
  */

  function formatFileSize(bytes) {
    const size =
      Number(bytes) || 0;

    if (size < 1024) {
      return `${size} B`;
    }

    if (size < 1024 * 1024) {
      return `${(
        size / 1024
      ).toFixed(1)} KB`;
    }

    return `${(
      size /
      (1024 * 1024)
    ).toFixed(2)} MB`;
  }

  /*
  |--------------------------------------------------------------------------
  | Filter valid preview records
  |--------------------------------------------------------------------------
  */

  const validRecords =
    previewResult?.validRecords ||
    [];

  const filteredRecords =
    useMemo(() => {
      const normalized =
        searchTerm
          .trim()
          .toLowerCase();

      if (!normalized) {
        return validRecords;
      }

      return validRecords.filter(
        (record) =>
          Object.values(record)
            .join(" ")
            .toLowerCase()
            .includes(normalized)
      );
    }, [
      validRecords,
      searchTerm,
    ]);

  const displayedRecords =
    showAllPreviewRows
      ? filteredRecords
      : filteredRecords.slice(
          0,
          100
        );

  /*
  |--------------------------------------------------------------------------
  | Filter errors
  |--------------------------------------------------------------------------
  */

  const validationErrors =
    previewResult?.errors ||
    [];

  const filteredErrors =
    useMemo(() => {
      const normalized =
        errorSearch
          .trim()
          .toLowerCase();

      return validationErrors.filter(
        (item) => {
          const errorText =
            [
              item?.rowNumber,
              ...(item?.errors || []),
              ...Object.values(
                item?.data || {}
              ),
            ]
              .join(" ")
              .toLowerCase();

          return (
            !normalized ||
            errorText.includes(
              normalized
            )
          );
        }
      );
    }, [
      validationErrors,
      errorSearch,
    ]);

  if (!isAuthorized) {
    return (
      <div className="eligibility-page">
        <div className="eligibility-access-denied">

          <div className="access-denied-icon">
            !
          </div>

          <h1>
            Access Denied
          </h1>

          <p>
            Only administrators and registrars
            are allowed to manage the official
            freshman eligibility list.
          </p>

        </div>
      </div>
    );
  }

  return (
    <div className="eligibility-page">

      {/* =====================================================
          PAGE HEADER
      ===================================================== */}

      <div className="eligibility-page-header">

        <div>

          <div className="eligibility-eyebrow">
            FRESHMAN ADMISSION
          </div>

          <h1>
            Official Student Eligibility
          </h1>

          <p>
            Import the university-approved freshman
            student list. Students must have a valid
            National ID in this list before they can
            register for freshman admission.
          </p>

        </div>

        <div className="eligibility-role-badge">

          <span className="role-badge-dot" />

          {currentRole}

        </div>

      </div>

      {/* =====================================================
          INFORMATION BANNER
      ===================================================== */}

      <div className="eligibility-info-banner">

        <div className="info-banner-icon">
          i
        </div>

        <div>

          <strong>
            National ID is the official
            identity key
          </strong>

          <p>
            Do not include passwords,
            phone numbers or applicant account
            information in this CSV. Only the
            12 official student fields below
            should be uploaded.{" "}
            NationalID must be a 12-digit FAN; entries with any other length are rejected.
          </p>

        </div>

      </div>

      {/* =====================================================
          REQUIRED COLUMNS
      ===================================================== */}

      <div className="eligibility-card">

        <div className="card-heading">

          <div>

            <h2>
              Required CSV Structure
            </h2>

            <p>
              The uploaded file must contain
              these exact column names.
            </p>

          </div>

          <button
            type="button"
            className="template-button"
            onClick={
              downloadFreshmanEligibilityTemplate
            }
          >
            ↓ Download CSV Template
          </button>

        </div>

        <div className="column-list">

          {REQUIRED_COLUMNS.map(
            (column, index) => (
              <div
                key={column}
                className="column-chip"
              >

                <span>
                  {index + 1}
                </span>

                {column}

              </div>
            )
          )}

        </div>

      </div>

      {/* =====================================================
          UPLOAD CARD
      ===================================================== */}

      <div className="eligibility-card">

        <div className="card-heading">

          <div>

            <h2>
              Upload Official Student List
            </h2>

            <p>
              CSV files only · Maximum size 5 MB
            </p>

          </div>

        </div>

        <div
          className={`csv-drop-zone ${
            isDragging
              ? "dragging"
              : ""
          } ${
            selectedFile
              ? "has-file"
              : ""
          }`}
          onDragEnter={
            handleDragEnter
          }
          onDragOver={
            handleDragOver
          }
          onDragLeave={
            handleDragLeave
          }
          onDrop={
            handleDrop
          }
        >

          <div className="upload-cloud-icon">
            ↑
          </div>

          <h3>
            {selectedFile
              ? "CSV file selected"
              : "Drop your CSV file here"}
          </h3>

          <p>
            {selectedFile
              ? "The file is ready for validation."
              : "or select a file from your computer"}
          </p>

          <label className="choose-file-button">

            Select CSV File

            <input
              type="file"
              accept=".csv,text/csv"
              onChange={
                handleFileInput
              }
              hidden
            />

          </label>

        </div>

        {selectedFile && (
          <div className="selected-file-card">

            <div className="selected-file-icon">
              CSV
            </div>

            <div className="selected-file-details">

              <strong>
                {selectedFile.name}
              </strong>

              <span>
                {formatFileSize(
                  selectedFile.size
                )}
              </span>

            </div>

            <div className="selected-file-status">
              Ready
            </div>

          </div>
        )}

        <div className="upload-actions">

          <button
            type="button"
            className="secondary-action"
            onClick={
              handleClear
            }
            disabled={
              !selectedFile ||
              previewLoading ||
              importLoading
            }
          >
            Clear
          </button>

          <button
            type="button"
            className="primary-action"
            onClick={
              handlePreview
            }
            disabled={
              !selectedFile ||
              previewLoading ||
              importLoading
            }
          >

            {previewLoading ? (
              <>
                <span className="button-spinner" />
                Validating CSV...
              </>
            ) : (
              <>
                ✓ Validate & Preview
              </>
            )}

          </button>

        </div>

      </div>

      {/* =====================================================
          ERROR / SUCCESS MESSAGES
      ===================================================== */}

      {error && (
        <div className="status-banner status-error">

          <div className="status-banner-icon">
            !
          </div>

          <div>

            <strong>
              Action requires attention
            </strong>

            <p>
              {error}
            </p>

          </div>

        </div>
      )}

      {success && (
        <div className="status-banner status-success">

          <div className="status-banner-icon">
            ✓
          </div>

          <div>

            <strong>
              Success
            </strong>

            <p>
              {success}
            </p>

          </div>

        </div>
      )}

      {/* =====================================================
          IMPORT RESULT
      ===================================================== */}

      {importResult && (
        <div className="eligibility-card import-result-card">

          <div className="import-success-mark">
            ✓
          </div>

          <div>

            <h2>
              Official Student List Imported
            </h2>

            <p>
              {importResult.message}
            </p>

            <div className="result-metrics">

              <div>
                <strong>
                  {
                    importResult?.summary
                      ?.importedRows ?? 0
                  }
                </strong>

                <span>
                  Imported
                </span>
              </div>

              <div>
                <strong>
                  {
                    importResult?.summary
                      ?.totalRows ?? 0
                  }
                </strong>

                <span>
                  Total Rows
                </span>
              </div>

            </div>

          </div>

        </div>
      )}

      {/* =====================================================
          PREVIEW SUMMARY
      ===================================================== */}

      {previewResult && (
        <>
          <div className="eligibility-card">

            <div className="card-heading">

              <div>

                <h2>
                  Validation Summary
                </h2>

                <p>
                  Review the result before importing
                  the official student list.
                </p>

              </div>

              <div
                className={`validation-state ${
                  previewResult?.summary
                    ?.invalidRows > 0
                    ? "validation-failed"
                    : "validation-passed"
                }`}
              >
                {previewResult?.summary
                  ?.invalidRows > 0
                  ? "IMPORT BLOCKED"
                  : "READY TO IMPORT"}
              </div>

            </div>

            <div className="validation-metrics">

              <MetricCard
                label="Total Rows"
                value={
                  previewResult
                    ?.summary?.totalRows ||
                  0
                }
                type="neutral"
              />

              <MetricCard
                label="Valid Rows"
                value={
                  previewResult
                    ?.summary?.validRows ||
                  0
                }
                type="success"
              />

              <MetricCard
                label="Invalid Rows"
                value={
                  previewResult
                    ?.summary?.invalidRows ||
                  0
                }
                type="danger"
              />

            </div>

            {previewResult?.summary
              ?.invalidRows > 0 && (
              <div className="blocked-import-notice">

                <div>
                  !
                </div>

                <span>
                  Import is disabled because
                  {` `}
                  {
                    previewResult.summary
                      .invalidRows
                  }
                  {` `}
                  row(s) contain validation
                  errors.
                  Correct the original CSV and
                  upload it again.
                </span>

              </div>
            )}

            {previewResult?.summary
              ?.invalidRows === 0 && (
              <div className="ready-import-notice">

                <div>
                  ✓
                </div>

                <span>
                  All
                  {` `}
                  {
                    previewResult.summary
                      .validRows
                  }
                  {` `}
                  record(s) passed validation.
                  The file is ready to be imported.
                </span>

              </div>
            )}

          </div>

          {/* =================================================
              ERRORS
          ================================================= */}

          {validationErrors.length > 0 && (
            <div className="eligibility-card">

              <div className="card-heading">

                <div>

                  <h2>
                    Validation Errors
                  </h2>

                  <p>
                    These rows must be corrected
                    before the official list can
                    be imported.
                  </p>

                </div>

                <span className="error-count-badge">
                  {validationErrors.length}
                </span>

              </div>

              <div className="table-tools">

                <div className="table-search">

                  <span>
                    🔍
                  </span>

                  <input
                    type="text"
                    placeholder="Search error rows..."
                    value={errorSearch}
                    onChange={(event) =>
                      setErrorSearch(
                        event.target.value
                      )
                    }
                  />

                </div>

              </div>

              <div className="validation-error-list">

                {filteredErrors.map(
                  (
                    item
                  ) => (
                    <div
                      key={
                        item.rowNumber
                      }
                      className="validation-error-item"
                    >

                      <div className="error-row-number">
                        Row{" "}
                        {
                          item.rowNumber
                        }
                      </div>

                      <div className="error-row-content">

                        {(item.errors ||
                          []).map(
                          (
                            message,
                            errorIndex
                          ) => (
                            <div
                              key={
                                `${item.rowNumber}-${errorIndex}`
                              }
                              className="error-detail"
                            >
                              <span>
                                ×
                              </span>

                              {message}

                            </div>
                          )
                        )}

                        <div className="error-row-data">

                          {Object.entries(
                            item.data || {}
                          ).map(
                            ([
                              key,
                              value,
                            ]) => (
                              <span
                                key={key}
                              >
                                <b>
                                  {key}:
                                </b>{" "}
                                {value ||
                                  "—"}
                              </span>
                            )
                          )}

                        </div>

                      </div>

                    </div>
                  )
                )}

                {filteredErrors.length ===
                  0 && (
                  <div className="empty-table-state">
                    No matching error rows found.
                  </div>
                )}

              </div>

            </div>
          )}

          {/* =================================================
              VALID RECORD PREVIEW
          ================================================= */}

          {validRecords.length > 0 && (
            <div className="eligibility-card">

              <div className="card-heading">

                <div>

                  <h2>
                    Valid Student Preview
                  </h2>

                  <p>
                    Showing validated official
                    student records before import.
                  </p>

                </div>

                <span className="valid-count-badge">
                  {validRecords.length} valid
                </span>

              </div>

              <div className="table-tools">

                <div className="table-search">

                  <span>
                    🔍
                  </span>

                  <input
                    type="text"
                    placeholder="Search students..."
                    value={searchTerm}
                    onChange={(event) =>
                      setSearchTerm(
                        event.target.value
                      )
                    }
                  />

                </div>

                {filteredRecords.length >
                  100 && (
                  <button
                    type="button"
                    className="show-all-button"
                    onClick={() =>
                      setShowAllPreviewRows(
                        (current) =>
                          !current
                      )
                    }
                  >
                    {showAllPreviewRows
                      ? "Show First 100"
                      : `Show All (${filteredRecords.length})`}
                  </button>
                )}

              </div>

              <div className="preview-table-wrapper">

                <table className="preview-table">

                  <thead>

                    <tr>

                      <th>
                        #
                      </th>

                      <th>
                        National ID
                      </th>

                      <th>
                        Full Name
                      </th>

                      <th>
                        Date of Birth
                      </th>

                      <th>
                        Gender
                      </th>

                      <th>
                        Academic Year
                      </th>

                      <th>
                        Stream
                      </th>

                      <th>
                        Previous School
                      </th>

                      <th>
                        Region
                      </th>

                      <th>
                        City
                      </th>

                      <th>
                        Woreda
                      </th>

                    </tr>

                  </thead>

                  <tbody>

                    {displayedRecords.map(
                      (
                        record,
                        index
                      ) => (
                        <tr
                          key={`${record.NationalID}-${index}`}
                        >

                          <td>
                            {index + 1}
                          </td>

                          <td>
                            <strong>
                              {
                                record.NationalID
                              }
                            </strong>
                          </td>

                          <td>
                            {
                              [
                                record.FirstName,
                                record.MiddleName,
                                record.LastName,
                              ]
                                .filter(Boolean)
                                .join(" ")
                            }
                          </td>

                          <td>
                            {
                              record.DateOfBirth
                            }
                          </td>

                          <td>
                            <span className="table-tag">
                              {
                                record.Gender
                              }
                            </span>
                          </td>

                          <td>
                            {
                              record.AcademicYear
                            }
                          </td>

                          <td>
                            <span className="table-tag">
                              {
                                record.Stream
                              }
                            </span>
                          </td>

                          <td>
                            {
                              record.PreviousSchool
                            }
                          </td>

                          <td>
                            {
                              record.Region
                            }
                          </td>

                          <td>
                            {
                              record.City
                            }
                          </td>

                          <td>
                            {
                              record.Woreda
                            }
                          </td>

                        </tr>
                      )
                    )}

                  </tbody>

                </table>

              </div>

              {filteredRecords.length >
                displayedRecords.length && (
                <div className="table-footnote">
                  Showing the first
                  {` `}
                  {displayedRecords.length}
                  {` `}
                  of
                  {` `}
                  {filteredRecords.length}
                  {` `}
                  matching records.
                </div>
              )}

            </div>
          )}

          {/* =================================================
              IMPORT ACTION
          ================================================= */}

          <div className="final-import-panel">

            <div>

              <span className="final-import-icon">
                ⇧
              </span>

              <div>

                <h2>
                  Import Official Student List
                </h2>

                <p>
                  Only a completely valid CSV can
                  be imported into the official
                  eligibility database.
                </p>

              </div>

            </div>

            <button
              type="button"
              className="final-import-button"
              onClick={
                handleImport
              }
              disabled={
                importLoading ||
                previewLoading ||
                !previewResult ||
                !previewResult?.summary ||
                previewResult.summary
                  .invalidRows > 0 ||
                previewResult.summary
                  .validRows <= 0
              }
            >

              {importLoading ? (
                <>
                  <span className="button-spinner" />
                  Importing...
                </>
              ) : (
                <>
                  Import
                  {` `}
                  {
                    previewResult
                      ?.summary?.validRows ||
                    0
                  }
                  {` `}
                  Student(s)
                </>
              )}

            </button>

          </div>

        </>
      )}

    </div>
  );
}

/* =========================================================
   METRIC CARD
========================================================= */

function MetricCard({
  label,
  value,
  type,
}) {
  return (
    <div
      className={`validation-metric ${type}`}
    >

      <div className="metric-value">
        {value}
      </div>

      <div className="metric-label">
        {label}
      </div>

    </div>
  );
}

export default FreshmanEligibilityImport;
