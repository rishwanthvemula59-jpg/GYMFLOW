import { NavLink, useNavigate } from "react-router-dom";
import { clearAuthSession } from "../services/api";

const ADMIN_LINKS = [
  { to: "/admin/dashboard", label: "Dashboard" },
  { to: "/admin/members", label: "Members" },
  { to: "/admin/plans", label: "Membership Plans" },
  { to: "/admin/memberships", label: "Memberships" },
  { to: "/admin/attendance", label: "Attendance" },
  { to: "/admin/reports", label: "Reports" },
  { to: "/admin/logs", label: "Activity Logs" },
  { to: "/admin/profile", label: "Profile" },
];

const MEMBER_LINKS = [
  { to: "/member/dashboard", label: "Dashboard" },
  { to: "/member/membership", label: "My Membership" },
  { to: "/check-in", label: "Mark Attendance" },
  { to: "/member/attendance", label: "Attendance History" },
  { to: "/member/profile", label: "My Profile" },
];

export default function Sidebar({ role, isOpen, onClose }) {
  const navigate = useNavigate();
  const links = role === "admin" ? ADMIN_LINKS : MEMBER_LINKS;

  function handleLogout() {
    clearAuthSession();
    navigate("/login");
  }

  return (
    <>
      <div
        className={`sidebar-overlay ${isOpen ? "open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`sidebar ${isOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <div className="sidebar-brand">GymFlow</div>
          <div className="sidebar-role">{role === "admin" ? "Admin Portal" : "Member Portal"}</div>
        </div>
        <nav className="sidebar-nav">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>
    </>
  );
}
