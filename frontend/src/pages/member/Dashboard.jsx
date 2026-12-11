import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, formatCurrency, formatDate } from "../../services/api";
import StatCard from "../../components/StatCard";
import StatusLabel from "../../components/StatusLabel";
import DataTable from "../../components/DataTable";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function MemberDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await apiRequest("/api/dashboard/me");
        setData(res.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) return <Loading message="Loading your dashboard..." />;
  if (error) return <ErrorMessage message={error} />;

  const { member, currentMembership, attendanceStats, recentPayments } = data;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Welcome, {member.name}</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Check your membership validity, attendance streak, and payment summary.
          </p>
        </div>
        <div className="page-header-actions">
          <Link to="/check-in" className="btn btn-primary">
            Mark Attendance
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Membership Status"
          value={currentMembership ? currentMembership.status : "No Membership"}
          subtext={currentMembership ? currentMembership.planName : "Contact admin to assign a plan"}
        />
        <StatCard
          label="Remaining Days"
          value={currentMembership ? `${currentMembership.remainingDays} days` : "0 days"}
          subtext={
            currentMembership
              ? `Expires ${formatDate(currentMembership.expiryDate)}`
              : "No active expiry"
          }
        />
        <StatCard
          label="Current Streak"
          value={`${attendanceStats.currentStreak} days`}
          subtext={`Longest streak: ${attendanceStats.longestStreak} days`}
        />
        <StatCard
          label="Visits This Month"
          value={attendanceStats.visitsThisMonth}
          subtext={
            attendanceStats.todayMarked
              ? "Checked in today"
              : "Not checked in today"
          }
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Current Membership</h2>
          {currentMembership ? (
            <div className="detail-list" style={{ marginTop: "12px" }}>
              <div className="detail-item">
                <div className="detail-label">Plan Name</div>
                <div className="detail-value">{currentMembership.planName}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Status</div>
                <div className="detail-value">
                  <StatusLabel status={currentMembership.status} />
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Start Date</div>
                <div className="detail-value">{formatDate(currentMembership.startDate)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Expiry Date</div>
                <div className="detail-value">{formatDate(currentMembership.expiryDate)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Plan Fee</div>
                <div className="detail-value">{formatCurrency(currentMembership.price)}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Today&apos;s Attendance</div>
                <div className="detail-value">
                  <StatusLabel
                    status={attendanceStats.todayMarked ? "Present" : "Not marked"}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="text-muted">
              No membership assigned yet. Please ask the gym administrator to assign a plan.
            </p>
          )}
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h2 style={{ margin: 0 }}>Membership Payments</h2>
            <Link to="/member/membership" className="btn btn-secondary btn-sm">
              View Details
            </Link>
          </div>
          <DataTable
            columns={[
              {
                key: "plan",
                header: "Plan",
                render: (row) => row.membershipId?.planName || "-",
              },
              {
                key: "paid",
                header: "Paid / Pending",
                render: (row) => {
                  const paid =
                    typeof row.paidAmount === "number"
                      ? row.paidAmount
                      : row.status === "Paid"
                      ? row.amount
                      : 0;
                  const pending = Math.max(0, row.amount - paid);
                  return `${formatCurrency(paid)} paid (${formatCurrency(pending)} pending)`;
                },
              },
              {
                key: "method",
                header: "Method",
                render: (row) => row.paymentMethod || "-",
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusLabel status={row.status} />,
              },
            ]}
            rows={recentPayments}
            emptyMessage="No payment records yet."
          />
        </div>
      </div>
    </div>
  );
}
