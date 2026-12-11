import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { apiRequest, formatCurrency, formatDate, formatTime } from "../../services/api";
import DataTable from "../../components/DataTable";
import StatusLabel from "../../components/StatusLabel";
import Modal from "../../components/Modal";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function AdminMemberDetails() {
  const { id } = useParams();

  const [member, setMember] = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [payments, setPayments] = useState([]);
  const [plans, setPlans] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState(null);

  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [referenceNumber, setReferenceNumber] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  const loadAllDetails = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [memberRes, msRes, attRes, payRes, planRes] = await Promise.all([
        apiRequest(`/api/members/${id}`),
        apiRequest(`/api/memberships/member/${id}`),
        apiRequest(`/api/attendance?memberId=${id}&limit=10`),
        apiRequest(`/api/payments?memberId=${id}&limit=10`),
        apiRequest("/api/plans?status=active&limit=50"),
      ]);

      setMember(memberRes.data);
      setMemberships(msRes.data || []);
      setAttendance(attRes.data || []);
      setPayments(payRes.data || []);
      const activePlans = planRes.data || [];
      setPlans(activePlans);
      if (activePlans.length > 0) {
        setSelectedPlanId((prev) => prev || String(activePlans[0].plan_id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAllDetails();
  }, [loadAllDetails]);

  const selectedPlanObj = plans.find((p) => String(p.plan_id) === String(selectedPlanId));
  const assignPlanPrice = selectedPlanObj ? Number(selectedPlanObj.price) : 0;
  const numericPaidInput = Math.max(0, Number(paidAmount) || 0);

  function openAssignModal() {
    setModalError("");
    setStartDate("");
    setPaidAmount("0");
    setPaymentMethod("UPI");
    setReferenceNumber("");
    setShowAssignModal(true);
  }

  function openEditPaymentModal(membership) {
    setModalError("");
    setPaidAmount(String(membership.paidAmount ?? 0));
    setPaymentMethod(membership.paymentMethod || "UPI");
    setReferenceNumber(membership.referenceNumber || "");
    setPaymentTarget(membership);
  }

  async function handleAssignPlan(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/memberships", {
        method: "POST",
        body: JSON.stringify({
          memberId: id,
          planId: Number(selectedPlanId),
          startDate: startDate || undefined,
          paidAmount: Number(paidAmount) || 0,
          paymentMethod: numericPaidInput > 0 ? paymentMethod : null,
          referenceNumber,
        }),
      });
      setShowAssignModal(false);
      setFeedback(res.message);
      await loadAllDetails();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdatePayment(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/memberships/${paymentTarget._id}/payment`, {
        method: "PUT",
        body: JSON.stringify({
          paidAmount: Number(paidAmount) || 0,
          paymentMethod: numericPaidInput > 0 ? paymentMethod : null,
          referenceNumber,
        }),
      });
      setPaymentTarget(null);
      setFeedback(res.message);
      await loadAllDetails();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRenew(membershipId, defaultPlanId) {
    setError("");
    setFeedback("");
    try {
      const res = await apiRequest(`/api/memberships/${membershipId}/renew`, {
        method: "POST",
        body: JSON.stringify({ planId: defaultPlanId }),
      });
      setFeedback(res.message);
      await loadAllDetails();
    } catch (err) {
      setError(err.message);
    }
  }

  function renderPaymentFields(totalFee) {
    const pendingPreview = Math.max(0, totalFee - numericPaidInput);
    const halfAmount = Math.round(totalFee / 2);

    return (
      <>
        <div className="form-group">
          <label className="form-label">Quick Payment Options</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPaidAmount(String(halfAmount))}
            >
              Half Payment ({formatCurrency(halfAmount)})
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPaidAmount(String(totalFee))}
            >
              Full Payment ({formatCurrency(totalFee)})
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPaidAmount("0")}
            >
              Pending (₹0)
            </button>
          </div>
        </div>
        <div className="form-group">
          <label className="form-label">Paid Amount (INR)</label>
          <input
            type="number"
            min="0"
            max={totalFee}
            className="form-control"
            value={paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            required
          />
          <p className="text-small" style={{ marginTop: "6px", marginBottom: 0 }}>
            Total Fee: <strong>{formatCurrency(totalFee)}</strong> | Pending Balance:{" "}
            <strong
              style={{
                color: pendingPreview > 0 ? "var(--warning)" : "var(--success)",
              }}
            >
              {formatCurrency(pendingPreview)}
            </strong>
          </p>
        </div>
        {numericPaidInput > 0 ? (
          <>
            <div className="form-group">
              <label className="form-label">Payment Method</label>
              <select
                className="form-control"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                required
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Reference Number (Optional)</label>
              <input
                type="text"
                className="form-control"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
              />
            </div>
          </>
        ) : null}
      </>
    );
  }

  if (loading) return <Loading message="Loading member details..." />;
  if (error && !member) return <ErrorMessage message={error} />;

  const currentMembership =
    memberships.find((m) => m.status === "Active") ||
    memberships.find((m) => m.status === "Not started") ||
    memberships.find((m) => m.status === "Partial payment") ||
    memberships.find((m) => m.status === "Pending payment") ||
    memberships[0];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>{member?.name}</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Member profile, current membership, attendance history, and payments.
          </p>
        </div>
        <div className="page-header-actions">
          <Link to="/admin/members" className="btn btn-secondary">
            Back to Members
          </Link>
          {member?.isActive ? (
            <button type="button" className="btn btn-primary" onClick={openAssignModal}>
              Assign Plan
            </button>
          ) : null}
        </div>
      </div>

      {feedback ? <div className="alert alert-success">{feedback}</div> : null}
      <ErrorMessage message={error} />

      <div className="grid-2">
        <div className="card">
          <h2>Personal Information</h2>
          <div className="detail-list" style={{ marginTop: "12px" }}>
            <div className="detail-item">
              <div className="detail-label">Member ID</div>
              <div className="detail-value">{member?._id}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Account Status</div>
              <div className="detail-value">
                <StatusLabel status={member?.isActive ? "Active" : "Inactive"} />
              </div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Email</div>
              <div className="detail-value">{member?.email}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Mobile</div>
              <div className="detail-value">{member?.mobile}</div>
            </div>
            <div className="detail-item">
              <div className="detail-label">Joined On</div>
              <div className="detail-value">{formatDate(member?.createdAt)}</div>
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Current Membership</h2>
          {currentMembership ? (
            <div className="detail-list" style={{ marginTop: "12px" }}>
              <div className="detail-item">
                <div className="detail-label">Plan</div>
                <div className="detail-value">{currentMembership.planName}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Validity Status</div>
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
                <div className="detail-label">Remaining Days</div>
                <div className="detail-value">{currentMembership.remainingDays} days</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Payment</div>
                <div className="detail-value">
                  <StatusLabel status={currentMembership.paymentStatus} />
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Paid / Pending</div>
                <div className="detail-value">
                  {formatCurrency(currentMembership.paidAmount)} /{" "}
                  <span
                    style={{
                      color:
                        currentMembership.pendingAmount > 0 ? "var(--danger)" : "var(--success)",
                    }}
                  >
                    {formatCurrency(currentMembership.pendingAmount)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-muted">No membership assigned yet.</p>
          )}
        </div>
      </div>

      <div className="card mb-24">
        <h2 className="mb-16">Membership &amp; Payment History</h2>
        <DataTable
          columns={[
            { key: "planName", header: "Plan" },
            {
              key: "price",
              header: "Fee",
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
              key: "startDate",
              header: "Start Date",
              render: (row) => formatDate(row.startDate),
            },
            {
              key: "expiryDate",
              header: "Expiry Date",
              render: (row) => formatDate(row.expiryDate),
            },
            {
              key: "paymentStatus",
              header: "Payment",
              render: (row) => <StatusLabel status={row.paymentStatus} />,
            },
            {
              key: "status",
              header: "Validity",
              render: (row) => <StatusLabel status={row.status} />,
            },
            {
              key: "actions",
              header: "Actions",
              render: (row) => (
                <div className="table-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => openEditPaymentModal(row)}
                  >
                    Edit Payment
                  </button>
                  {member?.isActive ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleRenew(row._id, row.planId)}
                    >
                      Renew
                    </button>
                  ) : null}
                </div>
              ),
            },
          ]}
          rows={memberships}
          emptyMessage="No memberships found for this member."
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="mb-16">Recent Attendance</h2>
          <DataTable
            columns={[
              { key: "attendanceDate", header: "Date" },
              {
                key: "checkInTime",
                header: "Check-In Time",
                render: (row) => formatTime(row.checkInTime),
              },
            ]}
            rows={attendance}
            emptyMessage="No attendance records."
          />
        </div>

        <div className="card">
          <h2 className="mb-16">Payment Records</h2>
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
                render: (row) =>
                  `${formatCurrency(row.paidAmount)} / ${formatCurrency(row.pendingAmount)}`,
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
            rows={payments}
            emptyMessage="No payment records."
          />
        </div>
      </div>

      <Modal
        isOpen={showAssignModal}
        title={`Assign Plan to ${member?.name}`}
        onClose={() => setShowAssignModal(false)}
      >
        <ErrorMessage message={modalError} />
        <form onSubmit={handleAssignPlan}>
          <div className="form-group">
            <label className="form-label">Select Membership Plan (SQLite)</label>
            <select
              className="form-control"
              value={selectedPlanId}
              onChange={(e) => {
                setSelectedPlanId(e.target.value);
                setPaidAmount("0");
              }}
              required
            >
              {plans.map((p) => (
                <option key={p.plan_id} value={p.plan_id}>
                  {p.plan_name} — {p.duration_days} days — {formatCurrency(p.price)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Start Date (Optional, defaults to today)</label>
            <input
              type="date"
              className="form-control"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          {renderPaymentFields(assignPlanPrice)}
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowAssignModal(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Assigning..." : "Assign Membership"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(paymentTarget)}
        title={`Edit Payment — ${paymentTarget?.planName || ""}`}
        onClose={() => setPaymentTarget(null)}
      >
        <ErrorMessage message={modalError} />
        {paymentTarget ? (
          <form onSubmit={handleUpdatePayment}>
            {renderPaymentFields(paymentTarget.price)}
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPaymentTarget(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? "Saving..." : "Save Payment"}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
