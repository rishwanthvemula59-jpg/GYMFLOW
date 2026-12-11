import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getStoredUser, getToken } from "../services/api";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

export default function ProtectedRoute({ allowedRoles, title, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const token = getToken();
  const user = getStoredUser();

  if (!token || !user) {
    const redirectParam = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirectParam}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallbackPath = user.role === "admin" ? "/admin/dashboard" : "/member/dashboard";
    return <Navigate to={fallbackPath} replace />;
  }

  return (
    <div className="app-shell">
      <Sidebar role={user.role} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main-wrapper">
        <Navbar
          title={title || "GymFlow"}
          user={user}
          onToggleMenu={() => setSidebarOpen((prev) => !prev)}
        />
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
