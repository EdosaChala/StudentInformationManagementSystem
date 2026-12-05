
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { getMyProfile, uploadMyProfilePicture } from "../services/api";
import ProfileAvatar from "../components/ProfileAvatar";
import "./Profile.css";

const SENSITIVE_FIELD_PATTERN =
  /password|token|secret|salt|credential|passwordhash|refresh|resetkey|authorization|cookie|api.?key|otp/i;

function readCurrentUser() {
  try {
    return JSON.parse(
      localStorage.getItem("sims_user") || "null"
    );
  } catch {
    return null;
  }
}

function normalizeRole(value) {
  return String(value || "USER")
    .trim()
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function humanizeKey(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatValue(key, value) {
  if (value === null || value === undefined || value === "") {
    return "Not provided";
  }

  if (typeof value === "boolean") {
    if (/isActive|active/i.test(key)) {
      return value ? "Active" : "Inactive";
    }

    return value ? "Yes" : "No";
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (typeof value === "string") {
    if (
      /(date|createdAt|updatedAt|lastLogin|submittedAt|reviewedAt|enrollmentDate)/i.test(
        key
      )
    ) {
      const parsedDate = new Date(value);

      if (!Number.isNaN(parsedDate.getTime())) {
        return parsedDate.toLocaleString();
      }
    }

    return value;
  }

  return String(value);
}

/*
 * Convert returned profile information into readable rows.
 * Nested objects are expanded. Sensitive fields are excluded.
 */
function collectProfileFields(
  record,
  parentLabel = "",
  depth = 0,
  result = []
) {
  if (
    !record ||
    typeof record !== "object" ||
    Array.isArray(record)
  ) {
    return result;
  }

  for (const [key, value] of Object.entries(record)) {
    if (
      SENSITIVE_FIELD_PATTERN.test(key) ||
      value === undefined ||
      typeof value === "function"
    ) {
      continue;
    }

    const label = parentLabel
      ? `${parentLabel} / ${humanizeKey(key)}`
      : humanizeKey(key);

    if (value && typeof value === "object" && !Array.isArray(value)) {
      if (depth >= 3) {
        result.push({
          label,
          value: "Additional nested information",
        });
      } else {
        collectProfileFields(
          value,
          label,
          depth + 1,
          result
        );
      }

      continue;
    }

    if (Array.isArray(value)) {
      const primitiveItems = value.every(
        (item) =>
          item === null ||
          ["string", "number", "boolean"].includes(typeof item)
      );

      let formattedValue = "No records";

      if (value.length > 0) {
        formattedValue = primitiveItems
          ? value
              .map((item) => String(item ?? ""))
              .filter(Boolean)
              .join(", ")
          : `${value.length} record(s)`;
      }

      result.push({
        label,
        value: formattedValue || "Not provided",
      });

      continue;
    }

    result.push({
      label,
      value: formatValue(key, value),
    });
  }

  return result;
}

function ProfileSection({
  title,
  description,
  record,
  excludeKeys = [],
}) {
  const safeRecord = Object.fromEntries(
    Object.entries(record || {}).filter(
      ([key]) => !excludeKeys.includes(key)
    )
  );

  const fields = collectProfileFields(safeRecord);

  return (
    <section className="profile-section">
      <div className="profile-section-heading">
        <div>
          <h2>{title}</h2>

          {description && (
            <p>{description}</p>
          )}
        </div>

        <span className="profile-section-count">
          {fields.length} fields
        </span>
      </div>

      {fields.length === 0 ? (
        <div className="profile-empty-section">
          No additional information is available in this section.
        </div>
      ) : (
        <div className="profile-field-grid">
          {fields.map((field, index) => (
            <div
              className="profile-field"
              key={`${field.label}-${index}`}
            >
              <span className="profile-field-label">
                {field.label}
              </span>

              <strong className="profile-field-value">
                {field.value}
              </strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function Profile() {
  const navigate = useNavigate();

  const cachedUser = readCurrentUser();

  const [profile, setProfile] = useState(cachedUser);
  const [studentProfile, setStudentProfile] = useState(null);
  const [freshmanApplication, setFreshmanApplication] =
    useState(null);
  const [admissionStatus, setAdmissionStatus] = useState(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingPicture, setUploadingPicture] = useState(false);
  const [pictureMessage, setPictureMessage] = useState("");
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      try {
        setError("");

        if (profileHasNoData(cachedUser)) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        const response = await getMyProfile();

        if (!mounted) {
          return;
        }

        const account =
          response?.user ||
          response?.profile ||
          response?.data?.user ||
          response;

        if (
          !account ||
          typeof account !== "object" ||
          Array.isArray(account)
        ) {
          throw new Error(
            "The server returned an invalid profile response."
          );
        }

        setProfile(account);

        setStudentProfile(
          response?.student ||
          response?.data?.student ||
          account?.student ||
          account?.studentProfile ||
          null
        );

        setFreshmanApplication(
          response?.freshmanApplication ||
          response?.data?.freshmanApplication ||
          account?.freshmanApplication ||
          null
        );

        setAdmissionStatus(
          response?.admissionStatus ??
          account?.admissionStatus ??
          null
        );

        /*
         * Keep the local display name and role synchronized with
         * the latest server response.
         */
        const previousUser = readCurrentUser();

        localStorage.setItem(
          "sims_user",
          JSON.stringify({
            ...(previousUser || {}),
            ...account,
          })
        );

        window.dispatchEvent(
          new Event("sims-auth-changed")
        );
      } catch (err) {
        console.error("Load profile error:", err);

        if (mounted) {
          setError(
            err.message ||
              "Unable to load your profile. Please try again."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    loadProfile();

    return () => {
      mounted = false;
    };
    // Reload only when the user presses Refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadCount]);

  const displayName = [
    profile?.firstName,
    profile?.middleName,
    profile?.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim() ||
    profile?.fullName ||
    profile?.name ||
    profile?.username ||
    profile?.email ||
    "SIMS User";

  const role = String(
    profile?.role || cachedUser?.role || "USER"
  ).toUpperCase();

  const isActive =
    profile?.isActive ??
    profile?.active ??
    null;

  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "U";

  async function handlePictureChange(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setPictureMessage("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPictureMessage("The image must be 5 MB or smaller.");
      return;
    }
    try {
      setUploadingPicture(true);
      setPictureMessage("");
      await uploadMyProfilePicture(file);
      setPictureMessage("Profile picture updated.");
    } catch (uploadError) {
      setPictureMessage(uploadError.message || "Unable to upload profile picture.");
    } finally {
      setUploadingPicture(false);
    }
  }

  const nestedKeys = [
    "student",
    "studentProfile",
    "freshmanApplication",
    "admissionStatus",
  ];

  const admissionRecord =
    admissionStatus &&
    typeof admissionStatus === "object"
      ? admissionStatus
      : admissionStatus !== null
      ? { status: admissionStatus }
      : null;

  return (
    <main className="profile-page">
      <header className="profile-page-header">
        <div>
          <span className="profile-eyebrow">
            MEKDELA AMBA UNIVERSITY · SIMS
          </span>

          <h1>My Profile</h1>

          <p>
            View your account details and available profile
            information.
          </p>
        </div>

        <div className="profile-header-actions">
          <button
            type="button"
            className="profile-button profile-button-secondary"
            onClick={() => navigate("/dashboard")}
          >
            ← Dashboard
          </button>

          <button
            type="button"
            className="profile-button profile-button-primary"
            disabled={loading || refreshing}
            onClick={() => setReloadCount((count) => count + 1)}
          >
            {refreshing ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>
      </header>

      {error && (
        <div className="profile-error" role="alert">
          <strong>Unable to refresh profile</strong>
          <p>{error}</p>

          <button
            type="button"
            onClick={() => setReloadCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="profile-loading">
          <div className="profile-spinner" />

          <h2>Loading your profile</h2>

          <p>
            Retrieving account information from the SIMS server...
          </p>
        </div>
      ) : (
        <>
          <section className="profile-hero">
            <ProfileAvatar
              className="profile-avatar"
              userId={profile?.id || cachedUser?.id}
              initials={initials}
            />

            <div className="profile-hero-content">
              <div className="profile-name-line">
                <h2>{displayName}</h2>

                <span className="profile-role-badge">
                  {normalizeRole(role)}
                </span>
              </div>

              <p className="profile-hero-email">
                {profile?.email || "Email not provided"}
              </p>

              <p className="profile-hero-caption">
                Authenticated SIMS account
              </p>
            </div>

            <div className="profile-status-area">
              <label className="profile-button profile-button-secondary" style={{ cursor: uploadingPicture ? "wait" : "pointer" }}>
                {uploadingPicture ? "Uploading..." : "Change photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePictureChange}
                  disabled={uploadingPicture}
                  style={{ display: "none" }}
                />
              </label>
              {pictureMessage && <small role="status">{pictureMessage}</small>}
              <span
                className={`profile-status ${
                  isActive === false
                    ? "profile-status-inactive"
                    : "profile-status-active"
                }`}
              >
                <span className="profile-status-dot" />
                {isActive === null
                  ? "Status not provided"
                  : isActive
                  ? "Active Account"
                  : "Inactive Account"}
              </span>

              <span className="profile-status-caption">
                Account status
              </span>
            </div>
          </section>

          <ProfileSection
            title="Account Information"
            description="Information associated with your signed-in account."
            record={profile}
            excludeKeys={nestedKeys}
          />

          {studentProfile && (
            <ProfileSection
              title="Linked Student Information"
              description="Student record linked to this account, when available."
              record={studentProfile}
            />
          )}

          {freshmanApplication && (
            <ProfileSection
              title="Freshman Application"
              description="Admission application information associated with this account."
              record={freshmanApplication}
            />
          )}

          {admissionRecord && (
            <ProfileSection
              title="Admission Status"
              description="Admission information returned by the server."
              record={admissionRecord}
            />
          )}

          <footer className="profile-page-footer">
            <span>Student Information Management System</span>
            <span>Mekdela Amba University</span>
            <span>Profile data supplied by the SIMS backend</span>
          </footer>
        </>
      )}
    </main>
  );
}

function profileHasNoData(user) {
  return !user || Object.keys(user).length === 0;
}
