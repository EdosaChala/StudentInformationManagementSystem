import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import {
  login,
  getMyProfile,
} from "../services/api";

import {
  verifyFreshmanNationalId,
} from "../services/freshmanEligibilityApi";

import logo from "../assets/logo.jpg";
import { apiUrl } from "../services/apiConfig";
import {
  getClosedRegistrationMessage,
  getPenaltyRegistrationMessage,
} from "../utils/registrationWindowMessages";
import {
  isValidEthiopianMobile,
  normalizeEthiopianMobile,
  normalizeFAN,
} from "../utils/ethiopianValidation";
import {
  GMAIL_EMAIL_MESSAGE,
  isValidGmailEmail,
} from "../utils/emailValidation";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();

  const [isRegistering, setIsRegistering] = useState(false);

  /* =====================================================
     LOGIN STATE
  ===================================================== */

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState("request");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotCode, setForgotCode] = useState("");
  const [forgotPassword, setForgotPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const requestedPath =
    location.state?.from?.pathname || "/dashboard";

  /* =====================================================
     FRESHMAN REGISTRATION STATE
  ===================================================== */

  const [registerForm, setRegisterForm] = useState({
    /*
     * Official fields.
     *
     * These are filled automatically after National ID
     * verification and are NOT sent as trusted values
     * to the backend.
     */
    firstName: "",
    middleName: "",
    lastName: "",
    dateOfBirth: "",
    gender: "",
    academicYear: "",
    stream: "",
    previousSchool: "",
    region: "",
    city: "",
    woreda: "",

    /*
     * Applicant-controlled fields.
     */
    phone: "",
    email: "",
    nationalId: "",
    address: "",
    emergencyName: "",
    emergencyPhone: "",
    password: "",
    confirmPassword: "",
    terms: false,
  });

  const [documents, setDocuments] = useState({
    combinedDocument: null,
  });

  const [registerLoading, setRegisterLoading] =
    useState(false);

  const [registerError, setRegisterError] =
    useState("");

  const [registerSuccess, setRegisterSuccess] =
    useState("");

  const [freshmanRegistrationInfo, setFreshmanRegistrationInfo] =
    useState(null);

  const [freshmanRegistrationInfoLoading, setFreshmanRegistrationInfoLoading] =
    useState(false);

  /* =====================================================
     NATIONAL ID VERIFICATION STATE
  ===================================================== */

  const [eligibilityLoading, setEligibilityLoading] =
    useState(false);

  const [eligibilityVerified, setEligibilityVerified] =
    useState(false);

  const [eligibilityError, setEligibilityError] =
    useState("");

  const [officialStudent, setOfficialStudent] =
    useState(null);

  const [showRegisterPassword, setShowRegisterPassword] =
    useState(false);

  useEffect(() => {
    if (!isRegistering) {
      return;
    }

    let cancelled = false;

    async function loadFreshmanRegistrationInfo() {
      try {
        setFreshmanRegistrationInfoLoading(true);

        const response = await fetch(
          apiUrl("/api/freshman/registration-info")
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data?.message || "Unable to load registration timing."
          );
        }

        if (!cancelled) {
          setFreshmanRegistrationInfo(data);
        }
      } catch (error) {
        console.error("Freshman registration info error:", error);

        if (!cancelled) {
          setFreshmanRegistrationInfo(null);
        }
      } finally {
        if (!cancelled) {
          setFreshmanRegistrationInfoLoading(false);
        }
      }
    }

    loadFreshmanRegistrationInfo();

    return () => {
      cancelled = true;
    };
  }, [isRegistering]);

  const freshmanClosedMessages = getClosedRegistrationMessage(
    freshmanRegistrationInfo || {}
  );
  const freshmanPenaltyMessages = getPenaltyRegistrationMessage(
    freshmanRegistrationInfo || {}
  );

  /* =====================================================
     ICONS
  ===================================================== */

  const MailIcon = () => (
    <svg
      viewBox="0 0 24 24"
      className="svg-icon"
      aria-hidden="true"
    >
      <rect
        x="3"
        y="5"
        width="18"
        height="14"
        rx="2"
      />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );

  const LockIcon = () => (
    <svg
      viewBox="0 0 24 24"
      className="svg-icon"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="10"
        width="16"
        height="11"
        rx="2"
      />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );

  const EyeIcon = () => (
    <svg
      viewBox="0 0 24 24"
      className="svg-icon"
      aria-hidden="true"
    >
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </svg>
  );

  const EyeOffIcon = () => (
    <svg
      viewBox="0 0 24 24"
      className="svg-icon"
      aria-hidden="true"
    >
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A10.8 10.8 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.5" />
      <path d="M6.6 6.7C4 8.1 2.5 12 2.5 12s3.5 6 9.5 6a10.3 10.3 0 0 0 4-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );

  const ArrowIcon = () => (
    <svg
      viewBox="0 0 24 24"
      className="button-arrow"
      aria-hidden="true"
    >
      <path d="M5 12h13" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );

  const GraduationIcon = () => (
    <svg
      viewBox="0 0 24 24"
      className="graduation-icon"
      aria-hidden="true"
    >
      <path d="m3 10 9-5 9 5-9 5-9-5Z" />
      <path d="M7 12.2V16c2.8 2.3 7.2 2.3 10 0v-3.8" />
      <path d="M21 10v6" />
    </svg>
  );

  const ShieldIcon = () => (
    <svg
      viewBox="0 0 24 24"
      className="shield-icon"
      aria-hidden="true"
    >
      <path d="M12 3 20 6v5c0 4.9-3.1 8.4-8 10-4.9-1.6-8-5.1-8-10V6l8-3Z" />
      <path d="m8.5 12 2.2 2.2 4.8-4.8" />
    </svg>
  );

  /* =====================================================
     LOGIN
  ===================================================== */

  async function handleLogin(event) {
    event.preventDefault();

    if (loading) return;

    setError("");

    const normalizedEmail =
      email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError(
        "Email and password are required."
      );
      return;
    }

    if (!isValidGmailEmail(normalizedEmail)) {
      setError(GMAIL_EMAIL_MESSAGE);
      return;
    }

    try {
      setLoading(true);

      localStorage.removeItem("sims_token");
      localStorage.removeItem("sims_user");

      const response = await login(
        normalizedEmail,
        password
      );

      if (!response?.token) {
        throw new Error(
          "Login succeeded, but no authentication token was returned."
        );
      }

      localStorage.setItem(
        "sims_token",
        response.token
      );

      let authenticatedUser =
        response.user || null;

      try {
        const profile =
          await getMyProfile();

        if (profile?.user) {
          authenticatedUser = {
            ...authenticatedUser,
            ...profile.user,
          };
        }
      } catch (profileError) {
        /*
         * The credentials and token have already been accepted by
         * /auth/login. Profile enrichment is optional at this point;
         * a newly created account may not have every related profile
         * record yet. Keep the valid login response instead of showing
         * a false login failure and deleting the new session.
         */
        console.warn(
          "Profile enrichment after login failed; continuing with login response.",
          profileError
        );
      }

      if (
        !authenticatedUser?.id ||
        !authenticatedUser?.role
      ) {
        throw new Error(
          "Login succeeded, but valid user information was not returned."
        );
      }

      authenticatedUser = {
        ...authenticatedUser,

        role: String(
          authenticatedUser.role
        )
          .trim()
          .toUpperCase(),
      };

      localStorage.setItem(
        "sims_user",
        JSON.stringify(
          authenticatedUser
        )
      );

      localStorage.removeItem("sims_sidebar_collapsed");

      window.dispatchEvent(
        new Event("sims-auth-changed")
      );

      navigate(
        requestedPath || "/dashboard",
        {
          replace: true,
        }
      );
    } catch (err) {
      console.error(
        "Login error:",
        err
      );

      localStorage.removeItem(
        "sims_token"
      );

      localStorage.removeItem(
        "sims_user"
      );

      window.dispatchEvent(
        new Event("sims-auth-changed")
      );

      setError(
        err?.message ||
          "Login failed. Please check your email and password."
      );
    } finally {
      setLoading(false);
    }
  }

  function openForgotPassword() {
    setForgotEmail(email.trim().toLowerCase());
    setForgotStep("request");
    setForgotCode("");
    setForgotPassword("");
    setForgotConfirmPassword("");
    setForgotMessage("");
    setForgotError("");
    setForgotOpen(true);
  }

  function closeForgotPassword() {
    if (forgotLoading) return;
    setForgotOpen(false);
    setForgotMessage("");
    setForgotError("");
  }

  async function handleForgotPasswordRequest(event) {
    event.preventDefault();

    if (!forgotEmail.trim()) {
      setForgotError("Enter the email address used for your SIMS account.");
      return;
    }

    if (!isValidGmailEmail(forgotEmail)) {
      setForgotError(GMAIL_EMAIL_MESSAGE);
      return;
    }

    try {
      setForgotLoading(true);
      setForgotError("");
      setForgotMessage("");

      const response = await fetch(
        apiUrl("/api/auth/forgot-password"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: forgotEmail.trim().toLowerCase() }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.message || "Unable to send the confirmation code.");
      }

      setForgotStep("reset");
      setForgotMessage(
        data?.message || "If the account exists, a confirmation code has been sent to its email."
      );
    } catch (err) {
      setForgotError(err?.message || "Unable to send the confirmation code.");
    } finally {
      setForgotLoading(false);
    }
  }

  async function handlePasswordReset(event) {
    event.preventDefault();

    if (!/^\d{6}$/.test(forgotCode.trim())) {
      setForgotError("Enter the six-digit confirmation code from your email.");
      return;
    }

    if (forgotPassword.length < 8) {
      setForgotError("New password must contain at least 8 characters.");
      return;
    }

    if (forgotPassword !== forgotConfirmPassword) {
      setForgotError("New password and confirmation password do not match.");
      return;
    }

    try {
      setForgotLoading(true);
      setForgotError("");

      const response = await fetch(
        apiUrl("/api/auth/reset-password"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: forgotEmail.trim().toLowerCase(),
            code: forgotCode.trim(),
            newPassword: forgotPassword,
            confirmPassword: forgotConfirmPassword,
          }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.message || "Unable to reset the password.");
      }

      setPassword("");
      setForgotOpen(false);
      setForgotMessage("");
      setForgotError("");
      setError("");
      window.alert(data?.message || "Password reset successfully. You can now sign in.");
    } catch (err) {
      setForgotError(err?.message || "Unable to reset the password.");
    } finally {
      setForgotLoading(false);
    }
  }

  /* =====================================================
     REGISTRATION FIELD CHANGE
  ===================================================== */

  function handleRegisterChange(
    event
  ) {
    const {
      name,
      value,
      checked,
      type,
    } = event.target;

    setRegisterForm(
      (current) => ({
        ...current,

        [name]:
          type === "checkbox"
            ? checked
            : value,
      })
    );

    /*
     * Changing National ID invalidates
     * the previous verification result.
     */
    if (
      name === "nationalId"
    ) {
      setEligibilityVerified(
        false
      );

      setOfficialStudent(null);

      setEligibilityError("");
    }

    setRegisterError("");
    setRegisterSuccess("");
  }

  /* =====================================================
     DOCUMENT CHANGE
  ===================================================== */

  function handleDocumentChange(
    event
  ) {
    const {
      name,
      files,
    } = event.target;
    const file = files?.[0] || null;
    if (file && file.size > 20 * 1024 * 1024) {
      setRegisterError("The combined document must be 20 MB or smaller.");
      event.target.value = "";
      return;
    }

    setDocuments(
      (current) => ({
        ...current,
        [name]:
          file,
      })
    );

    setRegisterError("");
    setRegisterSuccess("");
  }

  /* =====================================================
     VERIFY NATIONAL ID
  ===================================================== */

  async function handleVerifyNationalId() {
    if (
      eligibilityLoading ||
      registerLoading
    ) {
      return;
    }

    const nationalId =
      normalizeFAN(registerForm.nationalId);

    setEligibilityError("");
    setRegisterError("");
    setRegisterSuccess("");

    if (!nationalId) {
      setEligibilityVerified(false);
      setOfficialStudent(null);

      setEligibilityError(
        registerForm.nationalId.trim()
          ? "FAN must contain exactly 12 digits."
          : "Enter your 12-digit FAN."
      );

      return;
    }

    try {
      setEligibilityLoading(true);

      const response =
        await verifyFreshmanNationalId(
          nationalId
        );

      if (
        !response?.eligible ||
        !response?.student
      ) {
        throw new Error(
          response?.message ||
            "This National ID is not eligible for freshman registration."
        );
      }

      const student =
        response.student;

      /*
       * Store official university record.
       */
      setOfficialStudent(
        student
      );

      /*
       * Populate form state.
       *
       * These values are displayed read-only.
       */
      setRegisterForm(
        (current) => ({
          ...current,

          nationalId:
            student.nationalId ||
            nationalId,

          firstName:
            student.firstName ||
            "",

          middleName:
            student.middleName ||
            "",

          lastName:
            student.lastName ||
            "",

          dateOfBirth:
            student.dateOfBirth ||
            "",

          gender:
            student.gender ||
            "",

          academicYear:
            student.academicYear ||
            "",

          stream:
            student.stream ||
            "",

          previousSchool:
            student.previousSchool ||
            "",

          region:
            student.region ||
            "",

          city:
            student.city ||
            "",

          woreda:
            student.woreda ||
            "",
        })
      );

      setEligibilityVerified(
        true
      );

      setEligibilityError("");

      setRegisterSuccess(
        "National ID verified successfully. Your official university information has been loaded."
      );
    } catch (err) {
      console.error(
        "National ID verification error:",
        err
      );

      setEligibilityVerified(
        false
      );

      setOfficialStudent(null);

      setEligibilityError(
        err?.message ||
          "Unable to verify the National ID."
      );
    } finally {
      setEligibilityLoading(false);
    }
  }

  /* =====================================================
     VALIDATE REGISTRATION
  ===================================================== */

  function validateRegistration() {
    /*
     * National ID must be verified against
     * the official eligibility database.
     */
    if (!normalizeFAN(registerForm.nationalId)) {
      return registerForm.nationalId.trim()
        ? "FAN must contain exactly 12 digits."
        : "FAN is required.";
    }

    if (
      !eligibilityVerified ||
      !officialStudent
    ) {
      return "Please verify your National ID before submitting the registration.";
    }

    /*
     * Applicant contact information
     */
    if (
      !registerForm.phone.trim()
    ) {
      return "Phone number is required.";
    }
    if (!isValidEthiopianMobile(registerForm.phone)) {
      return "Enter a valid Ethiopian mobile number: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.";
    }

    if (
      !registerForm.email.trim()
    ) {
      return "Email address is required.";
    }

    if (!isValidGmailEmail(registerForm.email)) {
      return GMAIL_EMAIL_MESSAGE;
    }

    /*
     * Current address
     */
    if (
      !registerForm.address.trim()
    ) {
      return "Current address is required.";
    }

    /*
     * Emergency contact
     */
    if (
      !registerForm.emergencyName.trim()
    ) {
      return "Emergency contact name is required.";
    }

    if (
      !registerForm.emergencyPhone.trim()
    ) {
      return "Emergency contact phone is required.";
    }
    if (!isValidEthiopianMobile(registerForm.emergencyPhone)) {
      return "Enter a valid Ethiopian mobile number for the emergency contact: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567.";
    }

    /*
     * Documents
     */
    if (!documents.combinedDocument) {
      return "One combined academic records document is required.";
    }

    /*
     * Password
     */
    if (!registerForm.password) {
      return "Password is required.";
    }

    if (
      registerForm.password.length < 8
    ) {
      return "Password must contain at least 8 characters.";
    }

    if (
      registerForm.password !==
      registerForm.confirmPassword
    ) {
      return "Passwords do not match.";
    }

    /*
     * Terms
     */
    if (!registerForm.terms) {
      return "You must accept the registration terms.";
    }

    return "";
  }

  /* =====================================================
     REGISTRATION SUBMIT
  ===================================================== */

  async function handleRegistration(
    event
  ) {
    event.preventDefault();

    if (registerLoading) return;

    setRegisterError("");
    setRegisterSuccess("");

    const validationError =
      validateRegistration();

    if (validationError) {
      setRegisterError(
        validationError
      );
      return;
    }

    try {
      setRegisterLoading(true);

      const formData =
        new FormData();

      /*
       * IMPORTANT:
       *
       * Send only applicant-controlled fields.
       *
       * The backend uses National ID to retrieve
       * official information from FreshmanEligibility.
       */
      const applicantFields = {
        nationalId:
          normalizeFAN(registerForm.nationalId),

        phone:
          normalizeEthiopianMobile(registerForm.phone),

        email:
          registerForm.email,

        address:
          registerForm.address,

        emergencyName:
          registerForm.emergencyName,

        emergencyPhone:
          normalizeEthiopianMobile(registerForm.emergencyPhone),

        password:
          registerForm.password,

        confirmPassword:
          registerForm.confirmPassword,

        terms:
          registerForm.terms,
      };

      Object.entries(
        applicantFields
      ).forEach(
        ([key, value]) => {
          formData.append(
            key,
            value
          );
        }
      );

      /*
       * Add uploaded documents.
       */
      Object.entries(
        documents
      ).forEach(
        ([key, file]) => {
          if (file) {
            formData.append(
              key,
              file
            );
          }
        }
      );

      /*
       * Send freshman registration.
       */
      const response =
        await fetch(
          apiUrl("/api/freshman/register"),
          {
            method: "POST",
            body: formData,
          }
        );

      let data = {};

      try {
        data =
          await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data?.message ||
            "Freshman registration failed."
        );
      }

      /*
       * Find newly created application.
       */
      const registeredApplication =
        data?.application ||
        data?.freshman ||
        data?.data ||
        null;

      const registeredApplicationId =
        registeredApplication?.id ||
        data?.id ||
        null;

      /*
       * Check currently authenticated user.
       *
       * Public freshmen must NOT become registrars.
       */
      let currentUser = null;

      try {
        currentUser =
          JSON.parse(
            localStorage.getItem(
              "sims_user"
            ) || "null"
          );
      } catch {
        currentUser = null;
      }

      const currentRole =
        String(
          currentUser?.role || ""
        )
          .trim()
          .toUpperCase();

      const isRegistrar =
        currentRole === "REGISTRAR" ||
        currentRole === "ADMIN";

      /*
       * Reset registration form.
       */
      setRegisterForm({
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
      });

      setDocuments({
        combinedDocument: null,
      });

      setEligibilityVerified(
        false
      );

      setOfficialStudent(
        null
      );

      setEligibilityError("");

      /*
       * Registrar/Admin registration.
       */
      if (isRegistrar) {
        navigate(
          "/dashboard",
          {
            replace: true,

            state: {
              freshmanRegistrationSuccess:
                data?.message ||
                "Freshman registration submitted successfully.",

              refreshFreshmanRegistrations:
                true,

              registeredFreshmanId:
                registeredApplicationId,
            },
          }
        );

        return;
      }

      /*
       * Normal public freshman registration.
       */
      setRegisterSuccess(
        data?.message ||
          "Your freshman registration has been submitted successfully. Please wait for university approval."
      );
    } catch (err) {
      console.error(
        "Registration error:",
        err
      );

      setRegisterError(
        err?.message ||
          "Registration failed. Please try again."
      );
    } finally {
      setRegisterLoading(
        false
      );
    }
  }

  /* =====================================================
     RESET REGISTRATION
  ===================================================== */

  function closeRegistration() {
    if (registerLoading) {
      return;
    }

    setIsRegistering(false);
    setRegisterError("");
    setRegisterSuccess("");

    setEligibilityError("");
    setEligibilityVerified(false);
    setOfficialStudent(null);
  }

  /* =====================================================
     REGISTRATION PAGE
  ===================================================== */

  if (isRegistering) {
    return (
      <>
        <style>
          {styles}
        </style>

        <div className="registration-page">

          <header className="registration-header">

            <div className="registration-brand">

              <div className="registration-brand-icon">
                <GraduationIcon />
              </div>

              <div>
                <strong>
                  SIMS
                </strong>

                <span>
                  Mekdela Amba University
                </span>
              </div>

            </div>

            <button
              type="button"
              className="back-login-button"
              onClick={closeRegistration}
              disabled={registerLoading}
            >
              ← Back to Login
            </button>

          </header>

          <main className="registration-main">

            <div className="registration-title">

              <span>
                NEW STUDENT ADMISSION
              </span>

              <h1>
                Freshman Registration
              </h1>

              <p>
                Verify your National ID first.
                The university will automatically
                retrieve your official admission
                information.
              </p>

            </div>

            {freshmanRegistrationInfoLoading && (
              <div className="registration-alert">
                <span>Loading registration deadline and penalty information...</span>
              </div>
            )}

            {freshmanRegistrationInfo?.penaltyRegistrationClosed && (
              <div
                className="registration-alert error"
                style={{ background: "#fee2e2", borderColor: "#fca5a5", color: "#991b1b" }}
              >
                <strong>Registration closed</strong>
                <span>
                  {freshmanClosedMessages.regularEnd} {freshmanClosedMessages.penaltyPeriod} {freshmanClosedMessages.closed}
                </span>
              </div>
            )}
            {freshmanRegistrationInfo?.isLateRegistration && !freshmanRegistrationInfo?.penaltyRegistrationClosed && (
              <div
                className="registration-alert error"
                style={{
                  background: "#fff7ed",
                  borderColor: "#fdba74",
                  color: "#9a3412",
                }}
              >
                <strong>{freshmanPenaltyMessages.title}</strong>
                <span>
                  {freshmanPenaltyMessages.regularEnd}{" "}
                  {freshmanPenaltyMessages.penaltyPeriod}{" "}
                  {freshmanPenaltyMessages.lateDays}{" "}
                  {freshmanPenaltyMessages.fee} Please pay this fee at the Registrar's office after submitting your application.
                </span>
              </div>
            )}

            {registerError && (
              <div className="registration-alert error">

                <strong>
                  Registration Error
                </strong>

                <span>
                  {registerError}
                </span>

              </div>
            )}

            {registerSuccess && (
              <div className="registration-alert success">

                <strong>
                  {eligibilityVerified
                    ? "National ID Verified"
                    : "Registration Submitted"}
                </strong>

                <span>
                  {registerSuccess}
                </span>

              </div>
            )}

            <form
              className="registration-form"
              onSubmit={
                handleRegistration
              }
            >
              <fieldset
                disabled={Boolean(freshmanRegistrationInfo?.penaltyRegistrationClosed)}
                style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
              >

              {/* =================================================
                  SECTION 01
                  NATIONAL ID + OFFICIAL RECORD
              ================================================= */}

              <section className="registration-section">

                <SectionTitle
                  number="01"
                  title="Official Student Verification"
                  description="Enter your FAN (National ID). The university will retrieve your official student information from the approved freshman eligibility list."
                />

                <div className="national-id-verification">

                  <div className="national-id-input-area">

                    <FormInput
                      label="FAN / National ID"
                      name="nationalId"
                      value={
                        registerForm.nationalId
                      }
                      onChange={
                        handleRegisterChange
                      }
                      placeholder="12-digit FAN"
                      inputMode="numeric"
                      maxLength={12}
                      helperText="Enter the 12-digit FAN exactly as it appears on your official record."
                      required
                    />

                    <button
                      type="button"
                      className="verify-national-id-button"
                      onClick={
                        handleVerifyNationalId
                      }
                      disabled={
                        eligibilityLoading ||
                        registerLoading ||
                        !registerForm.nationalId.trim()
                      }
                    >

                      {eligibilityLoading ? (
                        <>
                          <span className="verification-spinner" />
                          Verifying...
                        </>
                      ) : eligibilityVerified ? (
                        <>
                          ✓ Verified
                        </>
                      ) : (
                        <>
                          Verify National ID
                        </>
                      )}

                    </button>

                  </div>

                  {!eligibilityVerified && (
                    <div className="verification-help">

                      <span className="verification-help-icon">
                        i
                      </span>

                      <p>
                        Registration cannot be
                        submitted until your National
                        ID is successfully verified
                        against the official university
                        eligibility list.
                      </p>

                    </div>
                  )}

                  {eligibilityError && (
                    <div className="eligibility-message error">

                      <span className="eligibility-message-icon">
                        !
                      </span>

                      <div>

                        <strong>
                          National ID verification failed
                        </strong>

                        <p>
                          {eligibilityError}
                        </p>

                      </div>

                    </div>
                  )}

                  {eligibilityVerified &&
                    officialStudent && (
                      <div className="official-record">

                        <div className="official-record-header">

                          <div>

                            <span className="official-record-badge">
                              VERIFIED
                            </span>

                            <h3>
                              Official University Record
                            </h3>

                            <p>
                              This information was
                              retrieved directly from
                              the university's official
                              freshman eligibility list.
                            </p>

                          </div>

                          <div className="official-check">
                            ✓
                          </div>

                        </div>

                        <div className="official-information-grid">

                          <OfficialField
                            label="National ID"
                            value={
                              officialStudent.nationalId
                            }
                          />

                          <OfficialField
                            label="First Name"
                            value={
                              officialStudent.firstName
                            }
                          />

                          <OfficialField
                            label="Middle Name"
                            value={
                              officialStudent.middleName
                            }
                          />

                          <OfficialField
                            label="Last Name"
                            value={
                              officialStudent.lastName
                            }
                          />

                          <OfficialField
                            label="Date of Birth"
                            value={
                              officialStudent.dateOfBirth
                            }
                          />

                          <OfficialField
                            label="Gender"
                            value={
                              officialStudent.gender
                            }
                          />

                          <OfficialField
                            label="Academic Year"
                            value={
                              officialStudent.academicYear
                            }
                          />

                          <OfficialField
                            label="Stream"
                            value={
                              officialStudent.stream
                            }
                          />

                          <OfficialField
                            label="Previous School"
                            value={
                              officialStudent.previousSchool
                            }
                          />

                          <OfficialField
                            label="Region"
                            value={
                              officialStudent.region
                            }
                          />

                          <OfficialField
                            label="City / Town"
                            value={
                              officialStudent.city
                            }
                          />

                          <OfficialField
                            label="Woreda"
                            value={
                              officialStudent.woreda
                            }
                          />

                        </div>

                        <div className="official-record-notice">

                          <span>
                            🔒
                          </span>

                          <span>
                            These official fields
                            cannot be changed by
                            the applicant.
                          </span>

                        </div>

                      </div>
                    )}

                </div>

              </section>

              {/* =================================================
                  SECTION 02
                  CONTACT
              ================================================= */}

              <section className="registration-section">

                <SectionTitle
                  number="02"
                  title="Contact & Current Address"
                  description="Provide the contact information the university can use to communicate with you."
                />

                <div className="registration-grid">

                  <FormInput
                    label="Phone Number"
                    name="phone"
                    type="tel"
                    value={
                      registerForm.phone
                    }
                    onChange={
                      handleRegisterChange
                    }
                    placeholder="0911 234 567 or +251 911 234 567"
                    helperText="Accepted: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567."
                    required
                  />

                  <FormInput
                    label="Email Address"
                    name="email"
                    type="email"
                    pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                    value={
                      registerForm.email
                    }
                    onChange={
                      handleRegisterChange
                    }
                    placeholder="student@gmail.com"
                    pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                    required
                  />

                  <div className="form-field full">

                    <label htmlFor="address">
                      Current Address
                      <b>*</b>
                    </label>

                    <textarea
                      id="address"
                      name="address"
                      value={
                        registerForm.address
                      }
                      onChange={
                        handleRegisterChange
                      }
                      placeholder="Enter your current address"
                      rows="3"
                      required
                    />

                  </div>

                </div>

              </section>

              {/* =================================================
                  SECTION 03
                  DOCUMENTS
              ================================================= */}

              <section className="registration-section">

                <SectionTitle
                  number="03"
                  title="Academic Documents"
                  description="Combine your Grade 8–12 records and national examination result into one scanned file, then upload it once. A combined PDF is recommended (PDF, JPG or PNG; maximum 20 MB)."
                />

                <div className="document-grid">
                  <DocumentUpload
                    name="combinedDocument"
                    label="All Academic Documents (Combined)"
                    file={documents.combinedDocument}
                    onChange={handleDocumentChange}
                    required
                  />
                </div>

              </section>

              {/* =================================================
                  SECTION 04
                  EMERGENCY CONTACT
              ================================================= */}

              <section className="registration-section">

                <SectionTitle
                  number="04"
                  title="Emergency Contact"
                  description="Provide a parent, guardian or other emergency contact."
                />

                <div className="registration-grid">

                  <FormInput
                    label="Emergency Contact Name"
                    name="emergencyName"
                    value={
                      registerForm.emergencyName
                    }
                    onChange={
                      handleRegisterChange
                    }
                    placeholder="Parent / Guardian"
                    required
                  />

                  <FormInput
                    label="Emergency Contact Phone"
                    name="emergencyPhone"
                    type="tel"
                    value={
                      registerForm.emergencyPhone
                    }
                    onChange={
                      handleRegisterChange
                    }
                    placeholder="0911 234 567 or +251 911 234 567"
                    helperText="Accepted: 0911 234 567, 0711 234 567, +251 911 234 567, or +251 711 234 567."
                    required
                  />

                </div>

              </section>

              {/* =================================================
                  SECTION 05
                  ACCOUNT SECURITY
              ================================================= */}

              <section className="registration-section">

                <SectionTitle
                  number="05"
                  title="Account Security"
                  description="Create the password you will use to access SIMS after your freshman application is approved."
                />

                <div className="registration-grid">

                  <div className="form-field">

                    <label>
                      Password
                      <b>*</b>
                    </label>

                    <div className="register-password">

                      <input
                        type={
                          showRegisterPassword
                            ? "text"
                            : "password"
                        }
                        name="password"
                        value={
                          registerForm.password
                        }
                        onChange={
                          handleRegisterChange
                        }
                        placeholder="Minimum 8 characters"
                        required
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setShowRegisterPassword(
                            (current) =>
                              !current
                          )
                        }
                      >
                        {showRegisterPassword
                          ? "Hide"
                          : "Show"}
                      </button>

                    </div>

                  </div>

                  <FormInput
                    label="Confirm Password"
                    name="confirmPassword"
                    type={
                      showRegisterPassword
                        ? "text"
                        : "password"
                    }
                    value={
                      registerForm.confirmPassword
                    }
                    onChange={
                      handleRegisterChange
                    }
                    placeholder="Re-enter password"
                    required
                  />

                </div>

              </section>

              {/* =================================================
                  TERMS
              ================================================= */}

              <div className="terms-box">

                <label>

                  <input
                    type="checkbox"
                    name="terms"
                    checked={
                      registerForm.terms
                    }
                    onChange={
                      handleRegisterChange
                    }
                  />

                  <span>
                    I confirm that the National ID
                    belongs to me and that the official
                    information displayed by the
                    university is my information. I
                    understand that providing false
                    information may result in rejection
                    or cancellation of my admission.
                  </span>

                </label>

              </div>

              {/* =================================================
                  ACTIONS
              ================================================= */}

              </fieldset>
              <div className="registration-actions">

                <button
                  type="button"
                  className="cancel-button"
                  onClick={
                    closeRegistration
                  }
                  disabled={
                    registerLoading
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="submit-registration"
                  disabled={
                    registerLoading ||
                    !eligibilityVerified ||
                    freshmanRegistrationInfo?.penaltyRegistrationClosed
                  }
                >

                  {registerLoading ? (
                    <>
                      <span className="registration-spinner" />
                      Submitting Application...
                    </>
                  ) : (
                    <>
                      Submit Freshman Registration
                      <span>→</span>
                    </>
                  )}

                </button>

              </div>

            </form>

          </main>

          <footer className="registration-footer">
            © {new Date().getFullYear()}
            {" "}
            Mekdela Amba University · SIMS
          </footer>

        </div>
      </>
    );
  }

  /* =====================================================
     LOGIN PAGE
  ===================================================== */

  return (
    <>
      <style>
        {styles}
      </style>

      <div className="login-page">
        <div className="login-noise" />

        <div className="background-orb orb-top" />
        <div className="background-orb orb-bottom" />
        <div className="background-orb orb-center" />

        <div className="background-grid" />

        <div className="login-container">
          {/* LOGIN PANEL */}

          <section className="login-card">

            <div className="login-header">

              <div className="login-logo-wrapper">

                <img
                  src={logo}
                  alt="Mekdela Amba University logo"
                  className="login-logo"
                />

              </div>

              <span className="welcome-label">
                <span className="welcome-label-accessible">
                  WELCOME BACK
                </span>
                <span className="welcome-label-visual" aria-hidden="true">
                  <span className="welcome-word">
                    <span className="welcome-initial welcome-initial-w">W</span>
                    <span>ELCOME</span>
                  </span>
                  <span className="welcome-word">
                    <span className="welcome-initial welcome-initial-b">B</span>
                    <span>ACK</span>
                  </span>
                </span>
              </span>

              <h2 aria-label="Sign in to SIMS">
                {Array.from("Sign in to SIMS").map((letter, index) => (
                  <span
                    aria-hidden="true"
                    className={`login-title-letter tone-${(index % 5) + 1}`}
                    key={`${letter}-${index}`}
                  >
                    {letter === " " ? "\u00a0" : letter}
                  </span>
                ))}
              </h2>

              <p>
                Enter your credentials to access
                your academic workspace.
              </p>

            </div>

            {error && (
              <div
                className="error-message"
                role="alert"
              >

                <div className="error-icon">
                  !
                </div>

                <div className="error-text">

                  <strong>
                    Authentication failed
                  </strong>

                  <p>
                    {error}
                  </p>

                </div>

                <button
                  type="button"
                  className="error-close"
                  onClick={() =>
                    setError("")
                  }
                >
                  ×
                </button>

              </div>
            )}

            <form
              onSubmit={handleLogin}
              noValidate
            >

              <div className="form-group">

                <label htmlFor="email">
                  Email address
                </label>

                <div className="input-wrapper">

                  <span className="input-icon">
                    <MailIcon />
                  </span>

                  <input
                    id="email"
                    type="email"
                    pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(
                        event.target.value
                      );

                      if (error) {
                        setError("");
                      }
                    }}
                    placeholder="name@gmail.com"
                    autoComplete="username"
                    autoFocus
                    disabled={loading}
                  />

                </div>

              </div>

              <div className="form-group">

                <label htmlFor="password">
                  Password
                </label>

                <div className="input-wrapper">

                  <span className="input-icon">
                    <LockIcon />
                  </span>

                  <input
                    id="password"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    value={password}
                    onChange={(event) => {
                      setPassword(
                        event.target.value
                      );

                      if (error) {
                        setError("");
                      }
                    }}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    disabled={loading}
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowPassword(
                        (current) =>
                          !current
                      )
                    }
                    disabled={loading}
                  >
                    {showPassword ? (
                      <EyeOffIcon />
                    ) : (
                      <EyeIcon />
                    )}
                  </button>

                </div>

              </div>

              <div style={{ textAlign: "right", margin: "-4px 0 18px" }}>
                <button
                  type="button"
                  onClick={openForgotPassword}
                  disabled={loading}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "#1d4ed8",
                    cursor: loading ? "not-allowed" : "pointer",
                    fontWeight: 600,
                    padding: "4px 0",
                  }}
                >
                  Forgot Password?
                </button>
              </div>

              {/* LOGIN BUTTON */}

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >

                {loading ? (
                  <>
                    <span className="spinner" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in to SIMS
                    <ArrowIcon />
                  </>
                )}

              </button>

              {/* FRESHMAN REGISTRATION BUTTON */}

              <button
                type="button"
                className="freshman-button"
                onClick={() => {
                  setIsRegistering(true);
                  setError("");
                }}
                disabled={loading}
              >

                <span className="plus-icon">
                  +
                </span>

                Register as Freshman

              </button>

            </form>

            {forgotOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="forgot-password-title"
                style={{
                  marginTop: "18px",
                  padding: "20px",
                  border: "1px solid #bfdbfe",
                  borderRadius: "12px",
                  background: "#eff6ff",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                  <div>
                    <h3 id="forgot-password-title" style={{ margin: "0 0 6px", color: "#1e3a8a" }}>
                      Reset your password
                    </h3>
                    <p style={{ margin: 0, color: "#1e40af", fontSize: "13px" }}>
                      A confirmation code will be sent to the email registered for any SIMS role.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeForgotPassword}
                    disabled={forgotLoading}
                    aria-label="Close password reset"
                    style={{ border: "none", background: "transparent", fontSize: "20px", cursor: "pointer", color: "#1e3a8a" }}
                  >
                    ×
                  </button>
                </div>

                {forgotMessage && (
                  <div style={{ marginTop: "14px", padding: "10px", borderRadius: "7px", background: "#dcfce7", color: "#166534", fontSize: "13px" }}>
                    {forgotMessage}
                  </div>
                )}

                {forgotError && (
                  <div style={{ marginTop: "14px", padding: "10px", borderRadius: "7px", background: "#fee2e2", color: "#991b1b", fontSize: "13px" }}>
                    {forgotError}
                  </div>
                )}

                {forgotStep === "request" ? (
                  <form onSubmit={handleForgotPasswordRequest} style={{ marginTop: "14px" }}>
                    <label htmlFor="forgot-email" style={{ display: "block", marginBottom: "6px", fontWeight: 600, color: "#1e3a8a" }}>
                      Account email
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      pattern="[A-Za-z0-9._%+-]+@gmail\.com"
                      value={forgotEmail}
                      onChange={(event) => setForgotEmail(event.target.value)}
                      placeholder="name@gmail.com"
                      autoComplete="email"
                      disabled={forgotLoading}
                      style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #93c5fd", borderRadius: "7px" }}
                    />
                    <button type="submit" disabled={forgotLoading} style={{ width: "100%", marginTop: "12px", padding: "11px 14px", border: "none", borderRadius: "7px", background: "#1d4ed8", color: "#ffffff", fontWeight: 700, cursor: forgotLoading ? "not-allowed" : "pointer", opacity: forgotLoading ? 0.7 : 1 }}>
                      {forgotLoading ? "Sending code..." : "Send Confirmation Code"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handlePasswordReset} style={{ marginTop: "14px" }}>
                    <label htmlFor="forgot-code" style={{ display: "block", marginBottom: "6px", fontWeight: 600, color: "#1e3a8a" }}>
                      Six-digit confirmation code
                    </label>
                    <input
                      id="forgot-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={forgotCode}
                      onChange={(event) => setForgotCode(event.target.value.replace(/\D/g, ""))}
                      placeholder="000000"
                      autoComplete="one-time-code"
                      disabled={forgotLoading}
                      style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #93c5fd", borderRadius: "7px", letterSpacing: "4px" }}
                    />
                    <label htmlFor="forgot-new-password" style={{ display: "block", margin: "12px 0 6px", fontWeight: 600, color: "#1e3a8a" }}>
                      New password
                    </label>
                    <input
                      id="forgot-new-password"
                      type="password"
                      value={forgotPassword}
                      onChange={(event) => setForgotPassword(event.target.value)}
                      autoComplete="new-password"
                      disabled={forgotLoading}
                      style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #93c5fd", borderRadius: "7px" }}
                    />
                    <label htmlFor="forgot-confirm-password" style={{ display: "block", margin: "12px 0 6px", fontWeight: 600, color: "#1e3a8a" }}>
                      Confirm new password
                    </label>
                    <input
                      id="forgot-confirm-password"
                      type="password"
                      value={forgotConfirmPassword}
                      onChange={(event) => setForgotConfirmPassword(event.target.value)}
                      autoComplete="new-password"
                      disabled={forgotLoading}
                      style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", border: "1px solid #93c5fd", borderRadius: "7px" }}
                    />
                    <button type="submit" disabled={forgotLoading} style={{ width: "100%", marginTop: "12px", padding: "11px 14px", border: "none", borderRadius: "7px", background: "#1d4ed8", color: "#ffffff", fontWeight: 700, cursor: forgotLoading ? "not-allowed" : "pointer", opacity: forgotLoading ? 0.7 : 1 }}>
                      {forgotLoading ? "Resetting password..." : "Reset Password"}
                    </button>
                    <button type="button" disabled={forgotLoading} onClick={() => { setForgotStep("request"); setForgotMessage(""); setForgotError(""); }} style={{ width: "100%", marginTop: "8px", padding: "8px", border: "none", background: "transparent", color: "#1d4ed8", cursor: "pointer" }}>
                      Send a new code
                    </button>
                  </form>
                )}
              </div>
            )}

            <div className="security-card">

              <div className="security-icon">
                <ShieldIcon />
              </div>

              <div className="security-text">

                <strong>
                  Secure authentication
                </strong>

                <span>
                  Your credentials are protected.
                </span>

              </div>

              <span className="secure-badge">
                SECURE
              </span>

            </div>

            <div className="login-footer">

              <span>
                © {new Date().getFullYear()} SIMS
              </span>

              <i />

              <span>
                Mekdela Amba University
              </span>

            </div>

          </section>

        </div>

        <div className="page-security-indicator">
          🔒 Secure University Information System
        </div>

      </div>
    </>
  );
}

