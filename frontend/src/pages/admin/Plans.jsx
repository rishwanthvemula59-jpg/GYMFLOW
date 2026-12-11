import { useCallback, useEffect, useState } from "react";
import { apiRequest, formatCurrency } from "../../services/api";
import DataTable from "../../components/DataTable";
import SearchBar from "../../components/SearchBar";
import Pagination from "../../components/Pagination";
import StatusLabel from "../../components/StatusLabel";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function AdminPlans() {
  const [plans, setPlans] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState("plan_id");
  const [order, setOrder] = useState("asc");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  const [formState, setFormState] = useState({
    plan_name: "",
    duration_days: "",
    price: "",
    description: "",
    is_active: true,
  });

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        sortBy,
        order,
      });
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (minPrice !== "") params.set("minPrice", minPrice);
      if (maxPrice !== "") params.set("maxPrice", maxPrice);

      const res = await apiRequest(`/api/plans?${params.toString()}`);
      setPlans(res.data || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, minPrice, maxPrice, sortBy, order]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  function openAddModal() {
    setModalError("");
    setFormState({
      plan_name: "",
      duration_days: "30",
      price: "1000",
      description: "",
      is_active: true,
    });
    setShowAddModal(true);
  }

  function openEditModal(plan) {
    setModalError("");
    setFormState({
      plan_name: plan.plan_name,
      duration_days: String(plan.duration_days),
      price: String(plan.price),
      description: plan.description || "",
      is_active: plan.is_active === 1,
    });
    setEditingPlan(plan);
  }

  async function handleCreatePlan(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/plans", {
        method: "POST",
        body: JSON.stringify({
          plan_name: formState.plan_name,
          duration_days: Number(formState.duration_days),
          price: Number(formState.price),
          description: formState.description,
        }),
      });
      setShowAddModal(false);
      setFeedback(res.message);
      await loadPlans();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdatePlan(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/plans/${editingPlan.plan_id}`, {
        method: "PUT",
        body: JSON.stringify({
          plan_name: formState.plan_name,
          duration_days: Number(formState.duration_days),
          price: Number(formState.price),
          description: formState.description,
          is_active: formState.is_active,
        }),
      });
      setEditingPlan(null);
      setFeedback(res.message);
      await loadPlans();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeactivatePlan() {
    if (!confirmDeactivate) return;
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/plans/${confirmDeactivate.plan_id}`, {
        method: "DELETE",
      });
      setConfirmDeactivate(null);
      setFeedback(res.message);
      await loadPlans();
    } catch (err) {
      setError(err.message);
      setConfirmDeactivate(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Membership Plans (SQLite)</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Manage available gym plans stored in SQLite (gym.db). Updating prices does not alter
            previously purchased memberships.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          Add Plan
        </button>
      </div>

      {feedback ? <div className="alert alert-success">{feedback}</div> : null}
      <ErrorMessage message={error} />

      <div className="filter-bar">
        <div className="filter-item">
          <label>Search Plan</label>
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Plan name or description"
          />
        </div>
        <div className="filter-item small">
          <label>Status</label>
          <select
            className="form-control"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="filter-item small">
          <label>Min Price</label>
          <input
            type="number"
            className="form-control"
            value={minPrice}
            onChange={(e) => {
              setMinPrice(e.target.value);
              setPage(1);
            }}
            placeholder="0"
          />
        </div>
        <div className="filter-item small">
          <label>Max Price</label>
          <input
            type="number"
            className="form-control"
            value={maxPrice}
            onChange={(e) => {
              setMaxPrice(e.target.value);
              setPage(1);
            }}
            placeholder="10000"
          />
        </div>
        <div className="filter-item small">
          <label>Sort</label>
          <select
            className="form-control"
            value={`${sortBy}:${order}`}
            onChange={(e) => {
              const [f, o] = e.target.value.split(":");
              setSortBy(f);
              setOrder(o);
              setPage(1);
            }}
          >
            <option value="plan_id:asc">Default Order</option>
            <option value="price:asc">Price (Low to High)</option>
            <option value="price:desc">Price (High to Low)</option>
            <option value="duration_days:asc">Duration (Shortest)</option>
          </select>
        </div>
      </div>

      {loading ? (
        <Loading message="Loading membership plans..." />
      ) : (
        <>
          <DataTable
            rowKey={(row) => row.plan_id}
            columns={[
              { key: "plan_id", header: "Plan ID" },
              { key: "plan_name", header: "Plan Name" },
              {
                key: "duration_days",
                header: "Duration",
                render: (row) => `${row.duration_days} days`,
              },
              {
                key: "price",
                header: "Price",
                render: (row) => formatCurrency(row.price),
              },
              {
                key: "description",
                header: "Description",
                render: (row) => row.description || "-",
              },
              {
                key: "is_active",
                header: "Status",
                render: (row) => (
                  <StatusLabel status={row.is_active === 1 ? "Active" : "Inactive"} />
                ),
              },
              {
                key: "actions",
                header: "Actions",
                render: (row) => (
                  <div className="table-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openEditModal(row)}
                    >
                      Edit
                    </button>
                    {row.is_active === 1 ? (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => setConfirmDeactivate(row)}
                      >
                        Deactivate
                      </button>
                    ) : null}
                  </div>
                ),
              },
            ]}
            rows={plans}
            emptyMessage="No membership plans found."
          />

          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Add Plan Modal */}
      <Modal
        isOpen={showAddModal}
        title="Add Membership Plan"
        onClose={() => setShowAddModal(false)}
      >
        <ErrorMessage message={modalError} />
        <form onSubmit={handleCreatePlan}>
          <div className="form-group">
            <label className="form-label">Plan Name</label>
            <input
              type="text"
              className="form-control"
              value={formState.plan_name}
              onChange={(e) => setFormState({ ...formState, plan_name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Duration (Days)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={formState.duration_days}
              onChange={(e) => setFormState({ ...formState, duration_days: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Price (INR)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={formState.price}
              onChange={(e) => setFormState({ ...formState, price: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
            />
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowAddModal(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : "Create Plan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Plan Modal */}
      <Modal
        isOpen={Boolean(editingPlan)}
        title="Edit Membership Plan"
        onClose={() => setEditingPlan(null)}
      >
        <ErrorMessage message={modalError} />
        <form onSubmit={handleUpdatePlan}>
          <div className="form-group">
            <label className="form-label">Plan Name</label>
            <input
              type="text"
              className="form-control"
              value={formState.plan_name}
              onChange={(e) => setFormState({ ...formState, plan_name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Duration (Days)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={formState.duration_days}
              onChange={(e) => setFormState({ ...formState, duration_days: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Price (INR)</label>
            <input
              type="number"
              min="1"
              className="form-control"
              value={formState.price}
              onChange={(e) => setFormState({ ...formState, price: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="form-control"
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Status</label>
            <select
              className="form-control"
              value={formState.is_active ? "1" : "0"}
              onChange={(e) =>
                setFormState({ ...formState, is_active: e.target.value === "1" })
              }
            >
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </select>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditingPlan(null)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Updating..." : "Save Plan"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDeactivate)}
        title="Deactivate Plan"
        message={`Deactivate plan "${confirmDeactivate?.plan_name}"? Inactive plans cannot be assigned to new memberships.`}
        confirmLabel="Deactivate"
        loading={submitting}
        onConfirm={handleDeactivatePlan}
        onCancel={() => setConfirmDeactivate(null)}
      />
    </div>
  );
}
