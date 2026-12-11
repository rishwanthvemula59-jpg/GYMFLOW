import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, formatCurrency, formatDate } from "../../services/api";
import StatCard from "../../components/StatCard";
import DataTable from "../../components/DataTable";
import SearchBar from "../../components/SearchBar";
import Pagination from "../../components/Pagination";
import StatusLabel from "../../components/StatusLabel";
import Modal from "../../components/Modal";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function AdminMemberships() {
  const [memberships, setMemberships] = useState([]);
  const [summary, setSummary] = useState({ totalCollected: 0, totalPending: 0 });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [showAssignModal, setShowAssignModal] = useState(false);
  const [renewTarget, setRenewTarget] = useState(null);
  const [paymentTarget, setPaymentTarget] = useState(null);

  const [membersList, setMembersList] = useState([]);
  const [plansList, setPlansList] = useState([]);

  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [startDate, setStartDate] = useState("");

  // Shared editable payment fields (Assign, Renew, Edit Payment)
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [referenceNumber, setReferenceNumber] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  const loadMemberships = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });
      if (search.trim()) params.set("search", search.trim());
      if (paymentFilter) params.set("paymentStatus", paymentFilter);
      if (statusFilter) params.set("status", statusFilter);

      const res = await apiRequest(`/api/memberships?${params.toString()}`);
      setMemberships(res.data || []);
      setSummary(res.summary || { totalCollected: 0, totalPending: 0 });
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, paymentFilter, statusFilter]);

  useEffect(() => {
    loadMemberships();
  }, [loadMemberships]);

  async function loadAssignOptions() {
    const [mRes, pRes] = await Promise.all([
      apiRequest("/api/members?status=active&limit=100"),
      apiRequest("/api/plans?status=active&limit=50"),
    ]);
    const activeMembers = mRes.data || [];
    const activePlans = pRes.data || [];
    setMembersList(activeMembers);
    setPlansList(activePlans);
    if (activeMembers.length > 0 && !selectedMemberId) {
      setSelectedMemberId(activeMembers[0]._id);
    }
    if (activePlans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(String(activePlans[0].plan_id));
    }
    return { activeMembers, activePlans };
  }

  async function openAssignModal() {
    setModalError("");
    try {
      await loadAssignOptions();
      setStartDate("");
      setPaidAmount("0");
      setPaymentMethod("UPI");
      setReferenceNumber("");
      setShowAssignModal(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function openRenewModal(membership) {
    setModalError("");
    try {
      await loadAssignOptions();
      setSelectedPlanId(String(membership.planId));
      setPaidAmount("0");
      setPaymentMethod("UPI");
      setReferenceNumber("");
      setRenewTarget(membership);
    } catch (err) {
      setError(err.message);
    }
  }

  function openEditPaymentModal(membership) {
    setModalError("");
    setPaidAmount(String(membership.paidAmount ?? 0));
    setPaymentMethod(membership.paymentMethod || "UPI");
    setReferenceNumber(membership.referenceNumber || "");
    setPaymentTarget(membership);
  }

  const selectedPlanObj = plansList.find(
    (p) => String(p.plan_id) === String(selectedPlanId)
  );
  const assignPlanPrice = selectedPlanObj ? Number(selectedPlanObj.price) : 0;
  const numericPaidInput = Math.max(0, Number(paidAmount) || 0);

  async function handleAssignSubmit(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/memberships", {
        method: "POST",
        body: JSON.stringify({
          memberId: selectedMemberId,
          planId: Number(selectedPlanId),
          startDate: startDate || undefined,
          paidAmount: Number(paidAmount) || 0,
          paymentMethod: numericPaidInput > 0 ? paymentMethod : null,
          referenceNumber,
        }),
      });
      setShowAssignModal(false);
      setFeedback(res.message);
      await loadMemberships();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRenewSubmit(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/memberships/${renewTarget._id}/renew`, {
        method: "POST",
        body: JSON.stringify({
          planId: Number(selectedPlanId),
          paidAmount: Number(paidAmount) || 0,
          paymentMethod: numericPaidInput > 0 ? paymentMethod : null,
          referenceNumber,
        }),
      });
      setRenewTarget(null);
      setFeedback(res.message);
      await loadMemberships();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdatePaymentSubmit(e) {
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
      await loadMemberships();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function renderPaymentInputs(totalFee) {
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
          <label className="form-label">Paid Amount (INR) — Editable</label>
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
                placeholder="e.g., UPI-12345 or Receipt #01"
              />
            </div>
          </>
        ) : null}
      </>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Memberships &amp; Payments</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Assign plans, track full or half payments, edit paid amounts, and monitor pending
            balances.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAssignModal}>
          Assign Membership
        </button>
      </div>

      {feedback ? <div className="alert alert-success">{feedback}</div> : null}
      <ErrorMessage message={error} />

      <div className="stats-grid">
        <StatCard
          label="Total Collected"
          value={formatCurrency(summary.totalCollected)}
          subtext="Includes full & partial payments received"
        />
        <StatCard
          label="Pending Balance"
          value={formatCurrency(summary.totalPending)}
          subtext="Remaining fees across pending & partial memberships"
        />
      </div>

      <div className="filter-bar">
        <div className="filter-item">
          <label>Search Member or Plan</label>
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Member name, mobile, or plan"
          />
        </div>
        <div className="filter-item small">
          <label>Payment Status</label>
          <select
            className="form-control"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="Pending">Pending</option>
            <option value="Partial">Partial</option>
            <option value="Paid">Paid</option>
          </select>
        </div>
        <div className="filter-item small">
          <label>Validity Status</label>
          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="Active">Active</option>
            <option value="Pending payment">Pending payment</option>
            <option value="Partial payment">Partial payment</option>
            <option value="Expired">Expired</option>
            <option value="Not started">Not started</option>
          </select>
        </div>
      </div>

      {loading ? (
        <Loading message="Loading memberships..." />
      ) : (
        <>
          <DataTable
            columns={[
              {
                key: "member",
                header: "Member",
                render: (row) =>
                  row.memberId ? (
                    <Link to={`/admin/members/${row.memberId._id}`}>
                      {row.memberId.name}
                    </Link>
                  ) : (
                    "Unknown"
                  ),
              },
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
                      color:
                        row.pendingAmount > 0 ? "var(--danger)" : "var(--success)",
                    }}
                  >
                    {formatCurrency(row.pendingAmount)}
                  </strong>
                ),
              },
              {
                key: "paymentStatus",
                header: "Payment",
                render: (row) => (
                  <div>
                    <StatusLabel status={row.paymentStatus} />
                    {row.paymentMethod ? (
                      <div className="text-small text-muted" style={{ marginTop: "3px" }}>
                        {row.paymentMethod}
                        {row.referenceNumber ? ` • ${row.referenceNumber}` : ""}
                      </div>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "dates",
                header: "Start – Expiry",
                render: (row) => (
                  <span className="text-small">
                    {formatDate(row.startDate)} – {formatDate(row.expiryDate)}
                  </span>
                ),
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
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openRenewModal(row)}
                    >
                      Renew
                    </button>
                  </div>
                ),
              },
            ]}
            rows={memberships}
            emptyMessage="No memberships found."
          />

          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Assign Membership Modal */}
      <Modal
        isOpen={showAssignModal}
        title="Assign Membership Plan"
        onClose={() => setShowAssignModal(false)}
      >
        <ErrorMessage message={modalError} />
        <form onSubmit={handleAssignSubmit}>
          <div className="form-group">
            <label className="form-label">Select Active Member</label>
            <select
              className="form-control"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              required
            >
              {membersList.map((m) => (
                <option key={m._id} value={m._id}>
                  {m.name} ({m.mobile})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Select Plan (SQLite)</label>
            <select
              className="form-control"
              value={selectedPlanId}
              onChange={(e) => {
                setSelectedPlanId(e.target.value);
                setPaidAmount("0");
              }}
              required
            >
              {plansList.map((p) => (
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

          {renderPaymentInputs(assignPlanPrice)}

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

      {/* Renew Membership Modal */}
      <Modal
        isOpen={Boolean(renewTarget)}
        title={`Renew Membership — ${renewTarget?.memberId?.name || ""}`}
        onClose={() => setRenewTarget(null)}
      >
        <ErrorMessage message={modalError} />
        <p className="text-small">
          {renewTarget?.status === "Active"
            ? `Current membership is active until ${formatDate(
                renewTarget.expiryDate
              )}. Renewal will start from that expiry date.`
            : "Current membership is expired or inactive. Renewal will start from today."}
        </p>
        <form onSubmit={handleRenewSubmit}>
          <div className="form-group">
            <label className="form-label">Renewal Plan</label>
            <select
              className="form-control"
              value={selectedPlanId}
              onChange={(e) => {
                setSelectedPlanId(e.target.value);
                setPaidAmount("0");
              }}
              required
            >
              {plansList.map((p) => (
                <option key={p.plan_id} value={p.plan_id}>
                  {p.plan_name} — {p.duration_days} days — {formatCurrency(p.price)}
                </option>
              ))}
            </select>
          </div>

          {renderPaymentInputs(assignPlanPrice)}

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRenewTarget(null)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Renewing..." : "Create Renewal"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Payment Modal (Supports Half / Partial / Editable / Full) */}
      <Modal
        isOpen={Boolean(paymentTarget)}
        title={`Edit Payment — ${paymentTarget?.memberId?.name || ""}`}
        onClose={() => setPaymentTarget(null)}
      >
        <ErrorMessage message={modalError} />
        {paymentTarget ? (
          <form onSubmit={handleUpdatePaymentSubmit}>
            <div className="detail-list mb-16">
              <div className="detail-item">
                <div className="detail-label">Plan</div>
                <div className="detail-value">{paymentTarget.planName}</div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Current Status</div>
                <div className="detail-value">
                  <StatusLabel status={paymentTarget.paymentStatus} />
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Currently Paid</div>
                <div className="detail-value">
                  {formatCurrency(paymentTarget.paidAmount)}
                </div>
              </div>
              <div className="detail-item">
                <div className="detail-label">Current Pending</div>
                <div className="detail-value">
                  {formatCurrency(paymentTarget.pendingAmount)}
                </div>
              </div>
            </div>

            {renderPaymentInputs(paymentTarget.price)}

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
