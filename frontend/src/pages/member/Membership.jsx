import { useEffect, useState } from "react";
import { apiRequest, formatCurrency, formatDate } from "../../services/api";
import DataTable from "../../components/DataTable";
import StatusLabel from "../../components/StatusLabel";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function MemberMembership() {
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMemberships() {
      try {
        const res = await apiRequest("/api/memberships/me");
        setMemberships(res.data || []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadMemberships();
  }, []);

  if (loading) return <Loading message="Loading membership details..." />;
  if (error) return <ErrorMessage message={error} />;

  const activeOrLatest =
    memberships.find((m) => m.status === "Active") ||
    memberships.find((m) => m.status === "Not started") ||
    memberships.find((m) => m.status === "Partial payment") ||
    memberships.find((m) => m.status === "Pending payment") ||
    memberships[0];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>My Membership</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            View your active plan validity, paid amount, pending balance, and membership history.
          </p>
        </div>
      </div>

      {activeOrLatest ? (
        <div className="card mb-24">
          <h2>Current / Latest Plan</h2>
          <div className="detail-list" style={{ marginTop: "12px" }}>
            <div className="detail-item">
              <div className="detail-label">Plan</div>
              <div className="detail-value">{activeOrLatest.planName}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Duration</div>
              <div className="detail-value">{activeOrLatest.durationDays} days</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Total Fee</div>
              <div className="detail-value">{formatCurrency(activeOrLatest.price)}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Paid Amount</div>
              <div className="detail-value">{formatCurrency(activeOrLatest.paidAmount)}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Pending Balance</div>
              <div
                className="detail-value"
                style={{
                  color:
                    activeOrLatest.pendingAmount > 0 ? "var(--danger)" : "var(--success)",
                }}
              >
                {formatCurrency(activeOrLatest.pendingAmount)}
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Payment Status</div>
              <div className="detail-value">
                <StatusLabel status={activeOrLatest.paymentStatus} />
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Start Date</div>
              <div className="detail-value">{formatDate(activeOrLatest.startDate)}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Expiry Date</div>
              <div className="detail-value">{formatDate(activeOrLatest.expiryDate)}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Validity Status</div>
              <div className="detail-value">
                <StatusLabel status={activeOrLatest.status} />
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Remaining Days</div>
              <div className="detail-value">{activeOrLatest.remainingDays} days</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Payment Method</div>
              <div className="detail-value">{activeOrLatest.paymentMethod || "-"}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Payment Date</div>
              <div className="detail-value">
                {activeOrLatest.paymentDate ? formatDate(activeOrLatest.paymentDate) : "-"}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="card">
        <h2 className="mb-16">Membership &amp; Payment History</h2>
        <DataTable
          columns={[
            { key: "planName", header: "Plan" },
            {
              key: "price",
              header: "Total Fee",
              render: (row) => formatCurrency(row.price),
            },
            {
              key: "paidAmount",
              header: "Paid",
              render: (row) => formatCurrency(row.paidAmount),
            },
            {
              key: "pendingAmount",
              header: "Pending",
              render: (row) => (
                <strong
                  style={{
                    color: row.pendingAmount > 0 ? "var(--danger)" : "var(--success)",
                  }}
                >
                  {formatCurrency(row.pendingAmount)}
                </strong>
              ),
            },
            {
              key: "paymentMethod",
              header: "Method",
              render: (row) => row.paymentMethod || "-",
            },
            {
              key: "paymentStatus",
              header: "Payment",
              render: (row) => <StatusLabel status={row.paymentStatus} />,
            },
            {
              key: "dates",
              header: "Start – Expiry",
              render: (row) => `${formatDate(row.startDate)} – ${formatDate(row.expiryDate)}`,
            },
            {
              key: "status",
              header: "Validity",
              render: (row) => <StatusLabel status={row.status} />,
            },
          ]}
          rows={memberships}
          emptyMessage="You do not have any membership records yet."
        />
      </div>
    </div>
  );
}
