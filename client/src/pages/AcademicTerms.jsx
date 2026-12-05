import {
  useEffect,
  useState,
} from "react";

import {
  getAcademicTerms,
  createAcademicTerm,
  updateAcademicTerm,
  setCurrentAcademicTerm,
  deleteAcademicTerm,
} from "../services/academicTermApi";

const emptyForm = {
  academicYear: new Date().getFullYear(),
  semester: "I",
  startDate: "",
  endDate: "",
  registrationStart: "",
  registrationEnd: "",
  penaltyRegistrationStart: "",
  penaltyRegistrationEnd: "",
  notes: "",
  isCurrent: false,
};

function AcademicTerms() {
  const user = JSON.parse(
    localStorage.getItem(
      "sims_user"
    ) || "null"
  );

  const role =
    user?.role || "";

  const canManage = [
    "ADMIN",
    "REGISTRAR",
  ].includes(role);

  const [
    terms,
    setTerms,
  ] = useState([]);

  const [
    form,
    setForm,
  ] = useState(emptyForm);

  const [
    editingId,
    setEditingId,
  ] = useState(null);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    saving,
    setSaving,
  ] = useState(false);

  const [
    error,
    setError,
  ] = useState("");

  const [
    success,
    setSuccess,
  ] = useState("");

  /*
  |--------------------------------------------------------------------------
  | Load terms
  |--------------------------------------------------------------------------
  */

  async function loadTerms() {
    try {
      setLoading(true);
      setError("");

      const data =
        await getAcademicTerms();

      setTerms(
        Array.isArray(
          data?.terms
        )
          ? data.terms
          : []
      );
    } catch (err) {
      console.error(err);

      setError(
        err?.message ||
          "Failed to load academic terms."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTerms();
  }, []);

  /*
  |--------------------------------------------------------------------------
  | Form
  |--------------------------------------------------------------------------
  */

  function handleChange(
    event
  ) {
    const {
      name,
      value,
      type,
      checked,
    } = event.target;

    setForm(
      (current) => ({
        ...current,

        [name]:
          type === "checkbox"
            ? checked
            : value,
      })
    );
  }

  function resetForm() {
    setEditingId(null);

    setForm(
      emptyForm
    );
  }

  function beginEdit(
    term
  ) {
    setEditingId(
      term.id
    );

    setForm({
      academicYear:
        term.academicYear,
      semester:
        term.semester,
      startDate:
        term.startDate,
      endDate:
        term.endDate,
      registrationStart:
        term.registrationStart,
      registrationEnd:
        term.registrationEnd,
      penaltyRegistrationStart:
        term.penaltyRegistrationStart || "",
      penaltyRegistrationEnd:
        term.penaltyRegistrationEnd || "",
      notes:
        term.notes || "",
      isCurrent:
        Boolean(
          term.isCurrent
        ),
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  /*
  |--------------------------------------------------------------------------
  | Save
  |--------------------------------------------------------------------------
  */

  async function handleSubmit(
    event
  ) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        academicYear:
          Number(
            form.academicYear
          ),

        semester:
          form.semester,

        startDate:
          form.startDate,

        endDate:
          form.endDate,

        registrationStart:
          form.registrationStart,

        registrationEnd:
          form.registrationEnd,

        penaltyRegistrationStart:
          form.penaltyRegistrationStart || null,

        penaltyRegistrationEnd:
          form.penaltyRegistrationEnd || null,

        notes:
          form.notes,

        isCurrent:
          form.isCurrent,
      };

      if (editingId) {
        await updateAcademicTerm(
          editingId,
          payload
        );

        setSuccess(
          "Academic term updated successfully."
        );
      } else {
        await createAcademicTerm(
          payload
        );

        setSuccess(
          "Academic term created successfully."
        );
      }

      resetForm();

      await loadTerms();
    } catch (err) {
      console.error(err);

      setError(
        err?.message ||
          "Failed to save academic term."
      );
    } finally {
      setSaving(false);
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Set current
  |--------------------------------------------------------------------------
  */

  async function handleSetCurrent(
    term
  ) {
    const confirmed =
      window.confirm(
        `Set ${term.academicYear} Semester ${term.semester} as the current academic term?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      await setCurrentAcademicTerm(
        term.id
      );

      setSuccess(
        `${term.academicYear} Semester ${term.semester} is now the current academic term.`
      );

      await loadTerms();
    } catch (err) {
      console.error(err);

      setError(
        err?.message ||
          "Failed to change current term."
      );
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Delete
  |--------------------------------------------------------------------------
  */

  async function handleDelete(
    term
  ) {
    const confirmed =
      window.confirm(
        `Delete ${term.academicYear} Semester ${term.semester}?`
      );

    if (!confirmed) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      await deleteAcademicTerm(
        term.id
      );

      setSuccess(
        "Academic term deleted successfully."
      );

      await loadTerms();
    } catch (err) {
      console.error(err);

      setError(
        err?.message ||
          "Failed to delete academic term."
      );
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Statistics
  |--------------------------------------------------------------------------
  */

  const currentTerm =
    terms.find(
      (term) =>
        term.isCurrent
    );

  const activeTerms =
    terms.filter(
      (term) =>
        term.termStatus ===
        "ACTIVE"
    ).length;

  const registrationOpen =
    terms.filter(
      (term) =>
        term.registrationStatus ===
        "OPEN"
    ).length;

  return (
    <div
      style={{
        padding: "24px",
        maxWidth: "1500px",
        margin: "0 auto",
        fontFamily:
          "Arial, sans-serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          marginBottom: "24px",
        }}
      >
        <h1
          style={{
            margin:
              "0 0 8px",
            fontSize:
              "30px",
            color:
              "#111827",
          }}
        >
          Academic Year & Semester
        </h1>

        <p
          style={{
            margin: 0,
            color:
              "#6b7280",
          }}
        >
          Manage academic terms,
          semester dates and
          registration periods.
        </p>
      </div>

      {/* Messages */}
      {error && (
        <div
          style={{
            padding:
              "13px 16px",
            marginBottom:
              "16px",
            background:
              "#fee2e2",
            color:
              "#991b1b",
            border:
              "1px solid #fecaca",
            borderRadius:
              "8px",
          }}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          style={{
            padding:
              "13px 16px",
            marginBottom:
              "16px",
            background:
              "#dcfce7",
            color:
              "#166534",
            border:
              "1px solid #bbf7d0",
            borderRadius:
              "8px",
          }}
        >
          {success}
        </div>
      )}

      {/* Current term */}
      <section
        style={
          panelStyle
        }
      >
        <h2
          style={
            sectionTitle
          }
        >
          Current Academic Term
        </h2>

        {currentTerm ? (
          <div
            style={{
              display:
                "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(200px, 1fr))",
              gap:
                "14px",
            }}
          >
            <InfoCard
              title="Academic Year"
              value={
                currentTerm
                  .academicYear
              }
            />

            <InfoCard
              title="Semester"
              value={
                currentTerm
                  .semester
              }
            />

            <InfoCard
              title="Term Status"
              value={
                currentTerm
                  .termStatus
              }
            />

            <InfoCard
              title="Registration"
              value={
                currentTerm
                  .registrationStatus
              }
            />

            <InfoCard
              title="Term Starts"
              value={
                currentTerm
                  .startDate
              }
            />

            <InfoCard
              title="Term Ends"
              value={
                currentTerm
                  .endDate
              }
            />
          </div>
        ) : (
          <div
            style={{
              padding:
                "16px",
              background:
                "#fff7ed",
              color:
                "#9a3412",
              borderRadius:
                "8px",
            }}
          >
            No current
            academic term
            has been configured.
          </div>
        )}
      </section>

      {/* Statistics */}
      <div
        style={{
          display:
            "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(190px, 1fr))",
          gap:
            "16px",
          marginBottom:
            "20px",
        }}
      >
        <StatCard
          title="Total Terms"
          value={
            terms.length
          }
        />

        <StatCard
          title="Active Terms"
          value={
            activeTerms
          }
        />

        <StatCard
          title="Registration Open"
          value={
            registrationOpen
          }
        />
      </div>

      {/* Management form */}
      {canManage && (
        <section
          style={
            panelStyle
          }
        >
          <div
            style={{
              display:
                "flex",
              justifyContent:
                "space-between",
              alignItems:
                "center",
              gap:
                "12px",
              marginBottom:
                "18px",
            }}
          >
            <div>
              <h2
                style={{
                  ...sectionTitle,
                  marginBottom:
                    "5px",
                }}
              >
                {editingId
                  ? "Edit Academic Term"
                  : "Create Academic Term"}
              </h2>

              <p
                style={{
                  margin:
                    0,
                  color:
                    "#6b7280",
                  fontSize:
                    "14px",
                }}
              >
                Regular registration status is calculated from the registration dates.
                The penalty window is the supervised late-registration period; after its end date, student registration is closed.
              </p>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={
                  resetForm
                }
                style={
                  secondaryButton
                }
              >
                Cancel Edit
              </button>
            )}
          </div>

          <form
            onSubmit={
              handleSubmit
            }
          >
            <div
              style={{
                display:
                  "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(200px, 1fr))",
                gap:
                  "14px",
              }}
            >
              <Field
                label="Academic Year"
              >
                <input
                  name="academicYear"
                  type="number"
                  min="2000"
                  max="3000"
                  value={
                    form.academicYear
                  }
                  onChange={
                    handleChange
                  }
                  required
                  style={
                    inputStyle
                  }
                />
              </Field>

              <Field
                label="Semester"
              >
                <select
                  name="semester"
                  value={
                    form.semester
                  }
                  onChange={
                    handleChange
                  }
                  required
                  style={
                    inputStyle
                  }
                >
                  <option value="I">
                    Semester I
                  </option>

                  <option value="II">
                    Semester II
                  </option>
                </select>
              </Field>

              <Field
                label="Term Start Date"
              >
                <input
                  name="startDate"
                  type="date"
                  value={
                    form.startDate
                  }
                  onChange={
                    handleChange
                  }
                  required
                  style={
                    inputStyle
                  }
                />
              </Field>

              <Field
                label="Term End Date"
              >
                <input
                  name="endDate"
                  type="date"
                  value={
                    form.endDate
                  }
                  onChange={
                    handleChange
                  }
                  required
                  style={
                    inputStyle
                  }
                />
              </Field>

              <Field
                label="Registration Start"
              >
                <input
                  name="registrationStart"
                  type="date"
                  value={
                    form.registrationStart
                  }
                  onChange={
                    handleChange
                  }
                  required
                  style={
                    inputStyle
                  }
                />
              </Field>

              <Field
                label="Registration End"
              >
                <input
                  name="registrationEnd"
                  type="date"
                  value={
                    form.registrationEnd
                  }
                  onChange={
                    handleChange
                  }
                  required
                  style={
                    inputStyle
                  }
                />
              </Field>
              <Field label="Penalty Registration Start">
                <input
                  name="penaltyRegistrationStart"
                  type="date"
                  value={form.penaltyRegistrationStart}
                  onChange={handleChange}
                  min={form.registrationEnd || undefined}
                  required
                  style={inputStyle}
                />
              </Field>
              <Field label="Penalty Registration End">
                <input
                  name="penaltyRegistrationEnd"
                  type="date"
                  value={form.penaltyRegistrationEnd}
                  onChange={handleChange}
                  min={form.penaltyRegistrationStart || form.registrationEnd || undefined}
                  max={form.endDate || undefined}
                  required
                  style={inputStyle}
                />
              </Field>
            </div>

            <div
              style={{
                marginTop:
                  "14px",
              }}
            >
              <Field
                label="Notes"
              >
                <textarea
                  name="notes"
                  value={
                    form.notes
                  }
                  onChange={
                    handleChange
                  }
                  rows="3"
                  placeholder="Optional academic term notes..."
                  style={{
                    ...inputStyle,
                    width:
                      "100%",
                    boxSizing:
                      "border-box",
                    resize:
                      "vertical",
                  }}
                />
              </Field>
            </div>

            <label
              style={{
                display:
                  "flex",
                alignItems:
                  "center",
                gap:
                  "8px",
                marginTop:
                  "14px",
                fontWeight:
                  "600",
              }}
            >
              <input
                name="isCurrent"
                type="checkbox"
                checked={
                  form.isCurrent
                }
                onChange={
                  handleChange
                }
              />

              Set as current
              academic term
            </label>

            <div
              style={{
                marginTop:
                  "18px",
              }}
            >
              <button
                type="submit"
                disabled={
                  saving
                }
                style={{
                  ...primaryButton,
                  opacity:
                    saving
                      ? 0.7
                      : 1,
                }}
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Term"
                  : "Create Term"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Terms table */}
      <section
        style={
          panelStyle
        }
      >
        <div
          style={{
            display:
              "flex",
            justifyContent:
              "space-between",
            alignItems:
              "center",
            marginBottom:
              "18px",
          }}
        >
          <h2
            style={
              sectionTitle
            }
          >
            Academic Terms
          </h2>

          <button
            type="button"
            onClick={
              loadTerms
            }
            style={
              secondaryButton
            }
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <div
            style={{
              padding:
                "30px",
              textAlign:
                "center",
              color:
                "#6b7280",
            }}
          >
            Loading academic
            terms...
          </div>
        ) : terms.length ===
          0 ? (
          <div
            style={{
              padding:
                "30px",
              textAlign:
                "center",
              color:
                "#6b7280",
            }}
          >
            No academic terms
            found.
          </div>
        ) : (
          <div
            style={{
              overflowX:
                "auto",
            }}
          >
            <table
              style={
                tableStyle
              }
            >
              <thead>
                <tr>
                  <th
                    style={
                      thStyle
                    }
                  >
                    Year
                  </th>

                  <th
                    style={
                      thStyle
                    }
                  >
                    Semester
                  </th>

                  <th
                    style={
                      thStyle
                    }
                  >
                    Term Dates
                  </th>

                  <th
                    style={
                      thStyle
                    }
                  >
                    Registration
                  </th>

                  <th style={thStyle}>
                    Penalty Registration
                  </th>
                  <th
                    style={
                      thStyle
                    }
                  >
                    Term Status
                  </th>

                  <th
                    style={
                      thStyle
                    }
                  >
                    Current
                  </th>

                  {canManage && (
                    <th
                      style={
                        thStyle
                      }
                    >
                      Actions
                    </th>
                  )}
                </tr>
              </thead>

              <tbody>
                {terms.map(
                  (term) => (
                    <tr
                      key={
                        term.id
                      }
                    >
                      <td
                        style={
                          tdStyle
                        }
                      >
                        {
                          term.academicYear
                        }
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {
                          term.semester
                        }
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        <div>
                          {
                            term.startDate
                          }
                        </div>

                        <div
                          style={{
                            color:
                              "#6b7280",
                            fontSize:
                              "12px",
                          }}
                        >
                          to{" "}
                          {
                            term.endDate
                          }
                        </div>
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        <div>
                          {
                            term.registrationStart
                          }
                        </div>

                        <div
                          style={{
                            color:
                              "#6b7280",
                            fontSize:
                              "12px",
                          }}
                        >
                          to{" "}
                          {
                            term.registrationEnd
                          }
                        </div>

                        <div
                          style={{
                            marginTop:
                              "5px",
                          }}
                        >
                          <StatusBadge
                            value={
                              term.registrationStatus
                            }
                            type="registration"
                          />
                        </div>
                      </td>

                      <td style={tdStyle}>
                        {term.penaltyRegistrationStart && term.penaltyRegistrationEnd ? (
                          <>
                            <div>{term.penaltyRegistrationStart}</div>
                            <div style={{ color: "#6b7280", fontSize: "12px" }}>to {term.penaltyRegistrationEnd}</div>
                          </>
                        ) : "Not configured"}
                      </td>
                      <td
                        style={
                          tdStyle
                        }
                      >
                        <StatusBadge
                          value={
                            term.termStatus
                          }
                        />
                      </td>

                      <td
                        style={
                          tdStyle
                        }
                      >
                        {term.isCurrent ? (
                          <span
                            style={{
                              padding:
                                "5px 10px",
                              borderRadius:
                                "15px",
                              background:
                                "#dbeafe",
                              color:
                                "#1d4ed8",
                              fontWeight:
                                "700",
                              fontSize:
                                "12px",
                            }}
                          >
                            CURRENT
                          </span>
                        ) : (
                          <span
                            style={{
                              color:
                                "#9ca3af",
                            }}
                          >
                            No
                          </span>
                        )}
                      </td>

                      {canManage && (
                        <td
                          style={
                            tdStyle
                          }
                        >
                          <div
                            style={{
                              display:
                                "flex",
                              gap:
                                "7px",
                              flexWrap:
                                "wrap",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                beginEdit(
                                  term
                                )
                              }
                              style={
                                smallButton
                              }
                            >
                              Edit
                            </button>

                            {!term.isCurrent && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetCurrent(
                                    term
                                  )
                                }
                                style={
                                  smallButton
                                }
                              >
                                Set Current
                              </button>
                            )}

                            {term.termStatus ===
                              "UPCOMING" &&
                              !term.isCurrent && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDelete(
                                      term
                                    )
                                  }
                                  style={{
                                    ...smallButton,
                                    color:
                                      "#b91c1c",
                                    borderColor:
                                      "#fecaca",
                                  }}
                                >
                                  Delete
                                </button>
                              )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Small components
|--------------------------------------------------------------------------
*/

function Field({
  label,
  children,
}) {
  return (
    <label
      style={{
        display:
          "block",
      }}
    >
      <div
        style={{
          marginBottom:
            "6px",
          fontSize:
            "13px",
          fontWeight:
            "700",
          color:
            "#374151",
        }}
      >
        {label}
      </div>

      {children}
    </label>
  );
}

function InfoCard({
  title,
  value,
}) {
  return (
    <div
      style={{
        padding:
          "15px",
        background:
          "#f9fafb",
        border:
          "1px solid #e5e7eb",
        borderRadius:
          "8px",
      }}
    >
      <div
        style={{
          fontSize:
            "12px",
          color:
            "#6b7280",
          marginBottom:
            "5px",
        }}
      >
        {title}
      </div>

      <strong
        style={{
          fontSize:
            "17px",
        }}
      >
        {value}
      </strong>
    </div>
  );
}

function StatCard({
  title,
  value,
}) {
  return (
    <div
      style={{
        background:
          "#fff",
        padding:
          "20px",
        borderRadius:
          "10px",
        border:
          "1px solid #e5e7eb",
        boxShadow:
          "0 2px 6px rgba(0,0,0,0.04)",
      }}
    >
      <div
        style={{
          color:
            "#6b7280",
          fontSize:
            "13px",
          marginBottom:
            "8px",
        }}
      >
        {title}
      </div>

      <div
        style={{
          fontSize:
            "28px",
          fontWeight:
            "700",
          color:
            "#111827",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function StatusBadge({
  value,
}) {
  const styles = {
    UPCOMING: {
      background:
        "#fef3c7",
      color:
        "#92400e",
    },

    ACTIVE: {
      background:
        "#dcfce7",
      color:
        "#166534",
    },

    COMPLETED: {
      background:
        "#e5e7eb",
      color:
        "#374151",
    },

    NOT_OPEN: {
      background:
        "#f3f4f6",
      color:
        "#4b5563",
    },

    OPEN: {
      background:
        "#dcfce7",
      color:
        "#166534",
    },

    CLOSED: {
      background:
        "#fee2e2",
      color:
        "#991b1b",
    },
  };

  const style =
    styles[value] ||
    styles.COMPLETED;

  return (
    <span
      style={{
        display:
          "inline-block",
        padding:
          "5px 9px",
        borderRadius:
          "14px",
        fontSize:
          "11px",
        fontWeight:
          "700",
        background:
          style.background,
        color:
          style.color,
      }}
    >
      {value}
    </span>
  );
}

/*
|--------------------------------------------------------------------------
| Styles
|--------------------------------------------------------------------------
*/

const panelStyle = {
  background:
    "#fff",
  padding:
    "22px",
  borderRadius:
    "10px",
  marginBottom:
    "20px",
  border:
    "1px solid #e5e7eb",
  boxShadow:
    "0 2px 6px rgba(0,0,0,0.04)",
};

const sectionTitle = {
  marginTop:
    0,
  color:
    "#111827",
};

const inputStyle = {
  width:
    "100%",
  boxSizing:
    "border-box",
  padding:
    "10px 12px",
  border:
    "1px solid #d1d5db",
  borderRadius:
    "6px",
  fontSize:
    "14px",
  background:
    "#fff",
};

const primaryButton = {
  padding:
    "10px 17px",
  border:
    "none",
  borderRadius:
    "6px",
  background:
    "#2563eb",
  color:
    "#fff",
  fontWeight:
    "700",
  cursor:
    "pointer",
};

const secondaryButton = {
  padding:
    "9px 14px",
  border:
    "1px solid #d1d5db",
  borderRadius:
    "6px",
  background:
    "#fff",
  color:
    "#374151",
  fontWeight:
    "600",
  cursor:
    "pointer",
};

const smallButton = {
  padding:
    "7px 10px",
  border:
    "1px solid #d1d5db",
  borderRadius:
    "5px",
  background:
    "#fff",
  color:
    "#374151",
  fontSize:
    "12px",
  fontWeight:
    "600",
  cursor:
    "pointer",
};

const tableStyle = {
  width:
    "100%",
  borderCollapse:
    "collapse",
};

const thStyle = {
  textAlign:
    "left",
  padding:
    "12px",
  background:
    "#f9fafb",
  borderBottom:
    "1px solid #d1d5db",
  whiteSpace:
    "nowrap",
};

const tdStyle = {
  padding:
    "12px",
  borderBottom:
    "1px solid #e5e7eb",
  verticalAlign:
    "top",
};

export default AcademicTerms;
