
import { Link } from "react-router-dom";

function Unauthorized() {
  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <div style={styles.code}>403</div>

        <h1 style={styles.title}>
          Access Denied
        </h1>

        <p style={styles.message}>
          You do not have permission to access this
          page with your current SIMS role.
        </p>

        <Link
          to="/dashboard"
          style={styles.button}
        >
          Return to Dashboard
        </Link>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f3f4f6",
    padding: "24px"
  },

  card: {
    width: "100%",
    maxWidth: "520px",
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "14px",
    padding: "45px 30px",
    textAlign: "center",
    boxShadow:
      "0 4px 15px rgba(0, 0, 0, 0.06)"
  },

  code: {
    fontSize: "64px",
    fontWeight: "800",
    color: "#2563eb",
    lineHeight: 1
  },

  title: {
    marginTop: "20px",
    marginBottom: "10px",
    color: "#111827",
    fontSize: "28px"
  },

  message: {
    color: "#6b7280",
    lineHeight: 1.6,
    marginBottom: "25px"
  },

  button: {
    display: "inline-block",
    background: "#2563eb",
    color: "#ffffff",
    textDecoration: "none",
    padding: "12px 20px",
    borderRadius: "8px",
    fontWeight: "600"
  }
};

export default Unauthorized;

