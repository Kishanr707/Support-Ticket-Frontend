import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  ClipboardCheck,
  Inbox,
  Layers,
  LogOut,
  Menu,
  PlusCircle,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '../auth/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof PlusCircle;
  roles: Array<'user' | 'agent' | 'admin'>;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/submit',
    label: 'Submit Ticket',
    icon: PlusCircle,
    roles: ['user', 'agent', 'admin'],
  },
  {
    to: '/my-tickets',
    label: 'My Tickets',
    icon: Inbox,
    roles: ['user', 'agent', 'admin'],
  },
  {
    to: '/review',
    label: 'Review Queue',
    icon: ClipboardCheck,
    roles: ['agent', 'admin'],
  },
  {
    to: '/tickets',
    label: 'All Tickets',
    icon: Layers,
    roles: ['agent', 'admin'],
  },
  {
    to: '/assigned',
    label: 'Assigned to Me',
    icon: UserCheck,
    roles: ['agent', 'admin'],
  },
  {
    to: '/users',
    label: 'Users',
    icon: Users,
    roles: ['agent', 'admin'],
  },
];

interface AppShellProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({ title, subtitle, action, children }: AppShellProps) {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = user
    ? NAV_ITEMS.filter((item) => item.roles.includes(user.role))
    : [];

  const homePath = user ? getDefaultRouteForRole(user.role) : '/login';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <Link
            to={homePath}
            onClick={() => setMobileMenuOpen(false)}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            TriageDesk
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="space-y-1 px-3 py-4" aria-label="Primary navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {user && (
        <div className="border-t border-slate-200 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              <span>{user.email}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono text-slate-700">{user.role}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 w-64 max-w-xs border-r border-slate-200 bg-white">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-900 sm:text-lg">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-500 sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {action}
            {!action && user && (
              <Link
                to="/submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
              >
                <PlusCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>New Ticket</span>
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
