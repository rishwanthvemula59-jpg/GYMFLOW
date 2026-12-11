import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, formatCurrency, formatDate, formatTime } from "../../services/api";
import StatCard from "../../components/StatCard";
import DataTable from "../../components/DataTable";
import StatusLabel from "../../components/StatusLabel";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const res = await apiRequest("/api/dashboard");
        setData(res.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) return <Loading message="Loading dashboard statistics..." />;
  if (error) return <ErrorMessage message={error} />;

  const {
    stats,
    weeklyAttendance,
    membershipDistribution,
    recentMembers,
    recentAttendance,
    recentPayments,
    expiringMemberships,
  } = data;

  const maxAttendance = Math.max(1, ...weeklyAttendance.map((d) => d.count));
  const totalDistCount = Math.max(
    1,
    membershipDistribution.reduce((sum, item) => sum + item.count, 0)
  );

  function getDistColorClass(label) {
    if (label === "Active") return "success";
    if (label === "Pending payment") return "warning";
    if (label === "Expired") return "danger";
    return "";
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Admin Dashboard</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Live gym overview computed from MongoDB and SQLite records.
          </p>
        </div>
        <div className="page-header-actions">
          <Link to="/admin/members" className="btn btn-secondary btn-sm">
            Manage Members
          </Link>
          <Link to="/admin/reports" className="btn btn-primary btn-sm">
            Generate Reports
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Total Registered Members"
          value={stats.totalMembers}
          subtext={`${stats.activeMembers} active accounts`}
        />
        <StatCard
          label="Active Memberships"
          value={stats.activeMemberships}
          subtext={`${stats.pendingMemberships} pending payment`}
        />
        <StatCard
          label="Expired Memberships"
          value={stats.expiredMemberships}
          subtext="Eligible for renewal"
        />
        <StatCard label="Today's Attendance" value={stats.todayAttendance} />
        <StatCard
          label="Total Collected"
          value={formatCurrency(stats.totalCollectedPayments)}
        />
        <StatCard
          label="Pending Fees"
          value={formatCurrency(stats.pendingPaymentAmount)}
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Weekly Attendance (Last 7 Days)</h2>
          <div className="bar-chart">
            {weeklyAttendance.map((day) => {
              const heightPct = Math.round((day.count / maxAttendance) * 100);
              return (
                <div key={day.date} className="bar-column">
                  <span className="bar-count">{day.count}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ height: `${heightPct}%` }}
                      title={`${day.date}: ${day.count} check-ins`}
                    />
                  </div>
                  <span className="bar-label">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h2>Membership Status Distribution</h2>
          <div className="dist-list">
            {membershipDistribution.map((item) => {
              const pct = Math.round((item.count / totalDistCount) * 100);
              return (
                <div key={item.label} className="dist-row">
                  <div className="dist-row-header">
                    <span>{item.label}</span>
                    <strong>
                      {item.count} ({pct}%)
                    </strong>
                  </div>
                  <div className="dist-track">
                    <div
                      className={`dist-fill ${getDistColorClass(item.label)}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="mb-16">Expiring Within 7 Days</h2>
          <DataTable
            columns={[
              { key: "memberName", header: "Member" },
              { key: "planName", header: "Plan" },
              {
                key: "expiryDate",
                header: "Expiry Date",
                render: (row) => formatDate(row.expiryDate),
              },
              {
                key: "remainingDays",
                header: "Remaining",
                render: (row) => `${row.remainingDays} days`,
              },
            ]}
            rows={expiringMemberships}
            emptyMessage="No memberships expiring in the next 7 days."
          />
        </div>

        <div className="card">
          <h2 className="mb-16">Recent Check-Ins</h2>
          <DataTable
            columns={[
              {
                key: "member",
                header: "Member",
                render: (row) => row.memberId?.name || "Unknown",
              },
              { key: "attendanceDate", header: "Date" },
              {
                key: "checkInTime",
                header: "Time",
                render: (row) => formatTime(row.checkInTime),
              },
            ]}
            rows={recentAttendance}
            emptyMessage="No recent check-ins recorded."
          />
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="mb-16">Recent Registered Members</h2>
          <DataTable
            columns={[
              {
                key: "name",
                header: "Name",
                render: (row) => (
                  <Link to={`/admin/members/${row._id}`}>{row.name}</Link>
                ),
              },
              { key: "mobile", header: "Mobile" },
              {
                key: "status",
                header: "Status",
                render: (row) => (
                  <StatusLabel status={row.isActive ? "Active" : "Inactive"} />
                ),
              },
              {
                key: "createdAt",
                header: "Joined",
                render: (row) => formatDate(row.createdAt),
              },
            ]}
            rows={recentMembers}
            emptyMessage="No registered members yet."
          />
        </div>

        <div className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
            <h2 style={{ margin: 0 }}>Recent Membership Payments</h2>
            <Link to="/admin/memberships" className="btn btn-secondary btn-sm">
              Manage in Memberships
            </Link>
          </div>
          <DataTable
            columns={[
              {
                key: "member",
                header: "Member",
                render: (row) => row.memberId?.name || "Unknown",
              },
              {
                key: "plan",
                header: "Plan",
                render: (row) => row.membershipId?.planName || "-",
              },
              {
                key: "paid",
                header: "Paid / Fee",
                render: (row) => {
                  const paid =
                    typeof row.paidAmount === "number"
                      ? row.paidAmount
                      : row.status === "Paid"
                      ? row.amount
                      : 0;
                  return `${formatCurrency(paid)} / ${formatCurrency(row.amount)}`;
                },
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
