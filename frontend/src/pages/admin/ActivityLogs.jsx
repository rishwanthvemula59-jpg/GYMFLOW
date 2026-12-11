import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../services/api";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function ActivityLogs() {
  const [logs, setLogs] = useState([]);
  const [limit, setLimit] = useState("100");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest(`/api/logs?limit=${limit}`);
      setLogs(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Activity Logs</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Server request history appended to <code>backend/logs/activity.log</code> via Express
            logger middleware.
          </p>
        </div>
        <div className="page-header-actions">
          <select
            className="form-control"
            style={{ width: "140px" }}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          >
            <option value="50">Last 50</option>
            <option value="100">Last 100</option>
            <option value="250">Last 250</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={loadLogs}>
            Refresh
          </button>
        </div>
      </div>

      <ErrorMessage message={error} />

      {loading ? (
        <Loading message="Reading activity logs..." />
      ) : logs.length === 0 ? (
        <div className="card">
          <p style={{ margin: 0 }}>No activity logs recorded yet.</p>
        </div>
      ) : (
        <div className="mono-box">{logs.join("\n")}</div>
      )}
    </div>
  );
}
