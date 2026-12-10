import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { DashboardSkeleton } from '../components/SkeletonLoader';

const ROLE_LOGIN_PATHS = {
  customer: '/customer/login',
  employee: '/employee/login',
  admin: '/admin/login',
  owner: '/owner/login',
};

const ROLE_DASHBOARD_PATHS = {
  customer: '/customer/dashboard',
  employee: '/employee/dashboard',
  admin: '/admin/dashboard',
  owner: '/owner/dashboard',
};

export function ProtectedRoute({ allowedRole, children }) {
  const { profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#060D1A]">
        <DashboardSkeleton />
      </div>
    );
  }

  if (!profile) {
    return <Navigate to={ROLE_LOGIN_PATHS[allowedRole] || '/customer/login'} state={{ from: location }} replace />;
  }

  if (profile.role !== allowedRole) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#060D1A] p-6">
        <div className="nova-card max-w-md w-full p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            403 — Unauthorized Access
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Access Denied: Your current role (<span className="font-semibold capitalize">{profile.role}</span>)
            does not have permission to access the <span className="font-semibold capitalize">{allowedRole}</span>{' '}
            portal.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              to={ROLE_DASHBOARD_PATHS[profile.role] || '/'}
              className="nova-btn-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to My Dashboard
            </Link>
            <Link to="/" className="nova-btn-secondary">
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
