import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";

import AdminDashboard from "./pages/admin/Dashboard";
import AdminMembers from "./pages/admin/Members";
import AdminMemberDetails from "./pages/admin/MemberDetails";
import AdminPlans from "./pages/admin/Plans";
import AdminMemberships from "./pages/admin/Memberships";
import AdminAttendance from "./pages/admin/Attendance";
import AdminReports from "./pages/admin/Reports";
import ActivityLogs from "./pages/admin/ActivityLogs";
import AdminProfile from "./pages/admin/Profile";

import MemberDashboard from "./pages/member/Dashboard";
import MemberMembership from "./pages/member/Membership";
import CheckIn from "./pages/member/CheckIn";
import MemberAttendance from "./pages/member/Attendance";
import MemberProfile from "./pages/member/Profile";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* Admin Routes */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Admin Dashboard">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/members"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Member Management">
              <AdminMembers />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/members/:id"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Member Details">
              <AdminMemberDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/plans"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Membership Plans">
              <AdminPlans />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/memberships"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Memberships">
              <AdminMemberships />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/attendance"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Attendance Records">
              <AdminAttendance />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/payments"
          element={<Navigate to="/admin/memberships" replace />}
        />
        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Report Management">
              <AdminReports />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/logs"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="Activity Logs">
              <ActivityLogs />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/profile"
          element={
            <ProtectedRoute allowedRoles={["admin"]} title="My Profile">
              <AdminProfile />
            </ProtectedRoute>
          }
        />

        {/* Member Routes */}
        <Route
          path="/member/dashboard"
          element={
            <ProtectedRoute allowedRoles={["member"]} title="Member Dashboard">
              <MemberDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/member/membership"
          element={
            <ProtectedRoute allowedRoles={["member"]} title="My Membership">
              <MemberMembership />
            </ProtectedRoute>
          }
        />
        <Route
          path="/member/attendance"
          element={
            <ProtectedRoute allowedRoles={["member"]} title="Attendance History">
              <MemberAttendance />
            </ProtectedRoute>
          }
        />
        <Route
          path="/member/payments"
          element={<Navigate to="/member/membership" replace />}
        />
        <Route
          path="/member/profile"
          element={
            <ProtectedRoute allowedRoles={["member"]} title="My Profile">
              <MemberProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/check-in"
          element={
            <ProtectedRoute allowedRoles={["member"]} title="Daily QR Check-In">
              <CheckIn />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
