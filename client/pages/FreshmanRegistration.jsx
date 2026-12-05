import React, { useState } from "react";

const API_URL = "http://localhost:5000";

const initialForm = {
  firstName: "",
  middleName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  phone: "",
  email: "",
  nationalId: "",

  academicYear: "",
  stream: "",
  previousSchool: "",

  region: "",
  city: "",
  woreda: "",
  address: "",

  emergencyName: "",
  emergencyPhone: "",

  password: "",
  confirmPassword: "",

  terms: false,
};

const initialDocuments = {
  grade8: null,
  grade9: null,
  grade10: null,
  grade11: null,
  grade12: null,
  nationalExam: null,
};

function FreshmanRegistration() {
  const [form, setForm] =
    useState(initialForm);

  const [documents, setDocuments] =
    useState(initialDocuments);

  const [loading, setLoading] =
    useState(false);

  const [successMessage, setSuccessMessage] =
    useState("");

  const [errorMessage, setErrorMessage] =
    useState("");

  const [application, setApplication] =
    useState(null);

  /*
  |--------------------------------------------------------------------------
  | Handle text/select input
  |--------------------------------------------------------------------------
  */

  const handleChange = (event) => {
    const {
      name,
      value,
      type,
      checked,
    } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]:
        type === "checkbox"
          ? checked
          : value,
    }));
  };

  /*
  |--------------------------------------------------------------------------
  | Handle document upload
  |--------------------------------------------------------------------------
  */

  const handleFileChange = (
    event,
    fieldName
  ) => {
    const file =
      event.target.files?.[0] || null;

    setDocuments((previous) => ({
      ...previous,
      [fieldName]: file,
    }));
  };

  /*
  |--------------------------------------------------------------------------
  | Validate form
  |--------------------------------------------------------------------------
  */

  const validateForm = () => {
    if (!form.firstName.trim()) {
      return "First name is required.";
    }

    if (!form.middleName.trim()) {
      return "Middle name is required.";
    }

    if (!form.lastName.trim()) {
      return "Last name is required.";
    }

    if (!form.dateOfBirth) {
      return "Date of birth is required.";
    }

    if (!form.gender) {
      return "Gender is required.";
    }

    if (!form.phone.trim()) {
      return "Phone number is required.";
    }

    if (!form.email.trim()) {
      return "Email address is required.";
    }

    if (!form.nationalId.trim()) {
      return "National ID is required.";
    }

    if (!form.academicYear.trim()) {
      return "Academic year is required.";
    }

    if (!form.stream) {
      return "Academic stream is required.";
    }

    if (!form.previousSchool.trim()) {
      return "Previous school is required.";
    }

    if (!form.region.trim()) {
      return "Region is required.";
    }

    if (!form.city.trim()) {
      return "City is required.";
    }

    if (!form.woreda.trim()) {
      return "Woreda is required.";
    }

    if (!form.address.trim()) {
      return "Address is required.";
    }

    if (!form.emergencyName.trim()) {
      return "Emergency contact name is required.";
    }

    if (!form.emergencyPhone.trim()) {
      return "Emergency contact phone is required.";
    }

    if (form.password.length < 8) {
      return "Password must be at least 8 characters.";
    }

    if (
      form.password !==
      form.confirmPassword
    ) {
      return "Password and confirmation password do not match.";
    }

    if (!form.terms) {
      return "You must accept the terms and conditions.";
    }

    const requiredDocuments = [
      ["grade8", "Grade 8 Certificate"],
      ["grade9", "Grade 9 Certificate"],
      ["grade10", "Grade 10 Certificate"],
      ["grade11", "Grade 11 Certificate"],
      ["grade12", "Grade 12 Certificate"],
      [
        "nationalExam",
        "National Examination Result",
      ],
    ];

    for (const [
      key,
      label,
    ] of requiredDocuments) {
      if (!documents[key]) {
        return `${label} is required.`;
      }
    }

    return null;
  };

  /*
  |--------------------------------------------------------------------------
  | Submit registration
  |--------------------------------------------------------------------------
  */

  const handleSubmit = async (event) => {
    event.preventDefault();

    setSuccessMessage("");
    setErrorMessage("");
    setApplication(null);

    const validationError =
      validateForm();

    if (validationError) {
      setErrorMessage(
        validationError
      );

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });

      return;
    }

    setLoading(true);

    try {
      const formData =
        new FormData();

      /*
      |--------------------------------------------------------------------------
      | Add normal fields
      |--------------------------------------------------------------------------
      */

      Object.entries(form).forEach(
        ([key, value]) => {
          if (
            key !== "confirmPassword"
          ) {
            formData.append(
              key,
              String(value)
            );
          }
        }
      );

      /*
      |--------------------------------------------------------------------------
      | Add confirmation password
      |--------------------------------------------------------------------------
      */

      formData.append(
        "confirmPassword",
        form.confirmPassword
      );

      /*
      |--------------------------------------------------------------------------
      | Add documents
      |--------------------------------------------------------------------------
      */

      Object.entries(documents).forEach(
        ([fieldName, file]) => {
          if (file) {
            formData.append(
              fieldName,
              file
            );
          }
        }
      );

      /*
      |--------------------------------------------------------------------------
      | Send request
      |--------------------------------------------------------------------------
      */

      const response = await fetch(
        `${API_URL}/api/freshman/register`,
        {
          method: "POST",
          body: formData,
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch {
        throw new Error(
          "The server returned an invalid response."
        );
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Failed to submit freshman application."
        );
      }

      /*
      |--------------------------------------------------------------------------
      | Success
      |--------------------------------------------------------------------------
      */

      setSuccessMessage(
        data.message ||
          "Freshman application submitted successfully. Your application is pending review."
      );

      setApplication(
        data.application || null
      );

      /*
      |--------------------------------------------------------------------------
      | Clear form
      |--------------------------------------------------------------------------
      */

      setForm(initialForm);
      setDocuments(initialDocuments);

      /*
      |--------------------------------------------------------------------------
      | Scroll to top
      |--------------------------------------------------------------------------
      */

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (error) {
      console.error(
        "Freshman registration error:",
        error
      );

      setErrorMessage(
        error.message ||
          "Failed to submit freshman application."
      );

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      setLoading(false);
    }
  };

  /*
  |--------------------------------------------------------------------------
  | Reset form
  |--------------------------------------------------------------------------
  */

  const handleReset = () => {
    setForm(initialForm);
    setDocuments(initialDocuments);
    setSuccessMessage("");
    setErrorMessage("");
    setApplication(null);
  };

  /*
  |--------------------------------------------------------------------------
  | Render
  |--------------------------------------------------------------------------
  */

  return (
    <div className="freshman-page">
      <div className="freshman-container">

        {/* Header */}

        <div className="page-header">
          <div>
            <h1>
              Freshman Registration
            </h1>

            <p>
              Submit a new freshman
              application for Registrar
              review.
            </p>
          </div>
        </div>

        {/* Success */}

        {successMessage && (
          <div className="alert success">
            <strong>
              Registration Successful
            </strong>

            <p>
              {successMessage}
            </p>

            {application?.id && (
              <p>
                Application ID:{" "}
                <strong>
                  {application.id}
                </strong>
              </p>
            )}
          </div>
        )}

        {/* Error */}

        {errorMessage && (
          <div className="alert error">
            <strong>
              Registration Error
            </strong>

            <p>
              {errorMessage}
            </p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
        >

          {/* Personal Information */}

          <section className="form-section">
            <div className="section-title">
              <h2>
                Personal Information
              </h2>

              <p>
                Enter the applicant's
                personal information.
              </p>
            </div>

            <div className="form-grid">

              <div className="form-group">
                <label>
                  First Name *
                </label>

                <input
                  type="text"
                  name="firstName"
                  value={
                    form.firstName
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="First name"
                />
              </div>

              <div className="form-group">
                <label>
                  Middle Name *
                </label>

                <input
                  type="text"
                  name="middleName"
                  value={
                    form.middleName
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Middle name"
                />
              </div>

              <div className="form-group">
                <label>
                  Last Name *
                </label>

                <input
                  type="text"
                  name="lastName"
                  value={
                    form.lastName
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Last name"
                />
              </div>

              <div className="form-group">
                <label>
                  Date of Birth *
                </label>

                <input
                  type="date"
                  name="dateOfBirth"
                  value={
                    form.dateOfBirth
                  }
                  onChange={
                    handleChange
                  }
                />
              </div>

              <div className="form-group">
                <label>
                  Gender *
                </label>

                <select
                  name="gender"
                  value={
                    form.gender
                  }
                  onChange={
                    handleChange
                  }
                >
                  <option value="">
                    Select gender
                  </option>

                  <option value="MALE">
                    Male
                  </option>

                  <option value="FEMALE">
                    Female
                  </option>
                </select>
              </div>

              <div className="form-group">
                <label>
                  Phone *
                </label>

                <input
                  type="tel"
                  name="phone"
                  value={
                    form.phone
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="+251..."
                />
              </div>

              <div className="form-group">
                <label>
                  Email *
                </label>

                <input
                  type="email"
                  name="email"
                  value={
                    form.email
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="student@example.com"
                />
              </div>

              <div className="form-group">
                <label>
                  National ID *
                </label>

                <input
                  type="text"
                  name="nationalId"
                  value={
                    form.nationalId
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="National ID number"
                />
              </div>

            </div>
          </section>

          {/* Academic Information */}

          <section className="form-section">
            <div className="section-title">
              <h2>
                Academic Information
              </h2>

              <p>
                Provide the applicant's
                previous academic information.
              </p>
            </div>

            <div className="form-grid">

              <div className="form-group">
                <label>
                  Academic Year *
                </label>

                <input
                  type="text"
                  name="academicYear"
                  value={
                    form.academicYear
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="2026/27"
                />
              </div>

              <div className="form-group">
                <label>
                  Academic Stream *
                </label>

                <select
                  name="stream"
                  value={
                    form.stream
                  }
                  onChange={
                    handleChange
                  }
                >
                  <option value="">
                    Select stream
                  </option>

                  <option value="NATURAL_SCIENCE">
                    Natural Science
                  </option>

                  <option value="SOCIAL_SCIENCE">
                    Social Science
                  </option>
                </select>
              </div>

              <div className="form-group full-width">
                <label>
                  Previous School *
                </label>

                <input
                  type="text"
                  name="previousSchool"
                  value={
                    form.previousSchool
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Name of previous school"
                />
              </div>

            </div>
          </section>

          {/* Address */}

          <section className="form-section">
            <div className="section-title">
              <h2>
                Address Information
              </h2>

              <p>
                Enter the applicant's
                current address.
              </p>
            </div>

            <div className="form-grid">

              <div className="form-group">
                <label>
                  Region *
                </label>

                <input
                  type="text"
                  name="region"
                  value={
                    form.region
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Region"
                />
              </div>

              <div className="form-group">
                <label>
                  City *
                </label>

                <input
                  type="text"
                  name="city"
                  value={
                    form.city
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="City"
                />
              </div>

              <div className="form-group">
                <label>
                  Woreda *
                </label>

                <input
                  type="text"
                  name="woreda"
                  value={
                    form.woreda
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Woreda"
                />
              </div>

              <div className="form-group full-width">
                <label>
                  Address *
                </label>

                <textarea
                  name="address"
                  value={
                    form.address
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Full address"
                  rows="3"
                />
              </div>

            </div>
          </section>

          {/* Emergency Contact */}

          <section className="form-section">
            <div className="section-title">
              <h2>
                Emergency Contact
              </h2>

              <p>
                Provide emergency contact
                information.
              </p>
            </div>

            <div className="form-grid">

              <div className="form-group">
                <label>
                  Emergency Contact Name *
                </label>

                <input
                  type="text"
                  name="emergencyName"
                  value={
                    form.emergencyName
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Full name"
                />
              </div>

              <div className="form-group">
                <label>
                  Emergency Phone *
                </label>

                <input
                  type="tel"
                  name="emergencyPhone"
                  value={
                    form.emergencyPhone
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="+251..."
                />
              </div>

            </div>
          </section>

          {/* Documents */}

          <section className="form-section">
            <div className="section-title">
              <h2>
                Required Documents
              </h2>

              <p>
                Upload all required
                academic documents.
              </p>
            </div>

            <div className="documents-grid">

              <DocumentUpload
                label="Grade 8 Certificate"
                fieldName="grade8"
                file={
                  documents.grade8
                }
                onChange={
                  handleFileChange
                }
              />

              <DocumentUpload
                label="Grade 9 Certificate"
                fieldName="grade9"
                file={
                  documents.grade9
                }
                onChange={
                  handleFileChange
                }
              />

              <DocumentUpload
                label="Grade 10 Certificate"
                fieldName="grade10"
                file={
                  documents.grade10
                }
                onChange={
                  handleFileChange
                }
              />

              <DocumentUpload
                label="Grade 11 Certificate"
                fieldName="grade11"
                file={
                  documents.grade11
                }
                onChange={
                  handleFileChange
                }
              />

              <DocumentUpload
                label="Grade 12 Certificate"
                fieldName="grade12"
                file={
                  documents.grade12
                }
                onChange={
                  handleFileChange
                }
              />

              <DocumentUpload
                label="National Examination Result"
                fieldName="nationalExam"
                file={
                  documents.nationalExam
                }
                onChange={
                  handleFileChange
                }
              />

            </div>
          </section>

          {/* Account */}

          <section className="form-section">
            <div className="section-title">
              <h2>
                Student Account
              </h2>

              <p>
                Create the password that
                will be used after the
                Registrar approves the
                application.
              </p>
            </div>

            <div className="form-grid">

              <div className="form-group">
                <label>
                  Password *
                </label>

                <input
                  type="password"
                  name="password"
                  value={
                    form.password
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Minimum 8 characters"
                />
              </div>

              <div className="form-group">
                <label>
                  Confirm Password *
                </label>

                <input
                  type="password"
                  name="confirmPassword"
                  value={
                    form.confirmPassword
                  }
                  onChange={
                    handleChange
                  }
                  placeholder="Confirm password"
                />
              </div>

            </div>

            <label className="terms">
              <input
                type="checkbox"
                name="terms"
                checked={
                  form.terms
                }
                onChange={
                  handleChange
                }
              />

              <span>
                I confirm that the
                information provided is
                correct and I accept the
                terms and conditions.
              </span>
            </label>
          </section>

          {/* Buttons */}

          <div className="form-actions">

            <button
              type="button"
              className="btn secondary"
              onClick={handleReset}
              disabled={loading}
            >
              Clear
            </button>

            <button
              type="submit"
              className="btn primary"
              disabled={loading}
            >
              {loading
                ? "Submitting..."
                : "Submit Application"}
            </button>

          </div>

        </form>
      </div>

      {/* Styles */}

      <style>{`
        * {
          box-sizing: border-box;
        }

        .freshman-page {
          min-height: 100vh;
          background: #f4f6f9;
          padding: 30px;
        }

        .freshman-container {
          max-width: 1100px;
          margin: 0 auto;
        }

        .page-header {
          background: white;
          border-radius: 12px;
          padding: 25px;
          margin-bottom: 20px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.06);
        }

        .page-header h1 {
          margin: 0 0 8px;
          font-size: 28px;
          color: #1f2937;
        }

        .page-header p {
          margin: 0;
          color: #6b7280;
        }

        .alert {
          padding: 16px 20px;
          border-radius: 10px;
          margin-bottom: 20px;
        }

        .alert p {
          margin: 7px 0 0;
        }

        .alert.success {
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          color: #065f46;
        }

        .alert.error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #991b1b;
        }

        .form-section {
          background: white;
          border-radius: 12px;
          padding: 25px;
          margin-bottom: 20px;
          box-shadow: 0 2px 10px rgba(0,0,0,0.05);
        }

        .section-title {
          border-bottom: 1px solid #e5e7eb;
          margin-bottom: 22px;
          padding-bottom: 15px;
        }

        .section-title h2 {
          margin: 0 0 6px;
          font-size: 20px;
          color: #111827;
        }

        .section-title p {
          margin: 0;
          color: #6b7280;
          font-size: 14px;
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 18px;
        }

        .form-group {
          display: flex;
          flex-direction: column;
        }

        .form-group.full-width {
          grid-column: 1 / -1;
        }

        .form-group label {
          margin-bottom: 7px;
          font-weight: 600;
          color: #374151;
          font-size: 14px;
        }

        .form-group input,
        .form-group select,
        .form-group textarea {
          width: 100%;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          padding: 11px 13px;
          font-size: 14px;
          outline: none;
          background: white;
          transition: border-color 0.2s,
            box-shadow 0.2s;
        }

        .form-group input:focus,
        .form-group select:focus,
        .form-group textarea:focus {
          border-color: #2563eb;
          box-shadow:
            0 0 0 3px
            rgba(37, 99, 235, 0.1);
        }

        .form-group textarea {
          resize: vertical;
        }

        .documents-grid {
          display: grid;
          grid-template-columns: repeat(
            2,
            minmax(0, 1fr)
          );
          gap: 18px;
        }

        .document-box {
          border: 1px solid #e5e7eb;
          border-radius: 10px;
          padding: 16px;
          background: #fafafa;
        }

        .document-box label {
          display: block;
          font-weight: 600;
          color: #374151;
          margin-bottom: 10px;
          font-size: 14px;
        }

        .document-box input {
          width: 100%;
          font-size: 13px;
        }

        .selected-file {
          margin-top: 8px;
          color: #047857;
          font-size: 13px;
          word-break: break-word;
        }

        .terms {
          display: flex;
          gap: 10px;
          align-items: flex-start;
          margin-top: 22px;
          color: #374151;
          font-size: 14px;
        }

        .terms input {
          margin-top: 3px;
        }

        .form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          margin-bottom: 30px;
        }

        .btn {
          border: none;
          border-radius: 8px;
          padding: 12px 22px;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
        }

        .btn.primary {
          background: #2563eb;
          color: white;
        }

        .btn.primary:hover {
          background: #1d4ed8;
        }

        .btn.secondary {
          background: #e5e7eb;
          color: #374151;
        }

        .btn.secondary:hover {
          background: #d1d5db;
        }

        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 768px) {
          .freshman-page {
            padding: 15px;
          }

          .form-grid,
          .documents-grid {
            grid-template-columns: 1fr;
          }

          .form-group.full-width {
            grid-column: auto;
          }

          .form-actions {
            flex-direction: column-reverse;
          }

          .btn {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| Document Upload Component
|--------------------------------------------------------------------------
*/

function DocumentUpload({
  label,
  fieldName,
  file,
  onChange,
}) {
  return (
    <div className="document-box">
      <label>
        {label} *
      </label>

      <input
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={(event) =>
          onChange(
            event,
            fieldName
          )
        }
      />

      {file && (
        <div className="selected-file">
          ✓ {file.name}
        </div>
      )}
    </div>
  );
}

export default FreshmanRegistration;