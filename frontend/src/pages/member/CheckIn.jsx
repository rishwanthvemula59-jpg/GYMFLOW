import { useEffect, useState } from "react";
import { apiRequest, formatDate, formatTime } from "../../services/api";
import StatusLabel from "../../components/StatusLabel";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function CheckIn() {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadStatus() {
    try {
      const res = await apiRequest("/api/dashboard/me");
      setDashboard(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleCheckIn() {
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/attendance/check-in", {
        method: "POST",
      });
      setMessage(
        `${res.message} Checked in at ${formatTime(res.data?.checkInTime)}.`
      );
      await loadStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <Loading message="Loading check-in details..." />;

  const member = dashboard?.member;
  const membership = dashboard?.currentMembership;
  const stats = dashboard?.attendanceStats;

  const todayFormatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return (
    <div style={{ maxWidth: "560px", margin: "0 auto" }}>
      <div className="card">
        <h1>Daily QR Check-In</h1>
        <p className="text-small">
          Confirm your identity and mark your attendance for today ({todayFormatted}).
        </p>

        <ErrorMessage message={error} />
        {message ? <div className="alert alert-success">{message}</div> : null}

        {member ? (
          <div className="detail-list mb-16">
            <div className="detail-item">
              <div className="detail-label">Member Name</div>
              <div className="detail-value">{member.name}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Mobile Number</div>
              <div className="detail-value">{member.mobile}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Current Plan</div>
              <div className="detail-value">{membership ? membership.planName : "None"}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Membership Status</div>
              <div className="detail-value">
                <StatusLabel status={membership ? membership.status : "No membership"} />
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Remaining Days</div>
              <div className="detail-value">
                {membership ? `${membership.remainingDays} days` : "0 days"}
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Today&apos;s Status</div>
              <div className="detail-value">
                <StatusLabel status={stats?.todayMarked ? "Present" : "Not marked"} />
              </div>
            </div>
          </div>
        ) : null}

        {membership && membership.status === "Expired" ? (
          <div className="alert alert-error">
            Your membership has expired (ended on {formatDate(membership.expiryDate)}). Please
            renew your membership.
          </div>
        ) : null}

        {membership && membership.status === "Pending payment" ? (
          <div className="alert alert-warning">
            Your membership payment is pending. Please ask the administrator to record your
            payment.
          </div>
        ) : null}

        {membership && membership.status === "Partial payment" ? (
          <div className="alert alert-warning">
            Your membership payment is partially paid. Remaining pending balance:{" "}
            <strong>
              ₹{Math.max(0, (membership.price || 0) - (membership.paidAmount || 0)).toLocaleString("en-IN")}
            </strong>
            . Please pay the remaining balance to activate check-in.
          </div>
        ) : null}

        <button
          type="button"
          className="btn btn-primary"
          style={{ width: "100%", minHeight: "46px", fontSize: "15px" }}
          onClick={handleCheckIn}
          disabled={submitting || stats?.todayMarked}
        >
          {stats?.todayMarked
            ? "Attendance Already Marked Today"
            : submitting
            ? "Marking Attendance..."
            : "Mark Attendance"}
        </button>

        <p className="text-small text-muted mt-16" style={{ marginBottom: 0 }}>
          Note: Attendance is verified using your authenticated login session (JWT) and active
          membership status.
        </p>
      </div>
    </div>
  );
}