/* =========================================================
   SMALL COMPONENTS
========================================================= */

function SectionTitle({
  number,
  title,
  description,
}) {
  return (
    <div className="section-heading">

      <span>
        {number}
      </span>

      <div>

        <h2>
          {title}
        </h2>

        <p>
          {description}
        </p>

      </div>

    </div>
  );
}

function OfficialField({
  label,
  value,
}) {
  return (
    <div className="official-field">

      <span className="official-field-label">
        {label}
      </span>

      <div className="official-field-value">

        <span>
          {value || "—"}
        </span>

        <span className="official-lock">
          🔒
        </span>

      </div>

    </div>
  );
}

function FormInput({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = "",
  required = false,
  inputMode,
  maxLength,
  pattern,
  helperText,
}) {
  return (
    <div className="form-field">

      <label htmlFor={name}>

        {label}

        {required && (
          <b>*</b>
        )}

      </label>

      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        inputMode={inputMode}
        maxLength={maxLength}
        pattern={pattern}
      />

      {helperText && <small className="field-help">{helperText}</small>}

    </div>
  );
}

function DocumentUpload({
  name,
  label,
  file,
  onChange,
  required,
}) {
  return (
    <div className="document-upload">

      <div className="document-icon">
        📄
      </div>

      <div className="document-info">

        <label htmlFor={name}>

          {label}

          {required && (
            <b>*</b>
          )}

        </label>

        <span>
          {file
            ? file.name
            : "PDF, JPG or PNG · Max 20 MB"}
        </span>

      </div>

      <label
        htmlFor={name}
        className="upload-button"
      >
        {file
          ? "Change"
          : "Upload"}
      </label>

      <input
        id={name}
        name={name}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={onChange}
        hidden
      />

    </div>
  );
}

