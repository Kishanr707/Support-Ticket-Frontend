import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Role } from '../types/ticket';
import { getDefaultRouteForRole, useAuth } from './AuthContext';
import { AppShell } from '../components/AppShell';

interface ProtectedRouteProps {
  allowedRoles: readonly Role[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const homeRoute = getDefaultRouteForRole(user.role);
    return (
      <AppShell title="Permission Denied">
        <div className="mx-auto max-w-lg rounded-lg border border-slate-200 bg-white p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700">
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                You don&apos;t have permission to view this page
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Your current account role (<span className="font-mono font-medium text-slate-800">{user.role}</span>) cannot access{' '}
                <span className="font-mono text-slate-800">{location.pathname}</span>.
              </p>
              <div className="mt-6">
                <Link
                  to={homeRoute}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap"
                >
                  Return to your workspace
                </Link>
              </div>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return <>{children}</>;
}
