import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { LandingPage } from './pages/Landing/LandingPage';
import { RoleLoginPage } from './pages/Auth/RoleLoginPage';
import { EmailConfirmationPage } from './pages/Auth/EmailConfirmationPage';
import { CustomerSignupPage } from './pages/Customer/CustomerSignupPage';
import { CustomerDashboard } from './pages/Customer/CustomerDashboard';
import { EmployeeDashboard } from './pages/Employee/EmployeeDashboard';
import { AdminDashboard } from './pages/Admin/AdminDashboard';
import { OwnerDashboard } from './pages/Owner/OwnerDashboard';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />

      {/* Email verification is handled by Supabase. This page only confirms success
          and asks the customer to sign in manually. */}
      <Route path="/auth/confirmed" element={<EmailConfirmationPage />} />

      {/* Customer Routes */}
      <Route path="/customer/login" element={<RoleLoginPage role="customer" />} />
      <Route path="/customer/signup" element={<CustomerSignupPage />} />
      <Route
        path="/customer/dashboard"
        element={
          <ProtectedRoute allowedRole="customer">
            <CustomerDashboard />
          </ProtectedRoute>
        }
      />

      {/* Employee Routes (No public signup) */}
      <Route path="/employee/login" element={<RoleLoginPage role="employee" />} />
      <Route
        path="/employee/dashboard"
        element={
          <ProtectedRoute allowedRole="employee">
            <EmployeeDashboard />
          </ProtectedRoute>
        }
      />

      {/* Admin Routes (No public signup) */}
      <Route path="/admin/login" element={<RoleLoginPage role="admin" />} />
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedRoute allowedRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      {/* Owner Routes (No public signup) */}
      <Route path="/owner/login" element={<RoleLoginPage role="owner" />} />
      <Route
        path="/owner/dashboard"
        element={
          <ProtectedRoute allowedRole="owner">
            <OwnerDashboard />
          </ProtectedRoute>
        }
      />

      {/* Catch-all fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
