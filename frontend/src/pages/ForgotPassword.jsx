import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { apiRequest } from "../services/api";
import ErrorMessage from "../components/ErrorMessage";

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSendOtp(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!/^[0-9]{10}$/.test(mobile.trim())) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ mobile: mobile.trim() }),
      });
      setSuccess(res.message);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!/^[0-9]{6}$/.test(otp.trim())) {
      setError("Please enter the 6-digit OTP.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          mobile: mobile.trim(),
          otp: otp.trim(),
          newPassword,
          confirmPassword,
        }),
      });
      setSuccess(res.message);
      setTimeout(() => {
        navigate("/login");
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="public-page">
      <header className="public-header">
        <Link to="/" className="public-brand">
          GymFlow
        </Link>
        <Link to="/login" className="btn btn-secondary btn-sm">
          Back to Login
        </Link>
      </header>

      <main className="public-main">
        <div className="card auth-card">
          <h1>Reset Password</h1>
          <p className="text-small">
            {step === 1
              ? "Enter your registered 10-digit mobile number (Member or Owner) to receive an OTP."
              : "Enter the 6-digit OTP and set a new password."}
          </p>

          <ErrorMessage message={error} />
          {success ? <div className="alert alert-success">{success}</div> : null}

          {step === 1 ? (
            <form onSubmit={handleSendOtp}>
              <div className="form-group">
                <label className="form-label" htmlFor="fp-mobile">
                  Registered Mobile Number
                </label>
                <input
                  id="fp-mobile"
                  type="tel"
                  className="form-control"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="9876543210"
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%" }}
                disabled={submitting}
              >
                {submitting ? "Sending OTP..." : "Send OTP via SMS"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label className="form-label" htmlFor="fp-otp">
                  6-Digit OTP
                </label>
                <input
                  id="fp-otp"
                  type="text"
                  className="form-control"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fp-new-pass">
                  New Password
                </label>
                <input
                  id="fp-new-pass"
                  type="password"
                  className="form-control"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fp-confirm-pass">
                  Confirm New Password
                </label>
                <input
                  id="fp-confirm-pass"
                  type="password"
                  className="form-control"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  required
                />
              </div>

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setStep(1);
                    setError("");
                    setSuccess("");
                  }}
                >
                  Change Mobile
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={submitting}
                >
                  {submitting ? "Resetting..." : "Reset Password"}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
