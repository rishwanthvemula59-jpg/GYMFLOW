import { Link, Navigate } from "react-router-dom";
import { getStoredUser, getToken } from "../services/api";

export default function Home() {
  const token = getToken();
  const user = getStoredUser();

  if (token && user) {
    return (
      <Navigate
        to={user.role === "admin" ? "/admin/dashboard" : "/member/dashboard"}
        replace
      />
    );
  }

  return (
    <div className="public-page">
      <header className="public-header">
        <span className="public-brand">GymFlow</span>
        <div style={{ display: "flex", gap: "10px" }}>
          <Link to="/login" className="btn btn-secondary btn-sm">
            Login
          </Link>
          <Link to="/register" className="btn btn-primary btn-sm">
            Register
          </Link>
        </div>
      </header>

      <main className="public-main">
        <div className="public-container">
          <div className="card mb-24">
            <h1>GymFlow — Gym Management System</h1>
            <p>
              A full stack academic web application for managing gym members, SQLite membership
              plans, QR-based daily attendance, manual payment records, and File System reports.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "16px" }}>
              <Link to="/login" className="btn btn-primary">
                Login to Portal
              </Link>
              <Link to="/register" className="btn btn-secondary">
                Register as Member
              </Link>
              <Link to="/check-in" className="btn btn-secondary">
                QR Check-In Page
              </Link>
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <h3>Administrator Portal</h3>
              <p className="text-small" style={{ marginBottom: 0 }}>
                Manage registered gym members, configure SQLite membership plans, assign and renew
                memberships, confirm Cash/UPI/Card payments, track daily attendance, and generate
                File System reports and activity logs.
              </p>
            </div>
            <div className="card">
              <h3>Member Portal</h3>
              <p className="text-small" style={{ marginBottom: 0 }}>
                Check active membership validity and remaining days, mark daily attendance via the
                common gym QR check-in page, monitor attendance streaks on a monthly calendar, and
                review payment history.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
