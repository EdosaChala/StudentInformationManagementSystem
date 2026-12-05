import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Pagination from "../components/common/Pagination";
import { usePagination } from "../components/common/usePagination";

import {
  getFreshmanApplications,
  updateFreshmanApplicationStatus,
  getFreshmanDocumentBlobUrl,
} from "../services/freshmanApplicationsApi";

import "./FreshmanApplications.css";

function normalizeStatus(status) {
  const value = String(
    status || ""
  )
    .trim()
    .toUpperCase();

  if (value === "PENDING") {
    return "PENDING";
  }

  if (value === "APPROVED") {
    return "APPROVED";
  }

  if (value === "REJECTED") {
    return "REJECTED";
  }

  return value || "UNKNOWN";
}

function formatDate(value) {
  if (!value) {
    return "—";
  }

  const date =
    new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString();
}

function formatDateOnly(value) {
  if (!value) {
    return "—";
  }

  const date =
    new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString();
}

function getFullName(application) {
  return [
    application?.firstName,
    application?.middleName,
    application?.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim() || "Unnamed applicant";
}

function getDocuments(application) {
  if (
    Array.isArray(
      application?.documents
    )
  ) {
    return application.documents;
  }

  if (
    Array.isArray(
      application?.FreshmanDocuments
    )
  ) {
    return application.FreshmanDocuments;
  }

  return [];
}

function getDocumentLabel(
  document
) {
  return (
    document?.documentType ||
    document?.originalName ||
    "Uploaded Document"
  );
}

/*
|--------------------------------------------------------------------------
| FRESHMAN APPLICATIONS
|--------------------------------------------------------------------------
*/

function FreshmanApplications() {
  const [
    applications,
    setApplications,
  ] = useState([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    search,
    setSearch,
  ] = useState("");

  const [
    statusFilter,
    setStatusFilter,
  ] = useState("ALL");

  const [
    selectedApplication,
    setSelectedApplication,
  ] = useState(null);

  const [
    selectedDocument,
    setSelectedDocument,
  ] = useState(null);

  const [
    documentUrl,
    setDocumentUrl,
  ] = useState("");

  const [
    loadingDocument,
    setLoadingDocument,
  ] = useState(false);

  const [
    actionLoading,
    setActionLoading,
  ] = useState(false);

  const [
    rejectionReason,
    setRejectionReason,
  ] = useState("");

  const [
    actionError,
    setActionError,
  ] = useState("");

  const [
    successMessage,
    setSuccessMessage,
  ] = useState("");

  /*
  |--------------------------------------------------------------------------
  | LOAD APPLICATIONS
  |--------------------------------------------------------------------------
  */

  const loadApplications =
    useCallback(
      async (silent = false) => {
        try {
          if (silent) {
            setRefreshing(true);
          } else {
            setLoading(true);
          }

          setError("");

          const response =
            await getFreshmanApplications();

          const list =
            Array.isArray(
              response?.applications
            )
              ? response.applications
              : [];

          setApplications(list);

        } catch (err) {
          console.error(
            "Freshman applications error:",
            err
          );

          setError(
            err.message ||
              "Failed to load freshman applications."
          );
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      []
    );

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  /*
  |--------------------------------------------------------------------------
  | CLEAN DOCUMENT URL
  |--------------------------------------------------------------------------
  */

  useEffect(() => {
    return () => {
      if (documentUrl) {
        URL.revokeObjectURL(
          documentUrl
        );
      }
    };
  }, [documentUrl]);

  /*
  |--------------------------------------------------------------------------
  | FILTER
  |--------------------------------------------------------------------------
  */

  const filteredApplications =
    useMemo(() => {
      const query =
        search
          .trim()
          .toLowerCase();

      return applications.filter(
        (application) => {
          const status =
            normalizeStatus(
              application?.status
            );

          if (
            statusFilter !== "ALL" &&
            status !== statusFilter
          ) {
            return false;
          }

          if (!query) {
            return true;
          }

          const searchable = [
            application?.applicationNumber,
            application?.firstName,
            application?.middleName,
            application?.lastName,
            application?.email,
            application?.phone,
            application?.nationalId,
            application?.previousSchool,
            application?.region,
            application?.city,
            application?.woreda,
            application?.stream,
            application?.academicYear,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          return searchable.includes(
            query
          );
        }
      );
    }, [
      applications,
      search,
      statusFilter,
    ]);

  const applicationPagination = usePagination(
    filteredApplications,
    [search, statusFilter].join("|")
  );

  /*
  |--------------------------------------------------------------------------
  | STATISTICS
  |--------------------------------------------------------------------------
  */

  const statistics =
    useMemo(() => {
      const pending =
        applications.filter(
          (item) =>
            normalizeStatus(
              item?.status
            ) === "PENDING"
        ).length;

      const approved =
        applications.filter(
          (item) =>
            normalizeStatus(
              item?.status
            ) === "APPROVED"
        ).length;

      const rejected =
        applications.filter(
          (item) =>
            normalizeStatus(
              item?.status
            ) === "REJECTED"
        ).length;

      return {
        total:
          applications.length,
        pending,
        approved,
        rejected,
      };
    }, [applications]);

  /*
  |--------------------------------------------------------------------------
  | VIEW APPLICATION
  |--------------------------------------------------------------------------
  */

  function openApplication(
    application
  ) {
    setSelectedApplication(
      application
    );

    setActionError("");

    setSuccessMessage("");

    setRejectionReason("");
  }

  /*
  |--------------------------------------------------------------------------
  | CLOSE APPLICATION MODAL
  |--------------------------------------------------------------------------
  */

  function closeApplication() {
    if (actionLoading) {
      return;
    }

    setSelectedApplication(null);

    setActionError("");

    setRejectionReason("");
  }

  /*
  |--------------------------------------------------------------------------
  | OPEN DOCUMENT
  |--------------------------------------------------------------------------
  */

  async function openDocument(
    document
  ) {
    try {
      setLoadingDocument(true);

      setSelectedDocument(
        document
      );

      setActionError("");

      if (documentUrl) {
        URL.revokeObjectURL(
          documentUrl
        );
      }

      setDocumentUrl("");

      const url =
        await getFreshmanDocumentBlobUrl(
          document.id
        );

      setDocumentUrl(url);

    } catch (err) {
      console.error(
        "Document open error:",
        err
      );

      setActionError(
        err.message ||
          "Unable to open this document."
      );
    } finally {
      setLoadingDocument(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | CLOSE DOCUMENT
  |--------------------------------------------------------------------------
  */

  function closeDocument() {
    if (documentUrl) {
      URL.revokeObjectURL(
        documentUrl
      );
    }

    setDocumentUrl("");

    setSelectedDocument(null);

    setActionError("");
  }

  /*
  |--------------------------------------------------------------------------
  | APPROVE
  |--------------------------------------------------------------------------
  */

  async function handleApprove() {
    if (!selectedApplication) {
      return;
    }

    const currentStatus =
      normalizeStatus(
        selectedApplication.status
      );

    if (
      currentStatus === "APPROVED"
    ) {
      setActionError(
        "This application has already been approved."
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Approve the freshman application for ${getFullName(
          selectedApplication
        )}?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setActionLoading(true);

      setActionError("");

      setSuccessMessage("");

      const response =
        await updateFreshmanApplicationStatus(
          selectedApplication.id,
          "APPROVED"
        );

      const updated =
        response?.application;

      setSelectedApplication(
        updated || {
          ...selectedApplication,
          status: "Approved",
          rejectionReason: null,
        }
      );

      setApplications(
        (current) =>
          current.map(
            (application) =>
              Number(
                application.id
              ) ===
              Number(
                selectedApplication.id
              )
                ? updated ||
                  {
                    ...application,
                    status: "Approved",
                    rejectionReason:
                      null,
                  }
                : application
          )
      );

      setSuccessMessage(
        "Freshman application approved successfully."
      );

      setRejectionReason("");

      /*
       * Reload from the database so the UI
       * reflects the authoritative backend state.
       */
      await loadApplications(true);

    } catch (err) {
      console.error(
        "Approve application error:",
        err
      );

      setActionError(
        err.message ||
          "Failed to approve application."
      );
    } finally {
      setActionLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | REJECT
  |--------------------------------------------------------------------------
  */

  async function handleReject() {
    if (!selectedApplication) {
      return;
    }

    const reason =
      rejectionReason
        .trim();

    if (!reason) {
      setActionError(
        "A rejection reason is required."
      );

      return;
    }

    const currentStatus =
      normalizeStatus(
        selectedApplication.status
      );

    if (
      currentStatus === "APPROVED"
    ) {
      setActionError(
        "An approved application cannot be rejected."
      );

      return;
    }

    const confirmed =
      window.confirm(
        `Reject the freshman application for ${getFullName(
          selectedApplication
        )}?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setActionLoading(true);

      setActionError("");

      setSuccessMessage("");

      const response =
        await updateFreshmanApplicationStatus(
          selectedApplication.id,
          "REJECTED",
          reason
        );

      const updated =
        response?.application;

      setSelectedApplication(
        updated || {
          ...selectedApplication,
          status: "Rejected",
          rejectionReason: reason,
        }
      );

      setApplications(
        (current) =>
          current.map(
            (application) =>
              Number(
                application.id
              ) ===
              Number(
                selectedApplication.id
              )
                ? updated ||
                  {
                    ...application,
                    status: "Rejected",
                    rejectionReason:
                      reason,
                  }
                : application
          )
      );

      setSuccessMessage(
        "Freshman application rejected successfully."
      );

      await loadApplications(true);

    } catch (err) {
      console.error(
        "Reject application error:",
        err
      );

      setActionError(
        err.message ||
          "Failed to reject application."
      );
    } finally {
      setActionLoading(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | RENDER
  |--------------------------------------------------------------------------
  */

  return (
    <div className="freshman-applications-page">

      <div className="freshman-page-header">

        <div>
          <span className="freshman-eyebrow">
            ADMISSION MANAGEMENT
          </span>

          <h1>
            Freshman Applications
          </h1>

          <p>
            Review, verify, approve and
            reject newly submitted freshman
            admission applications.
          </p>
        </div>

        <button
          type="button"
          className="freshman-refresh-button"
          onClick={() =>
            loadApplications(true)
          }
          disabled={
            loading ||
            refreshing
          }
        >
          <span>
            {refreshing
              ? "Refreshing..."
              : "Refresh Applications"}
          </span>
        </button>

      </div>

      {error && (
        <div className="freshman-alert freshman-alert-error">
          <strong>
            Unable to load applications
          </strong>

          <span>
            {error}
          </span>

          <button
            type="button"
            onClick={() =>
              loadApplications()
            }
          >
            Try Again
          </button>
        </div>
      )}

      {successMessage && (
        <div className="freshman-alert freshman-alert-success">
          {successMessage}
        </div>
      )}

      <div className="freshman-stat-grid">

        <div className="freshman-stat-card">
          <span>Total Applications</span>
          <strong>
            {statistics.total}
          </strong>
        </div>

        <div className="freshman-stat-card pending">
          <span>Pending</span>
          <strong>
            {statistics.pending}
          </strong>
        </div>

        <div className="freshman-stat-card approved">
          <span>Approved</span>
          <strong>
            {statistics.approved}
          </strong>
        </div>

        <div className="freshman-stat-card rejected">
          <span>Rejected</span>
          <strong>
            {statistics.rejected}
          </strong>
        </div>

      </div>

      <section className="freshman-table-card">

        <div className="freshman-toolbar">

          <div className="freshman-search-wrapper">
            <label htmlFor="freshman-search">
              Search applications
            </label>

            <input
              id="freshman-search"
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
              placeholder="Name, application number, email, national ID..."
            />
          </div>

          <div className="freshman-filter-wrapper">
            <label htmlFor="freshman-status-filter">
              Status
            </label>

            <select
              id="freshman-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value
                )
              }
            >
              <option value="ALL">
                All statuses
              </option>

              <option value="PENDING">
                Pending
              </option>

              <option value="APPROVED">
                Approved
              </option>

              <option value="REJECTED">
                Rejected
              </option>
            </select>
          </div>

        </div>

        <div className="freshman-table-summary">
          Showing{" "}
          <strong>
            {filteredApplications.length}
          </strong>{" "}
          of{" "}
          <strong>
            {applications.length}
          </strong>{" "}
          applications
        </div>

        {loading ? (
          <div className="freshman-empty-state">
            <div className="freshman-loader" />

            <h3>
              Loading applications
            </h3>

            <p>
              Fetching freshman admission
              applications...
            </p>
          </div>
        ) : filteredApplications.length ===
          0 ? (
          <div className="freshman-empty-state">
            <div className="freshman-empty-icon">
              📋
            </div>

            <h3>
              No applications found
            </h3>

            <p>
              No freshman applications match
              the current search or filter.
            </p>
          </div>
        ) : (
          <>
<div className="freshman-table-scroll">

            <table className="freshman-table">

              <thead>
                <tr>
                  <th>Application</th>
                  <th>Applicant</th>
                  <th>Contact</th>
                  <th>Academic</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {applicationPagination.visibleItems.map(
                  (application) => {
                    const status =
                      normalizeStatus(
                        application.status
                      );

                    const documents =
                      getDocuments(
                        application
                      );

                    return (
                      <tr
                        key={
                          application.id
                        }
                      >

                        <td>
                          <div className="freshman-application-cell">
                            <strong>
                              {application.applicationNumber ||
                                `#${application.id}`}
                            </strong>

                            <span>
                              ID:{" "}
                              {application.id}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="freshman-person-cell">
                            <strong>
                              {getFullName(
                                application
                              )}
                            </strong>

                            <span>
                              {application.gender ||
                                "—"}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="freshman-contact-cell">
                            <strong>
                              {application.email ||
                                "—"}
                            </strong>

                            <span>
                              {application.phone ||
                                "—"}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="freshman-academic-cell">
                            <strong>
                              {application.academicYear ||
                                "—"}
                            </strong>

                            <span>
                              {application.stream ||
                                "—"}
                            </span>
                          </div>
                        </td>

                        <td>
                          {formatDate(
                            application.submittedAt ||
                              application.createdAt
                          )}
                        </td>

                        <td>
                          <span
                            className={`freshman-status freshman-status-${status.toLowerCase()}`}
                          >
                            {status}
                          </span>
                        </td>

                        <td>
                          <div className="freshman-row-actions">

                            <button
                              type="button"
                              className="freshman-action-button view"
                              onClick={() =>
                                openApplication(
                                  application
                                )
                              }
                            >
                              View
                            </button>

                            <span className="freshman-document-count">
                              {documents.length} docs
                            </span>

                          </div>
                        </td>

                      </tr>
                    );
                  }
                )}
              </tbody>

            </table>
          </div>
          <Pagination {...applicationPagination} />
        </>
)}

      </section>

      {selectedApplication && (
        <div
          className="freshman-modal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeApplication();
            }
          }}
        >

          <div className="freshman-modal">

            <div className="freshman-modal-header">

              <div>
                <span className="freshman-eyebrow">
                  APPLICATION DETAILS
                </span>

                <h2>
                  {getFullName(
                    selectedApplication
                  )}
                </h2>

                <p>
                  {selectedApplication.applicationNumber ||
                    `Application #${selectedApplication.id}`}
                </p>
              </div>

              <button
                type="button"
                className="freshman-modal-close"
                onClick={
                  closeApplication
                }
                disabled={
                  actionLoading
                }
              >
                ×
              </button>

            </div>

            <div className="freshman-modal-body">

              <section className="freshman-detail-section">

                <div className="freshman-detail-title">
                  <h3>
                    Application status
                  </h3>

                  <span
                    className={`freshman-status freshman-status-${normalizeStatus(
                      selectedApplication.status
                    ).toLowerCase()}`}
                  >
                    {normalizeStatus(
                      selectedApplication.status
                    )}
                  </span>
                </div>

                {selectedApplication.rejectionReason && (
                  <div className="freshman-rejection-note">
                    <strong>
                      Rejection reason
                    </strong>

                    <p>
                      {
                        selectedApplication.rejectionReason
                      }
                    </p>
                  </div>
                )}

              </section>

              <section className="freshman-detail-section">

                <h3>
                  Personal Information
                </h3>

                <div className="freshman-info-grid">

                  <InfoItem
                    label="First Name"
                    value={
                      selectedApplication.firstName
                    }
                  />

                  <InfoItem
                    label="Middle Name"
                    value={
                      selectedApplication.middleName
                    }
                  />

                  <InfoItem
                    label="Last Name"
                    value={
                      selectedApplication.lastName
                    }
                  />

                  <InfoItem
                    label="Date of Birth"
                    value={formatDateOnly(
                      selectedApplication.dateOfBirth
                    )}
                  />

                  <InfoItem
                    label="Gender"
                    value={
                      selectedApplication.gender
                    }
                  />

                  <InfoItem
                    label="Phone"
                    value={
                      selectedApplication.phone
                    }
                  />

                  <InfoItem
                    label="Email"
                    value={
                      selectedApplication.email
                    }
                  />

                  <InfoItem
                    label="National ID"
                    value={
                      selectedApplication.nationalId
                    }
                  />

                </div>

              </section>

              <section className="freshman-detail-section">

                <h3>
                  Academic Information
                </h3>

                <div className="freshman-info-grid">

                  <InfoItem
                    label="Academic Year"
                    value={
                      selectedApplication.academicYear
                    }
                  />

                  <InfoItem
                    label="Stream"
                    value={
                      selectedApplication.stream
                    }
                  />

                  <InfoItem
                    label="Previous School"
                    value={
                      selectedApplication.previousSchool
                    }
                  />

                </div>

              </section>

              <section className="freshman-detail-section">

                <h3>
                  Address
                </h3>

                <div className="freshman-info-grid">

                  <InfoItem
                    label="Region"
                    value={
                      selectedApplication.region
                    }
                  />

                  <InfoItem
                    label="City"
                    value={
                      selectedApplication.city
                    }
                  />

                  <InfoItem
                    label="Woreda"
                    value={
                      selectedApplication.woreda
                    }
                  />

                  <InfoItem
                    label="Address"
                    value={
                      selectedApplication.address
                    }
                  />

                </div>

              </section>

              <section className="freshman-detail-section">

                <h3>
                  Emergency Contact
                </h3>

                <div className="freshman-info-grid">

                  <InfoItem
                    label="Emergency Name"
                    value={
                      selectedApplication.emergencyName
                    }
                  />

                  <InfoItem
                    label="Emergency Phone"
                    value={
                      selectedApplication.emergencyPhone
                    }
                  />

                </div>

              </section>

              <section className="freshman-detail-section">

                <div className="freshman-detail-title">
                  <h3>
                    Uploaded Documents
                  </h3>

                  <span>
                    {
                      getDocuments(
                        selectedApplication
                      ).length
                    }{" "}
                    documents
                  </span>
                </div>

                <div className="freshman-document-grid">

                  {getDocuments(
                    selectedApplication
                  ).length === 0 ? (
                    <div className="freshman-document-empty">
                      No uploaded documents
                      were returned.
                    </div>
                  ) : (
                    getDocuments(
                      selectedApplication
                    ).map(
                      (document) => (
                        <div
                          className="freshman-document-card"
                          key={
                            document.id
                          }
                        >

                          <div className="freshman-document-icon">
                            {String(
                              document.mimeType ||
                                ""
                            )
                              .toLowerCase()
                              .includes(
                                "pdf"
                              )
                              ? "PDF"
                              : "IMG"}
                          </div>

                          <div className="freshman-document-info">

                            <strong>
                              {getDocumentLabel(
                                document
                              )}
                            </strong>

                            <span>
                              {
                                document.originalName ||
                                  document.fileName ||
                                  "Document"
                              }
                            </span>

                            <small>
                              {document.verified
                                ? "Verified"
                                : "Not verified"}
                            </small>

                          </div>

                          <button
                            type="button"
                            className="freshman-action-button view-document"
                            onClick={() =>
                              openDocument(
                                document
                              )
                            }
                          >
                            View
                          </button>

                        </div>
                      )
                    )
                  )}

                </div>

              </section>

              <section className="freshman-detail-section">

                <h3>
                  Application Timeline
                </h3>

                <div className="freshman-info-grid">

                  <InfoItem
                    label="Submitted"
                    value={formatDate(
                      selectedApplication.submittedAt ||
                        selectedApplication.createdAt
                    )}
                  />

                  <InfoItem
                    label="Reviewed"
                    value={formatDate(
                      selectedApplication.reviewedAt
                    )}
                  />

                  <InfoItem
                    label="Reviewed By"
                    value={
                      selectedApplication.reviewedBy ||
                      "Not reviewed"
                    }
                  />

                  <InfoItem
                    label="Last Updated"
                    value={formatDate(
                      selectedApplication.updatedAt
                    )}
                  />

                </div>

              </section>

              {actionError && (
                <div className="freshman-alert freshman-alert-error">
                  {actionError}
                </div>
              )}

              {successMessage && (
                <div className="freshman-alert freshman-alert-success">
                  {successMessage}
                </div>
              )}

              <section className="freshman-review-panel">

                <div>
                  <h3>
                    Review decision
                  </h3>

                  <p>
                    Approve the application or
                    reject it with a required
                    reason.
                  </p>
                </div>

                <div className="freshman-review-actions">

                  <button
                    type="button"
                    className="freshman-approve-button"
                    onClick={
                      handleApprove
                    }
                    disabled={
                      actionLoading ||
                      normalizeStatus(
                        selectedApplication.status
                      ) ===
                        "APPROVED"
                    }
                  >
                    {actionLoading
                      ? "Processing..."
                      : "Approve Application"}
                  </button>

                  <textarea
                    value={
                      rejectionReason
                    }
                    onChange={(event) =>
                      setRejectionReason(
                        event.target.value
                      )
                    }
                    placeholder="Enter rejection reason..."
                    rows={4}
                    disabled={
                      actionLoading
                    }
                  />

                  <button
                    type="button"
                    className="freshman-reject-button"
                    onClick={
                      handleReject
                    }
                    disabled={
                      actionLoading ||
                      normalizeStatus(
                        selectedApplication.status
                      ) ===
                        "APPROVED"
                    }
                  >
                    {actionLoading
                      ? "Processing..."
                      : "Reject Application"}
                  </button>

                </div>

              </section>

            </div>

          </div>
        </div>
      )}

      {selectedDocument && (
        <div
          className="freshman-document-backdrop"
          onMouseDown={(event) => {
            if (
              event.target ===
              event.currentTarget
            ) {
              closeDocument();
            }
          }}
        >

          <div className="freshman-document-modal">

            <div className="freshman-document-modal-header">

              <div>
                <strong>
                  {getDocumentLabel(
                    selectedDocument
                  )}
                </strong>

                <span>
                  {
                    selectedDocument.originalName ||
                      selectedDocument.fileName
                  }
                </span>
              </div>

              <button
                type="button"
                onClick={
                  closeDocument
                }
              >
                ×
              </button>

            </div>

            <div className="freshman-document-viewer">

              {loadingDocument ? (
                <div className="freshman-document-loading">
                  <div className="freshman-loader" />

                  <h3>
                    Opening document...
                  </h3>
                </div>
              ) : documentUrl ? (
                String(
                  selectedDocument.mimeType ||
                    ""
                )
                  .toLowerCase()
                  .includes("pdf") ? (
                  <iframe
                    title={
                      getDocumentLabel(
                        selectedDocument
                      )
                    }
                    src={documentUrl}
                  />
                ) : (
                  <img
                    src={documentUrl}
                    alt={
                      getDocumentLabel(
                        selectedDocument
                      )
                    }
                  />
                )
              ) : (
                <div className="freshman-document-loading">
                  Unable to display document.
                </div>
              )}

            </div>

          </div>
        </div>
      )}

    </div>
  );
}

/*
|--------------------------------------------------------------------------
| INFORMATION ITEM
|--------------------------------------------------------------------------
*/

function InfoItem({
  label,
  value,
}) {
  return (
    <div className="freshman-info-item">

      <span>
        {label}
      </span>

      <strong>
        {value || "—"}
      </strong>

    </div>
  );
}

export default FreshmanApplications;