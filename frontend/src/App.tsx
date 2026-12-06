import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider } from "./context/AppContext";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";

import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";

import { FarmerDashboard } from "./pages/farmer/FarmerDashboard";
import { BookSlotPage } from "./pages/farmer/BookSlotPage";
import { MyBookingsPage } from "./pages/farmer/MyBookingsPage";
import { LiveQueuePage } from "./pages/farmer/LiveQueuePage";
import { ProcurementTrackingPage } from "./pages/farmer/ProcurementTrackingPage";
import { PaymentsPage } from "./pages/farmer/PaymentsPage";
import { NotificationsPage } from "./pages/farmer/NotificationsPage";
import { ProfilePage } from "./pages/farmer/ProfilePage";

import { StaffDashboard } from "./pages/staff/StaffDashboard";
import { StaffBookingsPage } from "./pages/staff/StaffBookingsPage";
import { StaffCentreStatusPage } from "./pages/staff/StaffCentreStatusPage";
import { StaffReportsPage } from "./pages/staff/StaffReportsPage";

import { GovDashboard } from "./pages/government/GovDashboard";
import { GovCentresPage } from "./pages/government/GovCentresPage";
import { GovFarmersPage } from "./pages/government/GovFarmersPage";
import { GovAnalyticsPage } from "./pages/government/GovAnalyticsPage";
import { GovSyncPage } from "./pages/government/GovSyncPage";

import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { AdminCentresSlotsPage } from "./pages/admin/AdminCentresSlotsPage";
import { AdminCatalogPage } from "./pages/admin/AdminCatalogPage";
import { AdminSettingsPage } from "./pages/admin/AdminSettingsPage";
import { AdminAuditLogsPage } from "./pages/admin/AdminAuditLogsPage";

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Farmer Portal */}
            <Route
              path="/farmer"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <FarmerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/book"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <BookSlotPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/bookings"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <MyBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/queue"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <LiveQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/tracking"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <ProcurementTrackingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/payments"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <PaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/notifications"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/farmer/profile"
              element={
                <ProtectedRoute allowedRoles={["farmer"]}>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Centre Staff Portal */}
            <Route
              path="/staff"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin"]}>
                  <StaffDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/bookings"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin"]}>
                  <StaffBookingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/centre-status"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin"]}>
                  <StaffCentreStatusPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff/reports"
              element={
                <ProtectedRoute allowedRoles={["staff", "admin"]}>
                  <StaffReportsPage />
                </ProtectedRoute>
              }
            />

            {/* Government Officer Portal */}
            <Route
              path="/government"
              element={
                <ProtectedRoute allowedRoles={["officer", "admin"]}>
                  <GovDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/government/centres"
              element={
                <ProtectedRoute allowedRoles={["officer", "admin"]}>
                  <GovCentresPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/government/farmers"
              element={
                <ProtectedRoute allowedRoles={["officer", "admin"]}>
                  <GovFarmersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/government/analytics"
              element={
                <ProtectedRoute allowedRoles={["officer", "admin"]}>
                  <GovAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/government/sync"
              element={
                <ProtectedRoute allowedRoles={["officer", "admin"]}>
                  <GovSyncPage />
                </ProtectedRoute>
              }
            />

            {/* Super Admin Portal */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/centres"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminCentresSlotsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/catalog"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminCatalogPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminAuditLogsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </AppProvider>
  );
};

export default App;
