import { useEffect, useState } from "react";
import { getAuditLogs } from "../services/api";

const ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "LOGIN"
];

const ENTITY_TYPES = [
  "AUTH",
  "USER",
  "STUDENT",
  "COURSE",
  "COURSE_SECTION",
  "ENROLLMENT",
  "GRADE",
  "GRADE_GOVERNANCE",
  "TRANSCRIPT",
  "ACADEMIC_TERM",
  "ACADEMIC_STRUCTURE",
  "STUDENT_ACADEMIC",
  "GRADUATION",
  "REPORT"
];

function AuditLogs() {
  const [logs, setLogs] = useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [page, setPage] =
    useState(1);

  const [limit] =
    useState(15);

  const [total, setTotal] =
    useState(0);

  const [totalPages, setTotalPages] =
    useState(1);

  const [searchInput, setSearchInput] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [action, setAction] =
    useState("");

  const [entityType, setEntityType] =
    useState("");

  /* =======================================================
     LOAD LOGS
  ======================================================= */

  async function loadLogs() {
    try {
      setLoading(true);
      setError("");

      const response =
        await getAuditLogs({
          page,
          limit,
          action,
          entityType,
          search
        });

      const logList =
        Array.isArray(response)
          ? response
          : response?.logs ||
            response?.data?.logs ||
            response?.data ||
            [];

      const pagination =
        response?.pagination ||
        response?.data?.pagination ||
        {};

      setLogs(
        Array.isArray(logList)
          ? logList
          : []
      );

      setTotal(
        Number(
          pagination.total ||
            response?.total ||
            0
        )
      );

      setTotalPages(
        Number(
          pagination.totalPages ||
            response?.totalPages ||
            1
        ) || 1
      );
    } catch (err) {
      console.error(
        "Failed to load audit logs:",
        err
      );

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load audit logs."
      );

      setLogs([]);
      setTotal(0);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }

  /* =======================================================
     LOAD WHEN FILTERS / PAGE CHANGE
  ======================================================= */

  useEffect(() => {
    loadLogs();
  }, [
    page,
    action,
    entityType,
    search
  ]);

  /* =======================================================
     SEARCH
  ======================================================= */

  function handleSearch(event) {
    event.preventDefault();

    setPage(1);
    setSearch(
      searchInput.trim()
    );
  }

  /* =======================================================
     CLEAR FILTERS
  ======================================================= */

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setAction("");
    setEntityType("");
    setPage(1);
  }

  /* =======================================================
     DATE FORMAT
  ======================================================= */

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
      return String(value);
    }

    return date.toLocaleString();
  }

  /* =======================================================
     ROLE FORMAT
  ======================================================= */

  function formatRole(role) {
    if (!role) {
      return "—";
    }

    return String(role)
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(
        /\b\w/g,
        (char) =>
          char.toUpperCase()
      );
  }

  /* =======================================================
     ENTITY FORMAT
  ======================================================= */

  function formatEntity(entity) {
    if (!entity) {
      return "—";
    }

    return String(entity)
      .replace(/_/g, " ")
      .toLowerCase()
      .replace(
        /\b\w/g,
        (char) =>
          char.toUpperCase()
      );
  }

  /* =======================================================
     ACTION STYLE
  ======================================================= */

  function getActionStyle(value) {
    const actionName =
      String(
        value || ""
      ).toUpperCase();

    switch (actionName) {
      case "CREATE":
        return {
          background: "#ecfdf5",
          color: "#047857"
        };

      case "UPDATE":
        return {
          background: "#eff6ff",
          color: "#1d4ed8"
        };

      case "DELETE":
        return {
          background: "#fef2f2",
          color: "#b91c1c"
        };

      case "LOGIN":
        return {
          background: "#fff7ed",
          color: "#c2410c"
        };

      default:
        return {
          background: "#f3f4f6",
          color: "#374151"
        };
    }
  }

  /* =======================================================
     STATUS STYLE
  ======================================================= */

  function getStatusStyle(statusCode) {
    const code =
      Number(statusCode);

    if (
      code >= 200 &&
      code < 300
    ) {
      return {
        background: "#ecfdf5",
        color: "#047857"
      };
    }

    if (
      code >= 300 &&
      code < 400
    ) {
      return {
        background: "#fffbeb",
        color: "#b45309"
      };
    }

    if (code >= 400) {
      return {
        background: "#fef2f2",
        color: "#b91c1c"
      };
    }

    return {
      background: "#f3f4f6",
      color: "#374151"
    };
  }

  /* =======================================================
     USER NAME
  ======================================================= */

  function getUserName(log) {
    if (
      log?.user?.firstName ||
      log?.user?.lastName
    ) {
      return `${log.user.firstName || ""} ${
        log.user.lastName || ""
      }`.trim();
    }

    if (log?.user?.email) {
      return log.user.email;
    }

    if (log?.userEmail) {
      return log.userEmail;
    }

    if (log?.userId) {
      return `User #${log.userId}`;
    }

    return "System";
  }

  /* =======================================================
     LOADING
  ======================================================= */

  if (loading && logs.length === 0) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>
          <div style={styles.loadingIcon}>
            ⟳
          </div>

          <strong>
            Loading audit logs...
          </strong>

          <span>
            Retrieving system activity records.
          </span>
        </div>
      </div>
    );
  }

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div style={styles.page}>
      {/* PAGE HEADER */}

      <div style={styles.headerRow}>
        <div>
          <div style={styles.breadcrumb}>
            Administration / Audit Logs
          </div>

          <h1 style={styles.title}>
            Audit Logs
          </h1>

          <p style={styles.subtitle}>
            Monitor important system activities
            and user actions.
          </p>
        </div>

        <button
          type="button"
          onClick={loadLogs}
          disabled={loading}
          style={styles.primaryButton}
        >
          {loading
            ? "Refreshing..."
            : "↻ Refresh"}
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div style={styles.errorBox}>
          <strong>
            Error
          </strong>

          <span>
            {error}
          </span>

          <button
            type="button"
            onClick={() =>
              setError("")
            }
            style={styles.closeMessage}
          >
            ×
          </button>
        </div>
      )}

      {/* SUMMARY */}

      <div style={styles.summaryGrid}>
        <SummaryCard
          label="Total Records"
          value={total}
          description="Audit records"
        />

        <SummaryCard
          label="Current Page"
          value={logs.length}
          description={`Records shown on page ${page}`}
        />

        <SummaryCard
          label="Page"
          value={`${page} / ${totalPages}`}
          description="Current pagination"
        />
      </div>

      {/* FILTER CARD */}

      <div style={styles.card}>
        <div style={styles.sectionHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              Search & Filters
            </h2>

            <p style={styles.sectionSubtitle}>
              Filter system activity by action,
              entity, or text.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSearch}
          style={styles.filterRow}
        >
          <input
            type="text"
            placeholder="Search description, endpoint, role, or entity ID..."
            value={searchInput}
            onChange={(event) =>
              setSearchInput(
                event.target.value
              )
            }
            style={styles.searchInput}
          />

          <select
            value={action}
            onChange={(event) => {
              setAction(
                event.target.value
              );
              setPage(1);
            }}
            style={styles.filterSelect}
          >
            <option value="">
              All Actions
            </option>

            {ACTIONS.map(
              (actionName) => (
                <option
                  key={actionName}
                  value={actionName}
                >
                  {actionName}
                </option>
              )
            )}
          </select>

          <select
            value={entityType}
            onChange={(event) => {
              setEntityType(
                event.target.value
              );
              setPage(1);
            }}
            style={styles.filterSelect}
          >
            <option value="">
              All Entities
            </option>

            {ENTITY_TYPES.map(
              (entity) => (
                <option
                  key={entity}
                  value={entity}
                >
                  {formatEntity(entity)}
                </option>
              )
            )}
          </select>

          <button
            type="submit"
            style={styles.primaryButton}
          >
            Search
          </button>

          <button
            type="button"
            onClick={
              clearFilters
            }
            style={
              styles.secondaryButton
            }
          >
            Clear
          </button>
        </form>
      </div>

      {/* LOG TABLE */}

      <div style={styles.card}>
        <div style={styles.tableHeader}>
          <div>
            <h2 style={styles.sectionTitle}>
              System Activity
            </h2>

            <p style={styles.sectionSubtitle}>
              {total} audit record
              {total === 1
                ? ""
                : "s"} found.
            </p>
          </div>

          {loading && (
            <span style={styles.loadingText}>
              Updating...
            </span>
          )}
        </div>

        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>
                  Date
                </th>

                <th style={styles.th}>
                  User
                </th>

                <th style={styles.th}>
                  Role
                </th>

                <th style={styles.th}>
                  Action
                </th>

                <th style={styles.th}>
                  Entity
                </th>

                <th style={styles.th}>
                  Description
                </th>

                <th style={styles.th}>
                  Method
                </th>

                <th style={styles.th}>
                  Status
                </th>

                <th style={styles.th}>
                  IP Address
                </th>
              </tr>
            </thead>

            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan="9"
                    style={
                      styles.emptyCell
                    }
                  >
                    <div
                      style={
                        styles.emptyState
                      }
                    >
                      <div
                        style={
                          styles.emptyIcon
                        }
                      >
                        ◌
                      </div>

                      <strong>
                        No audit logs found
                      </strong>

                      <span>
                        Try changing your
                        search or filter
                        criteria.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    style={
                      styles.tableRow
                    }
                  >
                    {/* DATE */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <span
                        style={
                          styles.dateText
                        }
                      >
                        {formatDate(
                          log.createdAt ||
                            log.created_at
                        )}
                      </span>
                    </td>

                    {/* USER */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <div
                        style={
                          styles.userCell
                        }
                      >
                        <div
                          style={
                            styles.avatar
                          }
                        >
                          {getUserName(
                            log
                          )
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <strong>
                            {getUserName(
                              log
                            )}
                          </strong>

                          {log.user?.email && (
                            <span
                              style={
                                styles.userEmail
                              }
                            >
                              {
                                log.user
                                  .email
                              }
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* ROLE */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <span
                        style={
                          styles.roleBadge
                        }
                      >
                        {formatRole(
                          log.role
                        )}
                      </span>
                    </td>

                    {/* ACTION */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <span
                        style={{
                          ...getActionStyle(
                            log.action
                          ),
                          ...styles.actionBadge
                        }}
                      >
                        {log.action ||
                          "ACTION"}
                      </span>
                    </td>

                    {/* ENTITY */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <div
                        style={
                          styles.entityCell
                        }
                      >
                        <strong>
                          {formatEntity(
                            log.entityType
                          )}
                        </strong>

                        {log.entityId && (
                          <span
                            style={
                              styles.entityId
                            }
                          >
                            #{log.entityId}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* DESCRIPTION */}

                    <td
                      style={{
                        ...styles.td,
                        minWidth:
                          "280px"
                      }}
                    >
                      <span
                        style={
                          styles.description
                        }
                      >
                        {log.description ||
                          "—"}
                      </span>
                    </td>

                    {/* METHOD */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <span
                        style={
                          styles.methodBadge
                        }
                      >
                        {log.method ||
                          "—"}
                      </span>
                    </td>

                    {/* STATUS */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <span
                        style={{
                          ...getStatusStyle(
                            log.statusCode
                          ),
                          ...styles.statusBadge
                        }}
                      >
                        {log.statusCode ||
                          "—"}
                      </span>
                    </td>

                    {/* IP */}

                    <td
                      style={
                        styles.td
                      }
                    >
                      <span
                        style={
                          styles.ipText
                        }
                      >
                        {log.ipAddress ||
                          "—"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}

        <div style={styles.pagination}>
          <button
            type="button"
            disabled={
              page <= 1 ||
              loading
            }
            onClick={() =>
              setPage(
                (current) =>
                  current - 1
              )
            }
            style={
              paginationButtonStyle(
                page <= 1 ||
                  loading
              )
            }
          >
            ← Previous
          </button>

          <div
            style={
              styles.pageIndicator
            }
          >
            Page{" "}
            <strong>
              {page}
            </strong>{" "}
            of{" "}
            <strong>
              {totalPages}
            </strong>
          </div>

          <button
            type="button"
            disabled={
              page >= totalPages ||
              loading
            }
            onClick={() =>
              setPage(
                (current) =>
                  current + 1
              )
            }
            style={
              paginationButtonStyle(
                page >= totalPages ||
                  loading
              )
            }
          >
            Next →
          </button>
        </div>
      </div>

      {/* AUDIT INFORMATION */}

      <div style={styles.card}>
        <h2 style={styles.sectionTitle}>
          Audit Logging
        </h2>

        <p style={styles.infoText}>
          SIMS records successful authentication
          and important create, update, and delete
          operations. Audit records include the
          acting user, role, action, entity,
          endpoint, HTTP status, and IP address.
        </p>
      </div>
    </div>
  );
}

/* =========================================================
   SUMMARY CARD
========================================================= */

function SummaryCard({
  label,
  value,
  description
}) {
  return (
    <div style={styles.summaryCard}>
      <span style={styles.summaryLabel}>
        {label}
      </span>

      <strong style={styles.summaryValue}>
        {value}
      </strong>

      <span
        style={
          styles.summaryDescription
        }
      >
        {description}
      </span>
    </div>
  );
}

/* =========================================================
   PAGINATION BUTTON
========================================================= */

function paginationButtonStyle(
  disabled
) {
  return {
    padding: "9px 14px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: disabled
      ? "#f3f4f6"
      : "#ffffff",
    color: disabled
      ? "#9ca3af"
      : "#374151",
    cursor: disabled
      ? "not-allowed"
      : "pointer",
    fontSize: "13px",
    fontWeight: "600"
  };
}

/* =========================================================
   STYLES
========================================================= */

const styles = {
  page: {
    padding: "28px",
    maxWidth: "1600px",
    margin: "0 auto",
    boxSizing: "border-box"
  },

  breadcrumb: {
    fontSize: "12px",
    color: "#6b7280",
    marginBottom: "7px",
    fontWeight: "600"
  },

  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap"
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.2,
    color: "#111827"
  },

  subtitle: {
    marginTop: "8px",
    marginBottom: 0,
    color: "#6b7280",
    fontSize: "15px",
    lineHeight: 1.5
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow:
      "0 2px 10px rgba(0,0,0,0.035)"
  },

  primaryButton: {
    background: "#2563eb",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    padding: "11px 17px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  secondaryButton: {
    background: "#ffffff",
    color: "#374151",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    padding: "10px 15px",
    fontSize: "14px",
    fontWeight: "600",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },

  errorBox: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "12px 42px 12px 14px",
    borderRadius: "8px",
    marginBottom: "18px",
    fontSize: "14px"
  },

  closeMessage: {
    position: "absolute",
    right: "12px",
    top: "7px",
    border: "none",
    background: "transparent",
    color: "inherit",
    fontSize: "21px",
    cursor: "pointer"
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "15px",
    marginBottom: "20px"
  },

  summaryCard: {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    padding: "18px",
    minHeight: "110px",
    boxSizing: "border-box"
  },

  summaryLabel: {
    display: "block",
    color: "#6b7280",
    fontSize: "13px",
    fontWeight: "600"
  },

  summaryValue: {
    display: "block",
    color: "#111827",
    fontSize: "27px",
    marginTop: "11px"
  },

  summaryDescription: {
    display: "block",
    color: "#9ca3af",
    fontSize: "12px",
    marginTop: "5px"
  },

  sectionHeader: {
    marginBottom: "18px"
  },

  sectionTitle: {
    margin: 0,
    fontSize: "20px",
    color: "#111827",
    fontWeight: "700"
  },

  sectionSubtitle: {
    margin: "6px 0 0",
    color: "#6b7280",
    fontSize: "13px"
  },

  filterRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap"
  },

  searchInput: {
    flex: "1 1 360px",
    minWidth: "260px",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    fontSize: "14px",
    boxSizing: "border-box"
  },

  filterSelect: {
    minWidth: "165px",
    padding: "11px 12px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    background: "#ffffff",
    fontSize: "14px"
  },

  tableHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "15px",
    marginBottom: "18px"
  },

  loadingText: {
    color: "#6b7280",
    fontSize: "12px"
  },

  tableWrapper: {
    overflowX: "auto",
    border: "1px solid #e5e7eb",
    borderRadius: "9px"
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1350px"
  },

  th: {
    padding: "13px",
    textAlign: "left",
    background: "#f9fafb",
    borderBottom:
      "1px solid #e5e7eb",
    color: "#374151",
    fontSize: "12px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  td: {
    padding: "13px",
    borderBottom:
      "1px solid #f3f4f6",
    color: "#374151",
    fontSize: "13px",
    verticalAlign: "middle"
  },

  tableRow: {
    background: "#ffffff"
  },

  dateText: {
    color: "#4b5563",
    whiteSpace: "nowrap"
  },

  userCell: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    minWidth: "175px"
  },

  avatar: {
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    background: "#eff6ff",
    color: "#2563eb",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: "800",
    flexShrink: 0
  },

  userEmail: {
    display: "block",
    marginTop: "3px",
    color: "#9ca3af",
    fontSize: "11px"
  },

  roleBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "14px",
    background: "#f3f4f6",
    color: "#4b5563",
    fontSize: "11px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  actionBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: "14px",
    fontSize: "11px",
    fontWeight: "700",
    whiteSpace: "nowrap"
  },

  entityCell: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    whiteSpace: "nowrap"
  },

  entityId: {
    color: "#6b7280",
    fontSize: "11px",
    fontWeight: "600"
  },

  description: {
    color: "#4b5563",
    lineHeight: 1.5
  },

  methodBadge: {
    display: "inline-block",
    padding: "4px 7px",
    borderRadius: "5px",
    background: "#f3f4f6",
    color: "#374151",
    fontSize: "10px",
    fontWeight: "700"
  },

  statusBadge: {
    display: "inline-block",
    padding: "4px 7px",
    borderRadius: "5px",
    fontSize: "10px",
    fontWeight: "700"
  },

  ipText: {
    color: "#6b7280",
    fontSize: "12px",
    whiteSpace: "nowrap"
  },

  emptyCell: {
    padding: 0
  },

  emptyState: {
    padding: "45px 20px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    color: "#6b7280"
  },

  emptyIcon: {
    fontSize: "30px",
    color: "#9ca3af"
  },

  pagination: {
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: "15px",
    marginTop: "20px"
  },

  pageIndicator: {
    color: "#4b5563",
    fontSize: "13px"
  },

  infoText: {
    margin: "8px 0 0",
    color: "#6b7280",
    fontSize: "13px",
    lineHeight: 1.7,
    maxWidth: "900px"
  },

  loadingCard: {
    minHeight: "250px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "12px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "9px",
    color: "#6b7280"
  },

  loadingIcon: {
    fontSize: "30px",
    color: "#2563eb",
    marginBottom: "5px"
  }
};

export default AuditLogs;