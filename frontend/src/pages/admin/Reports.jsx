import { useCallback, useEffect, useState } from "react";
import { apiRequest, downloadReportFile, formatDateTime } from "../../services/api";
import DataTable from "../../components/DataTable";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export default function AdminReports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Generate form state
  const [reportType, setReportType] = useState("attendance");
  const [reportFormat, setReportFormat] = useState("txt");
  const [reportDate, setReportDate] = useState("");
  const [customFilename, setCustomFilename] = useState("");
  const [generating, setGenerating] = useState(false);

  // View, Rename, Delete modals
  const [viewingReport, setViewingReport] = useState(null);
  const [renamingReport, setRenamingReport] = useState(null);
  const [newFilename, setNewFilename] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [modalError, setModalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest("/api/reports");
      setReports(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleGenerateReport(e) {
    e.preventDefault();
    setError("");
    setFeedback("");
    setGenerating(true);
    try {
      const res = await apiRequest("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          type: reportType,
          format: reportFormat,
          date: reportDate || undefined,
          filename: customFilename.trim() || undefined,
        }),
      });
      setCustomFilename("");
      setFeedback(`Report generated: ${res.data.filename}`);
      await loadReports();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleViewReport(filename) {
    setError("");
    try {
      const res = await apiRequest(`/api/reports/${encodeURIComponent(filename)}`);
      setViewingReport(res.data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDownload(filename) {
    setError("");
    try {
      await downloadReportFile(filename);
    } catch (err) {
      setError(err.message);
    }
  }

  function openRenameModal(report) {
    setModalError("");
    setNewFilename(report.filename);
    setRenamingReport(report);
  }

  async function handleRenameSubmit(e) {
    e.preventDefault();
    setModalError("");
    setSubmitting(true);
    try {
      const res = await apiRequest(
        `/api/reports/${encodeURIComponent(renamingReport.filename)}`,
        {
          method: "PUT",
          body: JSON.stringify({ newFilename: newFilename.trim() }),
        }
      );
      setRenamingReport(null);
      setFeedback(res.message);
      await loadReports();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await apiRequest(
        `/api/reports/${encodeURIComponent(deleteTarget.filename)}`,
        { method: "DELETE" }
      );
      setDeleteTarget(null);
      setFeedback(res.message);
      await loadReports();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Report Management (Node.js File System)</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Generate, view, rename, download, and delete .txt or .csv reports stored in{" "}
            <code>backend/reports/</code>.
          </p>
        </div>
      </div>

      {feedback ? <div className="alert alert-success">{feedback}</div> : null}
      <ErrorMessage message={error} />

      <div className="card mb-24">
        <h2 className="mb-16">Generate New Report</h2>
        <form onSubmit={handleGenerateReport} className="filter-bar" style={{ padding: 0, border: "none", marginBottom: 0 }}>
          <div className="filter-item small">
            <label>Report Type</label>
            <select
              className="form-control"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="attendance">Attendance Report</option>
              <option value="member">Member Report</option>
              <option value="payment">Payment Report</option>
              <option value="membership">Membership Report</option>
            </select>
          </div>
          <div className="filter-item small">
            <label>Format</label>
            <select
              className="form-control"
              value={reportFormat}
              onChange={(e) => setReportFormat(e.target.value)}
            >
              <option value="txt">Plain Text (.txt)</option>
              <option value="csv">CSV (.csv)</option>
            </select>
          </div>
          {reportType === "attendance" ? (
            <div className="filter-item small">
              <label>Date (Optional)</label>
              <input
                type="date"
                className="form-control"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
              />
            </div>
          ) : null}
          <div className="filter-item">
            <label>Custom Filename (Optional, e.g., daily_report.txt)</label>
            <input
              type="text"
              className="form-control"
              value={customFilename}
              onChange={(e) => setCustomFilename(e.target.value)}
              placeholder="Leave blank for automatic name"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={generating}>
            {generating ? "Generating..." : "Generate Report"}
          </button>
        </form>
      </div>

      {loading ? (
        <Loading message="Reading report files..." />
      ) : (
        <DataTable
          rowKey={(row) => row.filename}
          columns={[
            { key: "filename", header: "Report Name" },
            { key: "type", header: "Report Type" },
            {
              key: "size",
              header: "File Size",
              render: (row) => formatFileSize(row.size),
            },
            {
              key: "modifiedAt",
              header: "Modified Date",
              render: (row) => formatDateTime(row.modifiedAt),
            },
            {
              key: "actions",
              header: "Actions",
              render: (row) => (
                <div className="table-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleViewReport(row.filename)}
                  >
                    View
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleDownload(row.filename)}
                  >
                    Download
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openRenameModal(row)}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setDeleteTarget(row)}
                  >
                    Delete
                  </button>
                </div>
              ),
            },
          ]}
          rows={reports}
          emptyMessage="No generated reports yet. Use the form above to generate one."
        />
      )}

      {/* View Report Modal */}
      <Modal
        isOpen={Boolean(viewingReport)}
        title={viewingReport ? `Report: ${viewingReport.filename}` : "Report"}
        wide
        onClose={() => setViewingReport(null)}
      >
        <div className="mono-box">{viewingReport?.content}</div>
      </Modal>

      {/* Rename Modal */}
      <Modal
        isOpen={Boolean(renamingReport)}
        title="Rename Report File"
        onClose={() => setRenamingReport(null)}
      >
        <ErrorMessage message={modalError} />
        <form onSubmit={handleRenameSubmit}>
          <div className="form-group">
            <label className="form-label">New Filename (.txt or .csv)</label>
            <input
              type="text"
              className="form-control"
              value={newFilename}
              onChange={(e) => setNewFilename(e.target.value)}
              required
            />
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setRenamingReport(null)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Renaming..." : "Rename"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Report"
        message={`Permanently delete "${deleteTarget?.filename}" from backend/reports/?`}
        confirmLabel="Delete"
        loading={submitting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
