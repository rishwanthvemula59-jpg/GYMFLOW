import { useCallback, useEffect, useState } from "react";
import { apiRequest, formatTime } from "../../services/api";
import StatCard from "../../components/StatCard";
import DataTable from "../../components/DataTable";
import SearchBar from "../../components/SearchBar";
import Pagination from "../../components/Pagination";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

export default function AdminAttendance() {
  const [todayCount, setTodayCount] = useState(0);
  const [todayDate, setTodayDate] = useState("");
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
      });
      if (dateFilter) params.set("date", dateFilter);
      if (search.trim()) params.set("search", search.trim());

      const [todayRes, listRes] = await Promise.all([
        apiRequest("/api/attendance/today"),
        apiRequest(`/api/attendance?${params.toString()}`),
      ]);

      setTodayCount(todayRes.data?.count || 0);
      setTodayDate(todayRes.data?.date || "");
      setRecords(listRes.data || []);
      setTotal(listRes.total || 0);
      setTotalPages(listRes.totalPages || 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, dateFilter, search]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  const checkInOrigin =
    typeof window !== "undefined" ? `${window.location.origin}/check-in` : "/check-in";

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Gym Attendance</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Monitor daily check-ins recorded through the common QR attendance page.
          </p>
        </div>
      </div>

      <ErrorMessage message={error} />

      <div className="stats-grid">
        <StatCard
          label="Today's Attendance Count"
          value={todayCount}
          subtext={`Date: ${todayDate || "-"} (Asia/Kolkata)`}
        />
        <StatCard
          label="Common Check-In Route"
          value="/check-in"
          subtext={`Current URL: ${checkInOrigin}`}
        />
      </div>

      <div className="alert alert-info">
        <strong>QR Code Setup Note:</strong> Generate a single static QR code pointing to your
        reachable network URL (for example, <code>http://YOUR_LOCAL_IP:5173/check-in</code>). Do
        not encode <code>localhost</code> for mobile scanning.
      </div>

      <div className="filter-bar">
        <div className="filter-item">
          <label>Search Member</label>
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Member name or mobile"
          />
        </div>
        <div className="filter-item small">
          <label>Filter by Date</label>
          <input
            type="date"
            className="form-control"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {dateFilter || search ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setDateFilter("");
              setSearch("");
              setPage(1);
            }}
          >
            Clear Filters
          </button>
        ) : null}
      </div>

      {loading ? (
        <Loading message="Loading attendance records..." />
      ) : (
        <>
          <DataTable
            columns={[
              {
                key: "memberName",
                header: "Member Name",
                render: (row) => row.memberId?.name || "Unknown",
              },
              {
                key: "memberId",
                header: "Member ID",
                render: (row) =>
                  row.memberId?._id ? row.memberId._id.slice(-6).toUpperCase() : "-",
              },
              {
                key: "mobile",
                header: "Mobile",
                render: (row) => row.memberId?.mobile || "-",
              },
              { key: "attendanceDate", header: "Attendance Date" },
              {
                key: "checkInTime",
                header: "Check-In Time",
                render: (row) => formatTime(row.checkInTime),
              },
            ]}
            rows={records}
            emptyMessage="No attendance records match your filters."
          />

          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
