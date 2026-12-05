import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";

import { changeMyPassword } from "../services/api";
import "./ChangePassword.css";

export default function ChangePassword() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [visibleFields, setVisibleFields] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
  });

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
    setError("");
    setSuccess("");
  }

  function togglePasswordVisibility(fieldName) {
    setVisibleFields((previous) => ({
      ...previous,
      [fieldName]: !previous[fieldName],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (form.newPassword.length < 8) {
      setError("The new password must be at least 8 characters long.");
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      setError("The new password and confirmation do not match.");
      return;
    }

    if (form.currentPassword === form.newPassword) {
      setError("The new password must be different from the current password.");
      return;
    }

    try {
      setSubmitting(true);
      const response = await changeMyPassword(
        form.currentPassword,
        form.newPassword,
        form.confirmPassword
      );
      setSuccess(response?.message || "Password changed successfully.");
      setForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (requestError) {
      setError(requestError.message || "Unable to change your password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="change-password-page">
      <header className="change-password-header">
        <div>
          <span className="change-password-eyebrow">ACCOUNT SECURITY</span>
          <h1>Change Password</h1>
          <p>Update the password used to sign in to your SIMS account.</p>
        </div>
        <button
          type="button"
          className="change-password-button change-password-button-secondary"
          onClick={() => navigate("/profile")}
        >
          ← My Profile
        </button>
      </header>

      <section className="change-password-card">
        <div className="change-password-card-heading">
          <div>
            <h2>Set a new password</h2>
            <p>
              Confirm your current password first. Your new password must contain
              at least 8 characters.
            </p>
          </div>
          <span className="change-password-lock" aria-hidden="true">🔐</span>
        </div>

        {error && (
          <div className="change-password-message change-password-message-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="change-password-message change-password-message-success" role="status">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="change-password-form">
          <label>
            Current password
            <span className="change-password-input-wrap">
              <input
                type={visibleFields.currentPassword ? "text" : "password"}
                name="currentPassword"
                value={form.currentPassword}
                onChange={handleChange}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="change-password-visibility"
                onClick={() => togglePasswordVisibility("currentPassword")}
                aria-label={visibleFields.currentPassword ? "Hide current password" : "Show current password"}
                title={visibleFields.currentPassword ? "Hide password" : "Show password"}
              >
                {visibleFields.currentPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
              </button>
            </span>
          </label>

          <label>
            New password
            <span className="change-password-input-wrap">
              <input
                type={visibleFields.newPassword ? "text" : "password"}
                name="newPassword"
                value={form.newPassword}
                onChange={handleChange}
                autoComplete="new-password"
                minLength={8}
                required
              />
              <button
                type="button"
                className="change-password-visibility"
                onClick={() => togglePasswordVisibility("newPassword")}
                aria-label={visibleFields.newPassword ? "Hide new password" : "Show new password"}
                title={visibleFields.newPassword ? "Hide password" : "Show password"}
              >
                {visibleFields.newPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
              </button>
            </span>
          </label>

          <label>
            Confirm new password
            <span className="change-password-input-wrap">
              <input
                type={visibleFields.confirmPassword ? "text" : "password"}
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                autoComplete="new-password"
                minLength={8}
                required
              />
              <button
                type="button"
                className="change-password-visibility"
                onClick={() => togglePasswordVisibility("confirmPassword")}
                aria-label={visibleFields.confirmPassword ? "Hide password confirmation" : "Show password confirmation"}
                title={visibleFields.confirmPassword ? "Hide password" : "Show password"}
              >
                {visibleFields.confirmPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
              </button>
            </span>
          </label>

          <div className="change-password-actions">
            <button
              type="button"
              className="change-password-button change-password-button-secondary"
              onClick={() => navigate("/profile")}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="change-password-button change-password-button-primary"
              disabled={submitting}
            >
              {submitting ? "Saving..." : "Change Password"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