/* =========================================================
   CSS
========================================================= */

const styles = `

* {
  box-sizing: border-box;
}

button,
input,
select,
textarea {
  font-family: inherit;
}

.login-page {
  min-height: 100vh;
  width: 100%;
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 35px;
  overflow: hidden;
  color: #0f172a;

  background:
    radial-gradient(
      circle at 5% 5%,
      rgba(37,99,235,.10),
      transparent 25%
    ),
    radial-gradient(
      circle at 95% 95%,
      rgba(79,70,229,.08),
      transparent 27%
    ),
    linear-gradient(
      135deg,
      #f8fbff,
      #eef3f9,
      #f6f7ff
    );

  font-family:
    Inter,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    sans-serif;
}

.background-grid {
  position: absolute;
  inset: 0;
  opacity: .5;
  pointer-events: none;

  background-image:
    linear-gradient(
      rgba(100,116,139,.045) 1px,
      transparent 1px
    ),
    linear-gradient(
      90deg,
      rgba(100,116,139,.045) 1px,
      transparent 1px
    );

  background-size: 42px 42px;
}

.background-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.orb-top {
  width: 520px;
  height: 520px;
  top: -300px;
  left: -220px;

  background:
    radial-gradient(
      circle,
      rgba(79,70,229,.16),
      transparent 70%
    );
}

.orb-bottom {
  width: 620px;
  height: 620px;
  right: -330px;
  bottom: -350px;

  background:
    radial-gradient(
      circle,
      rgba(14,165,233,.13),
      transparent 70%
    );
}

.orb-center {
  width: 300px;
  height: 300px;
  right: 27%;
  top: 5%;

  background:
    radial-gradient(
      circle,
      rgba(37,99,235,.055),
      transparent 70%
    );
}

.login-container {
  width: min(1160px, 100%);
  min-height: 690px;

  display: grid;

  grid-template-columns:
    minmax(400px,.94fr)
    minmax(460px,1.06fr);

  overflow: hidden;

  position: relative;
  z-index: 5;

  border-radius: 26px;
  border: 1px solid rgba(255,255,255,.92);

  background: rgba(255,255,255,.94);

  box-shadow:
    0 40px 100px rgba(15,23,42,.14),
    0 10px 30px rgba(15,23,42,.05);
}

.brand-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  color: white;

  background:
    radial-gradient(
      circle at 85% 15%,
      rgba(96,165,250,.22),
      transparent 25%
    ),
    linear-gradient(
      150deg,
      #06101e,
      #0d1b35 45%,
      #1d4ed8
    );
}

.brand-pattern {
  position: absolute;
  inset: 0;
  opacity: .3;

  background-image:
    linear-gradient(
      rgba(255,255,255,.055) 1px,
      transparent 1px
    ),
    linear-gradient(
      90deg,
      rgba(255,255,255,.055) 1px,
      transparent 1px
    );

  background-size: 34px 34px;
}

.brand-content {
  position: relative;
  z-index: 2;
  padding: 58px 52px 38px;
}

.brand-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 50px;
}

.brand-logo {
  width: 62px;
  height: 62px;
  display: grid;
  place-items: center;
  border-radius: 17px;
  background: rgba(255,255,255,.10);
}

.brand-mini-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 11px;
  border-radius: 999px;
  background: rgba(255,255,255,.06);

  font-size: 7px;
  font-weight: 850;
  letter-spacing: 1px;
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4ade80;
}

.brand-eyebrow {
  color: #93c5fd;
  font-size: 8px;
  font-weight: 900;
  letter-spacing: 2px;
}

.brand-panel h1 {
  max-width: 470px;
  margin: 14px 0 0;

  font-size: 48px;
  line-height: 1.02;
  letter-spacing: -2.5px;
  font-weight: 900;
}

.brand-panel h1 span {
  display: block;
  margin-top: 8px;
  color: #93c5fd;
}

.brand-description {
  max-width: 430px;
  margin-top: 23px;
  color: rgba(255,255,255,.66);
  font-size: 11px;
  line-height: 1.9;
}

.brand-feature-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 33px;
}

.brand-feature {
  display: flex;
  align-items: center;
  gap: 12px;
}

.check-circle {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 9px;
  background: rgba(255,255,255,.06);
  color: #bfdbfe;
  font-weight: 900;
}

.brand-feature > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.brand-feature strong {
  font-size: 8px;
}

.brand-feature span {
  color: rgba(255,255,255,.43);
  font-size: 7px;
}

.brand-footer {
  padding: 0 52px 32px;
  position: relative;
  z-index: 2;
}

.brand-footer-line {
  height: 1px;
  margin-bottom: 17px;
  background: rgba(255,255,255,.12);
}

.brand-footer-content {
  display: flex;
  align-items: center;
  gap: 11px;
}

.footer-campus-icon {
  font-size: 18px;
}

.brand-footer-content div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.brand-footer-content strong {
  font-size: 8px;
}

.brand-footer-content span {
  color: rgba(255,255,255,.37);
  font-size: 7px;
}

.login-card {
  padding: 58px 72px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: #fff;
}

.mobile-brand {
  display: none;
}

.login-header {
  margin-bottom: 30px;
}

.login-logo-wrapper {
  width: 138px;
  height: 138px;
  padding: 9px;
  margin: 0 auto 24px;

  border-radius: 28px;
  border: 1px solid rgba(37,99,235,.12);
  background: white;

  box-shadow:
    0 20px 45px rgba(15,23,42,.10);
}

.login-logo {
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 19px;
}

.welcome-label {
  display: block;
  margin-bottom: 9px;
  color: #2563eb;
  text-align: center;
  font-size: 8px;
  font-weight: 900;
  letter-spacing: 1.8px;
}

.login-header h2 {
  margin: 0 0 9px;
  color: #0f172a;
  text-align: center;
  font-size: 30px;
  font-weight: 900;
  letter-spacing: -1px;
}

.login-header p {
  margin: 0 auto;
  max-width: 410px;
  color: #64748b;
  text-align: center;
  font-size: 11px;
  line-height: 1.7;
}

.error-message {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-bottom: 20px;
  padding: 13px;
  position: relative;

  border: 1px solid #fecdd3;
  border-radius: 12px;

  background: #fff7f8;
  color: #9f1239;
}

.error-icon {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 50%;
  color: white;
  background: #e11d48;
  font-weight: 900;
}

.error-text strong {
  display: block;
  margin-bottom: 3px;
  font-size: 9px;
}

.error-text p {
  margin: 0;
  font-size: 8px;
  line-height: 1.5;
}

.error-close {
  position: absolute;
  top: 7px;
  right: 8px;
  border: none;
  background: transparent;
  color: #9f1239;
  font-size: 18px;
  cursor: pointer;
}

.form-group {
  margin-bottom: 20px;
}

.form-group label,
.form-field label {
  display: block;
  margin-bottom: 8px;
  color: #334155;
  font-size: 10px;
  font-weight: 800;
}

.input-wrapper {
  position: relative;
}

.input-wrapper input {
  width: 100%;
  height: 52px;
  padding: 0 48px 0 44px;

  border: 1px solid #dbe2ea;
  border-radius: 12px;
  outline: none;

  color: #0f172a;
  background: #fbfdff;
  font-size: 11px;
}

.input-wrapper input:focus {
  border-color: #6366f1;
  background: white;

  box-shadow:
    0 0 0 4px rgba(99,102,241,.08);
}

.input-icon {
  position: absolute;
  left: 15px;
  top: 50%;
  transform: translateY(-50%);
  color: #94a3b8;
}

.svg-icon {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.password-toggle {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);

  width: 35px;
  height: 35px;

  border: none;
  border-radius: 9px;

  background: transparent;
  color: #94a3b8;
  cursor: pointer;
}

.password-toggle:hover {
  color: #4f46e5;
  background: #eef2ff;
}

.login-button {
  width: 100%;
  height: 53px;

  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;

  border: none;
  border-radius: 12px;

  color: white;

  background:
    linear-gradient(
      135deg,
      #4f46e5,
      #2563eb,
      #1d4ed8
    );

  box-shadow:
    0 13px 28px rgba(37,99,235,.22);

  font-size: 11px;
  font-weight: 850;
  cursor: pointer;
}

.login-button:disabled {
  opacity: .65;
  cursor: not-allowed;
}

.button-arrow {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.freshman-button {
  width: 100%;
  height: 51px;

  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;

  margin-top: 11px;

  border: 1px solid #cbd5e1;
  border-radius: 12px;

  color: #334155;
  background: white;

  font-size: 11px;
  font-weight: 800;

  cursor: pointer;
}

.freshman-button:hover {
  color: #2563eb;
  border-color: #93c5fd;
  background: #eff6ff;
}

.plus-icon {
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  border-radius: 7px;
  color: #2563eb;
  background: #dbeafe;
  font-size: 17px;
}

.security-card {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-top: 24px;
  padding: 13px 14px;

  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #f8fafc;
}

.security-icon {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 9px;
  color: #2563eb;
  background: #eff6ff;
}

.shield-icon {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
}

.security-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.security-text strong {
  font-size: 8px;
}

.security-text span {
  color: #64748b;
  font-size: 7px;
  line-height: 1.5;
}

.secure-badge {
  padding: 5px 8px;
  border-radius: 6px;
  color: #15803d;
  background: #ecfdf5;
  font-size: 6px;
  font-weight: 900;
}

.login-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin-top: 22px;
  color: #9ca3af;
  font-size: 7px;
}

.login-footer i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: #d1d5db;
}

.page-security-indicator {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  color: #94a3b8;
  font-size: 7px;
  white-space: nowrap;
}

.spinner,
.registration-spinner,
.verification-spinner {
  width: 16px;
  height: 16px;

  border: 2px solid rgba(255,255,255,.35);
  border-top-color: white;
  border-radius: 50%;

  animation:
    spin .7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.graduation-icon {
  width: 30px;
  height: 30px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* =====================================================
   REGISTRATION
===================================================== */

.registration-page {
  min-height: 100vh;

  color: #0f172a;

  background:
    radial-gradient(
      circle at 0% 0%,
      rgba(37,99,235,.09),
      transparent 28%
    ),
    radial-gradient(
      circle at 100% 100%,
      rgba(79,70,229,.08),
      transparent 30%
    ),
    #f5f7fb;

  font-family:
    Inter,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    sans-serif;
}

.registration-header {
  height: 76px;

  display: flex;
  align-items: center;
  justify-content: space-between;

  padding:
    0 max(24px, calc((100vw - 1180px) / 2));

  border-bottom: 1px solid #e2e8f0;
  background: rgba(255,255,255,.95);
}

.registration-brand {
  display: flex;
  align-items: center;
  gap: 11px;
}

.registration-brand-icon {
  width: 43px;
  height: 43px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  color: #2563eb;
  background: #eff6ff;
}

.registration-brand > div:last-child {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.registration-brand strong {
  font-size: 15px;
  font-weight: 900;
}

.registration-brand span {
  color: #64748b;
  font-size: 8px;
}

.back-login-button {
  padding: 10px 15px;
  border: 1px solid #dbe2ea;
  border-radius: 9px;
  color: #334155;
  background: white;
  font-size: 9px;
  font-weight: 800;
  cursor: pointer;
}

.back-login-button:hover {
  color: #2563eb;
  border-color: #93c5fd;
  background: #eff6ff;
}

.registration-main {
  width: min(1050px, calc(100% - 32px));
  margin: auto;
  padding: 55px 0 70px;
}

.registration-title {
  margin-bottom: 35px;
  text-align: center;
}

.registration-title > span {
  color: #2563eb;
  font-size: 8px;
  font-weight: 900;
  letter-spacing: 2px;
}

.registration-title h1 {
  margin: 10px 0 9px;
  font-size: 40px;
  line-height: 1.1;
  letter-spacing: -1.5px;
  font-weight: 900;
}

.registration-title p {
  max-width: 620px;
  margin: auto;
  color: #64748b;
  font-size: 11px;
  line-height: 1.7;
}

.registration-alert {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 20px;
  padding: 15px 18px;
  border-radius: 11px;
  font-size: 9px;
}

.registration-alert.error {
  border: 1px solid #fecdd3;
  color: #9f1239;
  background: #fff1f2;
}

.registration-alert.success {
  border: 1px solid #bbf7d0;
  color: #166534;
  background: #f0fdf4;
}

.registration-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.registration-section {
  padding: 28px;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  background: white;

  box-shadow:
    0 10px 30px rgba(15,23,42,.035);
}

.section-heading {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-bottom: 25px;
}

.section-heading > span {
  width: 31px;
  height: 31px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 9px;
  color: #2563eb;
  background: #eff6ff;
  font-size: 8px;
  font-weight: 900;
}

.section-heading h2 {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 900;
}

.section-heading p {
  margin: 0;
  color: #64748b;
  font-size: 8px;
  line-height: 1.5;
}

.registration-grid {
  display: grid;

  grid-template-columns:
    repeat(2, minmax(0, 1fr));

  gap: 17px;
}

.full {
  grid-column: 1 / -1;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.form-field label {
  margin-bottom: 0;
}

.form-field label b {
  margin-left: 3px;
  color: #e11d48;
}

.form-field input,
.form-field select,
.form-field textarea {
  width: 100%;

  border: 1px solid #dbe2ea;
  border-radius: 10px;
  outline: none;

  color: #0f172a;
  background: #fbfdff;
  font-size: 10px;
}

.form-field input,
.form-field select {
  height: 45px;
  padding: 0 13px;
}

.form-field textarea {
  padding: 12px 13px;
  resize: vertical;
}

.form-field input:focus,
.form-field select:focus,
.form-field textarea:focus {
  border-color: #6366f1;
  background: white;

  box-shadow:
    0 0 0 4px rgba(99,102,241,.08);
}

/* =====================================================
   NATIONAL ID VERIFICATION
===================================================== */

.national-id-verification {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.national-id-input-area {
  display: grid;

  grid-template-columns:
    minmax(0, 1fr) auto;

  align-items: end;
  gap: 12px;
}

.verify-national-id-button {
  height: 45px;
  min-width: 155px;

  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  padding: 0 17px;

  border: none;
  border-radius: 10px;

  color: white;

  background:
    linear-gradient(
      135deg,
      #2563eb,
      #4f46e5
    );

  font-size: 9px;
  font-weight: 850;

  cursor: pointer;

  box-shadow:
    0 9px 20px rgba(37,99,235,.18);

  transition:
    transform .2s ease,
    box-shadow .2s ease;
}

.verify-national-id-button:hover:not(:disabled) {
  transform: translateY(-1px);

  box-shadow:
    0 12px 25px rgba(37,99,235,.22);
}

.verify-national-id-button:disabled {
  opacity: .55;
  cursor: not-allowed;
}

.verification-help {
  display: flex;
  align-items: flex-start;
  gap: 9px;

  padding: 12px 14px;

  border: 1px solid #dbeafe;
  border-radius: 10px;

  color: #475569;
  background: #f8fbff;

  font-size: 8px;
  line-height: 1.6;
}

.verification-help-icon {
  width: 19px;
  height: 19px;

  display: grid;
  place-items: center;

  flex-shrink: 0;

  border-radius: 50%;

  color: #2563eb;
  background: #dbeafe;

  font-size: 9px;
  font-weight: 900;
}

.verification-help p {
  margin: 0;
}

.eligibility-message {
  display: flex;
  align-items: flex-start;
  gap: 10px;

  padding: 13px 15px;

  border-radius: 10px;

  font-size: 9px;
}

.eligibility-message.error {
  border: 1px solid #fecdd3;
  color: #9f1239;
  background: #fff1f2;
}

.eligibility-message-icon {
  width: 24px;
  height: 24px;

  display: grid;
  place-items: center;

  flex-shrink: 0;

  border-radius: 50%;

  color: white;
  background: #e11d48;

  font-weight: 900;
}

.eligibility-message strong {
  display: block;
  margin-bottom: 3px;
  font-size: 9px;
}

.eligibility-message p {
  margin: 0;
  font-size: 8px;
  line-height: 1.5;
}

/* =====================================================
   OFFICIAL UNIVERSITY RECORD
===================================================== */

.official-record {
  overflow: hidden;

  border: 1px solid #bfdbfe;
  border-radius: 16px;

  background:
    linear-gradient(
      145deg,
      #f8fbff,
      #eff6ff
    );
}

.official-record-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;

  gap: 15px;

  padding: 20px;

  border-bottom: 1px solid #dbeafe;
}

.official-record-badge {
  display: inline-flex;

  padding: 5px 8px;

  border-radius: 6px;

  color: #166534;
  background: #dcfce7;

  font-size: 6px;
  font-weight: 900;
  letter-spacing: .7px;
}

.official-record-header h3 {
  margin: 7px 0 4px;

  color: #0f172a;

  font-size: 14px;
  font-weight: 900;
}

.official-record-header p {
  margin: 0;

  max-width: 560px;

  color: #64748b;

  font-size: 8px;
  line-height: 1.6;
}

.official-check {
  width: 34px;
  height: 34px;

  display: grid;
  place-items: center;

  flex-shrink: 0;

  border-radius: 50%;

  color: #15803d;
  background: #dcfce7;

  font-size: 15px;
  font-weight: 900;
}

.official-information-grid {
  display: grid;

  grid-template-columns:
    repeat(2, minmax(0, 1fr));

  gap: 10px;

  padding: 18px;
}

.official-field {
  min-width: 0;
}

.official-field-label {
  display: block;

  margin-bottom: 5px;

  color: #64748b;

  font-size: 7px;
  font-weight: 800;

  text-transform: uppercase;
  letter-spacing: .5px;
}

.official-field-value {
  min-height: 39px;

  display: flex;
  align-items: center;
  justify-content: space-between;

  gap: 8px;

  padding: 0 11px;

  overflow: hidden;

  border: 1px solid #dbeafe;
  border-radius: 9px;

  color: #1e3a8a;

  background: white;

  font-size: 9px;
  font-weight: 700;
}

.official-field-value > span:first-child {
  min-width: 0;

  overflow: hidden;

  text-overflow: ellipsis;
  white-space: nowrap;
}

.official-lock {
  flex-shrink: 0;

  opacity: .75;

  font-size: 9px;
}

.official-record-notice {
  display: flex;
  align-items: center;
  gap: 7px;

  padding: 12px 18px;

  border-top: 1px solid #dbeafe;

  color: #475569;

  background: rgba(255,255,255,.62);

  font-size: 8px;
  line-height: 1.5;
}

/* =====================================================
   DOCUMENTS
===================================================== */

.document-grid {
  display: grid;

  grid-template-columns:
    repeat(2, minmax(0, 1fr));

  gap: 12px;
}

.document-upload {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 13px;

  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  background: #f8fafc;

  transition:
    border-color .2s ease,
    background .2s ease;
}

.document-upload:hover {
  border-color: #60a5fa;
  background: #eff6ff;
}

.document-icon {
  width: 37px;
  height: 37px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 9px;
  background: #e0ecff;
}

.document-info {
  min-width: 0;
  flex: 1;
}

.document-info label {
  display: block;
  margin-bottom: 4px;
  color: #334155;
  font-size: 8px;
  font-weight: 850;
}

.document-info label b {
  margin-left: 3px;
  color: #e11d48;
}

.document-info span {
  display: block;
  overflow: hidden;
  color: #94a3b8;
  font-size: 7px;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.upload-button {
  flex-shrink: 0;
  padding: 7px 10px;
  border-radius: 7px;
  color: #2563eb;
  background: #dbeafe;
  font-size: 7px;
  font-weight: 850;
  cursor: pointer;
}

/* =====================================================
   PASSWORD
===================================================== */

.register-password {
  position: relative;
}

.register-password input {
  padding-right: 60px;
}

.register-password button {
  position: absolute;
  top: 50%;
  right: 7px;
  transform: translateY(-50%);

  padding: 6px 8px;

  border: none;
  border-radius: 6px;

  color: #2563eb;
  background: #eff6ff;

  font-size: 7px;
  font-weight: 800;

  cursor: pointer;
}

/* =====================================================
   TERMS
===================================================== */

.terms-box {
  padding: 17px;
  border: 1px solid #dbeafe;
  border-radius: 12px;
  background: #eff6ff;
}

.terms-box label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
}

.terms-box input {
  width: 16px;
  height: 16px;
  margin-top: 1px;
  accent-color: #2563eb;
}

.terms-box span {
  color: #475569;
  font-size: 8px;
  line-height: 1.7;
}

/* =====================================================
   REGISTRATION ACTIONS
===================================================== */

.registration-actions {
  display: flex;
  justify-content: flex-end;
  gap: 11px;
}

.cancel-button,
.submit-registration {
  height: 48px;
  padding: 0 22px;
  border-radius: 10px;
  font-size: 9px;
  font-weight: 850;
  cursor: pointer;
}

.cancel-button {
  border: 1px solid #dbe2ea;
  color: #475569;
  background: white;
}

.submit-registration {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;

  border: none;

  color: white;

  background:
    linear-gradient(
      135deg,
      #4f46e5,
      #2563eb
    );

  box-shadow:
    0 10px 25px rgba(37,99,235,.20);

  transition:
    transform .2s ease,
    box-shadow .2s ease;
}

.submit-registration:hover:not(:disabled) {
  transform: translateY(-1px);

  box-shadow:
    0 13px 28px rgba(37,99,235,.24);
}

.submit-registration:disabled,
.cancel-button:disabled {
  opacity: .55;
  cursor: not-allowed;
}

.registration-footer {
  padding: 20px;
  border-top: 1px solid #e2e8f0;
  color: #94a3b8;
  background: white;
  text-align: center;
  font-size: 8px;
}

/* =====================================================
   RESPONSIVE
===================================================== */

@media (max-width: 930px) {

  .login-page {
    padding: 20px;
  }

  .login-container {
    max-width: 540px;
    min-height: auto;

    grid-template-columns: 1fr;
  }

  .brand-panel {
    display: none;
  }

  .login-card {
    padding: 45px 48px;
  }

  .mobile-brand {
    display: flex;
    align-items: center;
    gap: 11px;
    margin-bottom: 25px;
  }

  .mobile-brand-logo {
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border-radius: 12px;
    color: #2563eb;
    background: #eff6ff;
  }

  .mobile-brand > div:last-child {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .mobile-brand strong {
    font-size: 14px;
  }

  .mobile-brand span {
    color: #64748b;
    font-size: 7px;
  }

  .page-security-indicator {
    display: none;
  }

  .registration-grid,
  .document-grid {
    grid-template-columns: 1fr;
  }

  .national-id-input-area {
    grid-template-columns: 1fr;
  }

  .verify-national-id-button {
    width: 100%;
  }

  .official-information-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {

  .login-page {
    padding: 10px;
  }

  .login-card {
    padding: 32px 22px;
  }

  .login-logo-wrapper {
    width: 115px;
    height: 115px;
  }

  .login-header h2 {
    font-size: 25px;
  }

  .security-card {
    align-items: flex-start;
  }

  .secure-badge {
    display: none;
  }

  .registration-header {
    height: 68px;
    padding: 0 15px;
  }

  .registration-brand span {
    display: none;
  }

  .registration-main {
    width: calc(100% - 20px);
    padding: 35px 0 50px;
  }

  .registration-title h1 {
    font-size: 28px;
  }

  .registration-title p {
    font-size: 9px;
  }

  .registration-section {
    padding: 18px;
    border-radius: 14px;
  }

  .registration-grid,
  .document-grid {
    grid-template-columns: 1fr;
  }

  .official-information-grid {
    grid-template-columns: 1fr;
  }

  .official-record-header {
    padding: 16px;
  }

  .official-information-grid {
    padding: 14px;
  }

  .registration-actions {
    flex-direction: column-reverse;
  }

  .cancel-button,
  .submit-registration {
    width: 100%;
  }

  .back-login-button {
    padding: 8px 10px;
    font-size: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {

  * {
    animation: none !important;
    transition: none !important;
  }
}

/* =====================================================
   MODERN SINGLE-PANEL LOGIN
===================================================== */
.login-page {
  min-height: 100vh;
  min-height: 100svh;
  padding: clamp(16px, 4vw, 40px);
  background:
    radial-gradient(ellipse at 12% 10%, rgba(59, 130, 246, .14), transparent 34%),
    radial-gradient(ellipse at 88% 92%, rgba(14, 165, 233, .12), transparent 32%),
    linear-gradient(145deg, #f8fbff 0%, #eef4fb 52%, #f5f7ff 100%);
}

.login-container {
  display: block;
  width: min(100%, 500px);
  min-height: 0;
  overflow: visible;
  border: 0;
  border-radius: 26px;
  background: transparent;
  box-shadow: none;
}

.login-card {
  width: 100%;
  padding: clamp(30px, 6vw, 54px);
  border: 1px solid rgba(255, 255, 255, .9);
  border-radius: 26px;
  background: rgba(255, 255, 255, .94);
  box-shadow: 0 28px 80px rgba(15, 23, 42, .12), 0 4px 16px rgba(37, 99, 235, .05);
  backdrop-filter: blur(18px);
}

.mobile-brand {
  display: none !important;
}

.login-header {
  margin-bottom: 32px;
}

.login-logo-wrapper {
  width: 88px;
  height: 88px;
  padding: 7px;
  margin-bottom: 24px;
  border-radius: 22px;
  border-color: #e7efff;
  box-shadow: 0 12px 30px rgba(37, 99, 235, .12);
}

.welcome-label {
  margin-bottom: 10px;
  font-size: 10px;
  letter-spacing: 2px;
}

.login-header h2 {
  font-size: clamp(26px, 5vw, 32px);
  letter-spacing: -1.2px;
}

.login-header p {
  font-size: 14px;
  line-height: 1.65;
}

@media (max-width: 560px) {
  .login-page {
    padding: 16px;
  }

  .login-container {
    width: 100%;
  }

  .login-card {
    padding: 32px 24px;
    border-radius: 22px;
  }

  .login-logo-wrapper {
    width: 78px;
    height: 78px;
    margin-bottom: 20px;
  }
}

/* LOGIN — teal verification portal styling based on the provided reference. */
.login-page {
  min-height: 100vh;
  min-height: 100svh;
  width: 100%;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
  padding: clamp(20px, 5vh, 54px) 20px;
  color: #edf7f7;
  background: linear-gradient(155deg, #14545f 0%, #1d6570 48%, #287984 100%) !important;
  font-family: 'DM Sans', Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
}
.login-noise,.background-grid,.background-orb { display: none !important; }
.login-container { width: min(100%, 580px); min-height: auto; overflow: visible; border: 0; border-radius: 10px; background: transparent; box-shadow: none; }
.login-card { width: 100%; padding: clamp(18px, 4vw, 30px); border: 1px solid rgba(222,245,246,.44); border-radius: 9px; background: rgba(14,77,88,.28); box-shadow: 0 18px 50px rgba(4,37,43,.15); backdrop-filter: blur(10px); }
.login-header { display: flex; flex-direction: column; align-items: center; margin: 0 0 20px; padding: 22px 16px; border: 1px solid rgba(222,245,246,.4); border-radius: 8px; background: rgba(255,255,255,.045); text-align: center; }
.login-logo-wrapper { width: 78px; height: 78px; margin: 0 0 14px; padding: 5px; border: 1px solid rgba(224,245,246,.55); border-radius: 50%; background: rgba(255,255,255,.08); box-shadow: none; }
.login-logo { width: 100%; height: 100%; object-fit: contain; }
.welcome-label { margin: 0 0 6px; color: #cbe5e6; font-size: 10px; letter-spacing: 1.8px; }
.login-header h2 { margin: 0 0 6px; color: #f5fbfb; font-family: 'DM Sans', Inter, sans-serif; font-size: clamp(21px, 5vw, 27px); font-weight: 600; letter-spacing: -.4px; }
.login-header p { max-width: 390px; margin: 0; color: #c4dfe1; font-size: 13px; line-height: 1.55; }
.form-group { margin-bottom: 16px; }
.form-group label { color: #e6f2f2; font-size: 13px; font-weight: 600; }
.input-wrapper { min-height: 48px; border: 1px solid rgba(222,245,246,.55); border-radius: 7px; background: rgba(255,255,255,.045); box-shadow: none; }
.input-wrapper:focus-within { border-color: #d9eff0; box-shadow: 0 0 0 3px rgba(219,244,245,.12); }
.input-wrapper input { color: #f5fbfb; background: transparent; }
.input-wrapper input::placeholder { color: #bad1d2; }
.input-icon { color: #c7e1e2; }
.password-toggle { color: #d8ecec; }
.login-page button:not(.error-close) { font-family: inherit; }
.login-button { min-height: 48px; border: 1px solid rgba(7,56,66,.55); border-radius: 7px; color: #f5fbfb; background: #0c4c5a; box-shadow: none; font-weight: 700; }
.login-button:hover:not(:disabled) { color: #fff; background: #083e4a; box-shadow: 0 8px 18px rgba(4,37,43,.18); }
.freshman-button { min-height: 44px; border: 1px solid rgba(222,245,246,.42); border-radius: 7px; color: #e2f1f1; background: rgba(255,255,255,.035); }
.freshman-button:hover:not(:disabled) { border-color: rgba(235,250,250,.75); color: #fff; background: rgba(255,255,255,.09); }
.security-card { border: 1px solid rgba(222,245,246,.25); border-radius: 7px; background: rgba(6,59,69,.2); }
.security-text strong { color: #f0f8f8; }
.security-text span,.secure-badge { color: #c3dcdd; }
.login-footer { color: #d1e7e8; border-top-color: rgba(222,245,246,.22); }
.login-footer i { background: rgba(222,245,246,.45); }
.page-security-indicator { color: #d1e7e8; }
.login-page [role="dialog"] { border-color: rgba(222,245,246,.48) !important; border-radius: 8px !important; color: #edf7f7 !important; background: rgba(11,69,80,.94) !important; box-shadow: 0 18px 44px rgba(4,37,43,.25); }
.login-page [role="dialog"] :is(h3,label,p) { color: #edf7f7 !important; }
.login-page [role="dialog"] input { color: #f5fbfb !important; border-color: rgba(222,245,246,.5) !important; background: rgba(255,255,255,.06) !important; }
.login-page [role="dialog"] button[type="submit"] { color: #f5fbfb !important; background: #0c4c5a !important; }
.error-message { border-color: rgba(255,210,207,.6); background: rgba(104,35,39,.55); }
.error-message :is(strong,p) { color: #fff0ef; }

@media (max-width: 560px) {
  .login-page { min-height: 100svh; align-items: center; padding: 22px 16px; }
  .login-container { width: 100%; max-width: 480px; }
  .login-card { padding: 14px; border-radius: 8px; }
  .login-header { margin-bottom: 14px; padding: 18px 12px; }
  .login-logo-wrapper { width: 68px; height: 68px; margin-bottom: 11px; }
  .login-header p { font-size: 12px; }
  .form-group { margin-bottom: 13px; }
  .login-button { width: 100%; }
}

/* Final login surface: calm, institutional, and focused. */
.login-page {
  min-height: 100svh;
  padding: clamp(20px, 5vw, 64px);
  color: #14243b;
  background:
    radial-gradient(circle at 7% 12%, rgba(19, 142, 143, .15), transparent 28%),
    radial-gradient(circle at 92% 85%, rgba(49, 86, 201, .13), transparent 32%),
    #f4f7fb !important;
}
.login-container {
  width: min(1180px, 100%);
  min-height: 0;
  display: block;
  overflow: hidden;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}
.login-noise,.background-grid,.background-orb { display: none !important; }
.brand-panel { display: none !important; }
.brand-panel {
  min-height: 700px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  position: relative;
  color: #fff;
  background: linear-gradient(150deg, #0d2940 0%, #0d5661 48%, #197a7a 100%);
}
.brand-pattern { opacity: .28; background-size: 34px 34px; }
.brand-panel::after {
  content: "";
  position: absolute;
  width: 420px;
  height: 420px;
  right: -220px;
  bottom: -210px;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 50%;
  box-shadow: 0 0 0 32px rgba(255,255,255,.04), 0 0 0 64px rgba(255,255,255,.03);
}
.brand-content { padding: 48px 52px 28px; }
.brand-logo { width: 60px; height: 60px; padding: 8px; border-radius: 17px; background: rgba(255,255,255,.95); box-shadow: 0 12px 26px rgba(4, 37, 43, .18); }
.brand-logo img { width: 100%; height: 100%; object-fit: contain; border-radius: 10px; }
.brand-mini-badge { padding: 9px 12px; color: #c6eeee; border: 1px solid rgba(222,245,246,.2); background: rgba(255,255,255,.06); }
.brand-eyebrow { color: #9ee1df; font-size: 10px; letter-spacing: 2.2px; }
.brand-panel h1 { max-width: 470px; margin-top: 18px; font-family: 'Playfair Display', Georgia, serif; font-size: clamp(42px, 4vw, 58px); line-height: 1.02; letter-spacing: -1.8px; }
.brand-panel h1 span { color: #a7ebe5; }
.brand-description { max-width: 430px; margin-top: 24px; color: rgba(255,255,255,.72); font-size: 13px; line-height: 1.8; }
.brand-feature-list { gap: 16px; margin-top: 36px; }
.check-circle { width: 32px; height: 32px; border-radius: 10px; color: #a8ebe6; background: rgba(255,255,255,.1); }
.brand-feature strong { font-size: 11px; }
.brand-feature span { color: rgba(255,255,255,.55); font-size: 10px; }
.brand-footer { padding: 0 52px 34px; }
.brand-footer-content strong { font-size: 10px; }
.brand-footer-content span { color: rgba(255,255,255,.5); font-size: 9px; }
.footer-campus-icon { color: #a7ebe5; font-size: 22px; }
.login-card {
  width: min(560px, 100%);
  min-width: 0;
  margin: 0 auto;
  justify-content: center;
  padding: clamp(42px, 6vw, 76px);
  border-top: 2px solid #0f777b;
  border-right: 2px solid #4977ba;
  border-bottom: 2px solid #bd8b42;
  border-left: 2px solid #6758a6;
  border-radius: 26px;
  background: #fff;
  box-shadow: 0 32px 90px rgba(24, 48, 82, .16), 0 8px 22px rgba(24, 48, 82, .06);
}
.login-logo-wrapper { width: 92px; height: 92px; padding: 7px; margin: 0 auto 22px; border: 1px solid #dbe9ed; border-radius: 24px; box-shadow: 0 14px 28px rgba(16, 72, 89, .1); }
.welcome-label { color: #147b7c; font-size: 10px; letter-spacing: 2px; }
.login-header h2 { color: #14243b; font-family: 'Playfair Display', Georgia, serif; font-size: clamp(30px, 4vw, 38px); letter-spacing: -.8px; }
.login-header p { color: #63738a; font-size: 13px; }
.form-group label { color: #304159; font-size: 11px; }
.input-wrapper {
  min-height: 54px;
  border-top: 2px solid #0f777b;
  border-right: 1px solid #4977ba;
  border-bottom: 2px solid #bd8b42;
  border-left: 1px solid #6758a6;
  border-radius: 12px;
  background: #fbfdff;
  transition: border-color 180ms ease, box-shadow 180ms ease;
}
.input-wrapper input { height: 52px; color: #14243b; background: transparent; font-size: 13px; }
.input-wrapper input::placeholder { color: #98a7b7; }
.input-wrapper:focus-within {
  border-top-color: #0f777b;
  border-right-color: #315d9d;
  border-bottom-color: #a96e24;
  border-left-color: #514289;
  box-shadow: 0 0 0 3px rgba(15, 119, 123, .12);
}
.input-icon { color: #7f93a6; }
.password-toggle { color: #70869a; }
.password-toggle:hover { color: #147b7c; background: #e9f7f6; }
.login-button { min-height: 54px; border-radius: 12px; background: linear-gradient(135deg, #0f6e75, #148f8d); box-shadow: 0 12px 24px rgba(15, 110, 117, .2); font-size: 12px; }
.login-button:hover:not(:disabled) { background: linear-gradient(135deg, #0c5d66, #107d7d); box-shadow: 0 15px 28px rgba(15, 110, 117, .25); }
.freshman-button { min-height: 52px; border-color: #d6e2e8; border-radius: 12px; color: #385069; background: #fff; font-size: 12px; }
.freshman-button:hover:not(:disabled) { color: #0f6e75; border-color: #8ecaca; background: #f0fbfa; }
.plus-icon { color: #0f777b; background: #e4f5f3; }
.security-card { border-color: #dce8ed; border-radius: 12px; background: #f7fbfc; }
.security-icon { color: #0f777b; background: #e6f6f5; }
.security-text strong { color: #263b54; font-size: 9px; }
.security-text span { color: #75869a; font-size: 8px; }
.secure-badge { color: #17786d; background: #e7f7f1; }
.login-footer { color: #8998a9; border-top: 0; font-size: 8px; }
.page-security-indicator { color: #72859a; font-size: 9px; }
.login-page [role="dialog"] { color: #203550 !important; background: #fff !important; border: 1px solid #d9e7ed !important; box-shadow: 0 20px 55px rgba(20,43,70,.18) !important; }
.login-page [role="dialog"] :is(h3,label,p) { color: #203550 !important; }
.login-page [role="dialog"] input { color: #203550 !important; border-color: #c9dce4 !important; background: #fbfdff !important; }
.login-page [role="dialog"] button[type="submit"] { background: #0f777b !important; }
.error-message { border-color: #f4c8cc; background: #fff6f7; }
.error-message :is(strong,p) { color: #9c2737; }
@media (max-width: 930px) {
  .login-container { width: min(560px, 100%); min-height: 0; display: block; overflow: visible; background: transparent; box-shadow: none; border: 0; }
  .brand-panel { display: none; }
  .login-card { border-top: 2px solid #0f777b; border-right: 2px solid #4977ba; border-bottom: 2px solid #bd8b42; border-left: 2px solid #6758a6; border-radius: 24px; box-shadow: 0 28px 70px rgba(24,48,82,.14); }
}
@media (max-width: 560px) {
  .login-page { padding: 16px; }
  .login-card { padding: 30px 22px; border-radius: 20px; }
  .login-logo-wrapper { width: 78px; height: 78px; margin-bottom: 18px; }
  .login-header { margin-bottom: 25px; }
  .login-header h2 { font-size: 30px; }
  .security-card { align-items: flex-start; }
  .page-security-indicator { display: none; }
}

/* Compact login layout and restrained institutional color accents. */
.login-page {
  padding: clamp(12px, 2.8vh, 28px) 16px;
}
.login-card {
  padding: clamp(22px, 3.2vh, 34px) clamp(22px, 4vw, 44px);
}
.login-header {
  margin-bottom: 18px;
}
.login-logo-wrapper {
  width: 66px;
  height: 66px;
  padding: 6px;
  margin-bottom: 12px;
  border-radius: 18px;
}
.welcome-label {
  margin-bottom: 5px;
}
.login-header h2 {
  margin-bottom: 6px;
  font-size: clamp(26px, 3vw, 32px);
  line-height: 1.12;
}
.login-header h2 .login-title-letter {
  display: inline-block;
}
.login-title-letter.tone-1 { color: #17365d; }
.login-title-letter.tone-2 { color: #147b7c; }
.login-title-letter.tone-3 { color: #416ea8; }
.login-title-letter.tone-4 { color: #946b2d; }
.login-title-letter.tone-5 { color: #6654a3; }
.login-header p {
  line-height: 1.45;
}
.form-group {
  margin-bottom: 13px;
}
.input-wrapper input {
  height: 48px;
}
.login-button,
.freshman-button {
  min-height: 48px;
}
.security-card {
  margin-top: 14px;
  padding: 10px 12px;
}
.login-footer {
  margin-top: 12px;
}
@media (max-width: 560px) {
  .login-page { padding: 12px; }
  .login-card { padding: 22px 18px; }
  .login-logo-wrapper {
    width: 58px;
    height: 58px;
    margin-bottom: 10px;
  }
  .login-header { margin-bottom: 16px; }
  .login-header h2 { font-size: 27px; }
}

.welcome-label {
  margin-bottom: 9px;
  color: #304963;
  font-size: 13px;
  letter-spacing: .14em;
}
.welcome-label-accessible {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.welcome-label-visual {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border: 1px solid #dce9ed;
  border-radius: 11px;
  background: linear-gradient(135deg, #f7fbfc, #edf5f7);
  box-shadow: 0 4px 12px rgba(29, 66, 91, .07), inset 0 1px 0 #fff;
  line-height: 1;
}
.welcome-word {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #334b65;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: .13em;
}
.welcome-initial {
  width: 22px;
  height: 22px;
  display: inline-grid;
  place-items: center;
  border: 1px solid transparent;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0;
  line-height: 1;
}
.welcome-initial-w {
  border-color: #b4e2df;
  color: #087c80;
  background: linear-gradient(145deg, #e4f7f3, #cdece9);
  box-shadow: 0 2px 6px rgba(18, 123, 126, .12);
}
.welcome-initial-b {
  border-color: #ead9b9;
  color: #9a6a20;
  background: linear-gradient(145deg, #fff7e8, #f6e8ca);
  box-shadow: 0 2px 6px rgba(154, 106, 32, .12);
}
@media (max-width: 560px) {
  .welcome-label { margin-bottom: 8px; }
  .welcome-label-visual { gap: 7px; padding: 5px 8px; }
  .welcome-word { gap: 4px; font-size: 11px; }
  .welcome-initial { width: 20px; height: 20px; font-size: 12px; }
}

`;

export default Login;
