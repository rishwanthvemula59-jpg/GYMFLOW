import { useEffect, useState } from "react";
import { apiRequest, formatTime } from "../../services/api";
import StatCard from "../../components/StatCard";
import DataTable from "../../components/DataTable";
import Loading from "../../components/Loading";
import ErrorMessage from "../../components/ErrorMessage";

function getKolkataTodayParts() {
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [year, month, day] = todayStr.split("-").map(Number);
  return { todayStr, year, month, day };
}

export default function MemberAttendance() {
  const [records, setRecords] = useState([]);
  const [stats, setStats] = useState({
    currentStreak: 0,
    longestStreak: 0,
    totalVisits: 0,
    visitsThisMonth: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadAttendance() {
      try {
        const res = await apiRequest("/api/attendance/me");
        setRecords(res.data.records || []);
        setStats(res.data.stats || {});
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    loadAttendance();
  }, []);

  if (loading) return <Loading message="Loading attendance history..." />;
  if (error) return <ErrorMessage message={error} />;

  const { todayStr, year, month } = getKolkataTodayParts();
  const attendedSet = new Set(records.map((r) => r.attendanceDate));

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const firstDayWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1)));

  const calendarCells = [];
  for (let i = 0; i < firstDayWeekday; i += 1) {
    calendarCells.push({ empty: true, key: `empty-${i}` });
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const isFuture = dateStr > todayStr;
    const isToday = dateStr === todayStr;
    const isAttended = attendedSet.has(dateStr);
    calendarCells.push({
      empty: false,
      key: dateStr,
      day: d,
      dateStr,
      isFuture,
      isToday,
      isAttended,
    });
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Attendance History</h1>
          <p className="text-small" style={{ marginBottom: 0 }}>
            Track your gym visits, monthly calendar, and daily attendance streaks.
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard label="Total Visits" value={stats.totalVisits} />
        <StatCard label="Visits This Month" value={stats.visitsThisMonth} />
        <StatCard label="Current Streak" value={`${stats.currentStreak} days`} />
        <StatCard label="Longest Streak" value={`${stats.longestStreak} days`} />
      </div>

      <div className="card mb-24">
        <h2>{monthLabel} Calendar</h2>
        <p className="text-small">
          Green dates indicate recorded gym check-ins. Future dates remain neutral.
        </p>

        <div className="calendar-grid">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName) => (
            <div key={dayName} className="calendar-weekday">
              {dayName}
            </div>
          ))}
          {calendarCells.map((cell) => {
            if (cell.empty) {
              return <div key={cell.key} className="calendar-day empty" />;
            }
            const classes = [
              "calendar-day",
              cell.isAttended ? "attended" : "",
              cell.isFuture ? "future" : "",
              cell.isToday ? "today" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <div key={cell.key} className={classes} title={cell.dateStr}>
                {cell.day}
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <h2 className="mb-16">Check-In Log</h2>
        <DataTable
          columns={[
            { key: "attendanceDate", header: "Date" },
            {
              key: "checkInTime",
              header: "Check-In Time",
              render: (row) => formatTime(row.checkInTime),
            },
          ]}
          rows={records}
          emptyMessage="No attendance records yet."
        />
      </div>
    </div>
  );
}
