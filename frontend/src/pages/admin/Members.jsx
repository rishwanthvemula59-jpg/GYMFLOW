import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, formatDate } from "../../services/api";
import DataTable from "../../components/DataTable";
import SearchBar from "../../components/SearchBar";
import Pagination from "../../components/Pagination";
import StatusLabel from "../../components/StatusLabel";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function AdminMembers() {
  const [members, setMembers] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [order, setOrder] = useState("desc");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Add/Edit modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  const [formState, setFormState] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
  });

  const loadMembers = useCallback(async () => {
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

      const res = await apiRequest(`/api/members?${params.toString()}`);
      setMembers(res.data || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, sortBy, order]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  function openAddModal() {
    setModalError("");
    setFormState({ name: "", email: "", mobile: "", password: "" });
    setShowAddModal(true);
  }

  function openEditModal(member) {
    setModalError("");
    setFormState({
      name: member.name,
      email: member.email,
      mobile: member.mobile,
      password: "",
    });
    setEditingMember(member);
  }

  async function handleCreateMember(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest("/api/members", {
        method: "POST",
        body: JSON.stringify(formState),
      });
      setShowAddModal(false);
      setFeedback(res.message);
      await loadMembers();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateMember(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest(`/api/members/${editingMember._id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: formState.name,
          email: formState.email,
          mobile: formState.mobile,
        }),
      });
      setEditingMember(null);
      setFeedback(res.message);
      await loadMembers();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive() {
    if (!confirmTarget) return;
    setSubmitting(true);
    setError("");
    try {
      let res;
      if (confirmTarget.isActive) {
        res = await apiRequest(`/api/members/${confirmTarget._id}`, {
          method: "DELETE",
        });
      } else {
        res = await apiRequest(`/api/members/${confirmTarget._id}`, {
          method: "PUT",
          body: JSON.stringify({ isActive: true }),
        });
      }
      setConfirmTarget(null);
      setFeedback(res.message);
      await loadMembers();
    } catch (err) {
      setError(err.message);
      setConfirmTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Gym Members</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Add, search, update, and deactivate registered gym members.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          Add Member
        </button>
      </div>

      {feedback ? <div className="alert alert-success">{feedback}</div> : null}
      <ErrorMessage message={error} />

      <div className="filter-bar">
        <div className="filter-item">
          <label>Search Name or Mobile</label>
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by name, mobile, or email"
          />
        </div>
        <div className="filter-item small">
          <label>Account Status</label>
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
          <label>Sort By</label>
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
            <option value="createdAt:desc">Newest First</option>
            <option value="createdAt:asc">Oldest First</option>
            <option value="name:asc">Name (A-Z)</option>
            <option value="name:desc">Name (Z-A)</option>
          </select>
        </div>
      </div>

      {loading ? (
        <Loading message="Loading members..." />
      ) : (
        <>
          <DataTable
            columns={[
              {
                key: "_id",
                header: "Member ID",
                render: (row) => row._id.slice(-6).toUpperCase(),
              },
              { key: "name", header: "Full Name" },
              { key: "email", header: "Email" },
              { key: "mobile", header: "Mobile" },
              {
                key: "createdAt",
                header: "Joining Date",
                render: (row) => formatDate(row.createdAt),
              },
              {
                key: "isActive",
                header: "Status",
                render: (row) => (
                  <StatusLabel status={row.isActive ? "Active" : "Inactive"} />
                ),
              },
              {
                key: "actions",
                header: "Actions",
                render: (row) => (
                  <div className="table-actions">
                    <Link
                      to={`/admin/members/${row._id}`}
                      className="btn btn-secondary btn-sm"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openEditModal(row)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        row.isActive ? "btn-danger" : "btn-success"
                      }`}
                      onClick={() => setConfirmTarget(row)}
                    >
                      {row.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                  </div>
                ),
              },
            ]}
            rows={members}
            emptyMessage="No gym members match your search filters."
          />

          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Add Member Modal */}
      <Modal
        isOpen={showAddModal}
        title="Add New Gym Member"
        onClose={() => setShowAddModal(false)}
      >
        <ErrorMessage message={modalError} />
        <form onSubmit={handleCreateMember}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="form-control"
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-control"
              value={formState.email}
              onChange={(e) => setFormState({ ...formState, email: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Mobile Number (10 digits)</label>
            <input
              type="tel"
              className="form-control"
              maxLength={10}
              value={formState.mobile}
              onChange={(e) => setFormState({ ...formState, mobile: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Initial Password</label>
            <input
              type="password"
              className="form-control"
              value={formState.password}
              onChange={(e) => setFormState({ ...formState, password: e.target.value })}
              required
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
              {submitting ? "Creating..." : "Create Member"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Member Modal */}
      <Modal
        isOpen={Boolean(editingMember)}
        title="Edit Member Information"
        onClose={() => setEditingMember(null)}
      >
        <ErrorMessage message={modalError} />
        <form onSubmit={handleUpdateMember}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              type="text"
              className="form-control"
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-control"
              value={formState.email}
              onChange={(e) => setFormState({ ...formState, email: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label">Mobile Number (10 digits)</label>
            <input
              type="tel"
              className="form-control"
              maxLength={10}
              value={formState.mobile}
              onChange={(e) => setFormState({ ...formState, mobile: e.target.value })}
              required
            />
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setEditingMember(null)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deactivate / Reactivate Confirm */}
      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        title={confirmTarget?.isActive ? "Deactivate Member" : "Reactivate Member"}
        message={
          confirmTarget?.isActive
            ? `Are you sure you want to deactivate ${confirmTarget?.name}? Historical attendance and payment records will be preserved.`
            : `Reactivate account for ${confirmTarget?.name}?`
        }
        confirmLabel={confirmTarget?.isActive ? "Deactivate" : "Reactivate"}
        confirmVariant={confirmTarget?.isActive ? "btn-danger" : "btn-success"}
        loading={submitting}
        onConfirm={handleToggleActive}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
