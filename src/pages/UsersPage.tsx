import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Headphones,
  RefreshCw,
  Search,
  ShieldCheck,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { DirectoryEntry, ROLES, Role, UserDirectory } from '../types/ticket';

function RoleBadge({ role }: { role: Role }) {
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800 whitespace-nowrap shrink-0">
        <ShieldCheck className="h-3 w-3 text-blue-600" aria-hidden="true" />
        <span>admin</span>
      </span>
    );
  }
  if (role === 'agent') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0">
        <Headphones className="h-3 w-3 text-slate-600" aria-hidden="true" />
        <span>agent</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
      <UserIcon className="h-3 w-3 text-slate-400" aria-hidden="true" />
      <span>user</span>
    </span>
  );
}

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin';

  const [directory, setDirectory] = useState<UserDirectory>({
    admins: [],
    agents: [],
    users: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getDirectory();
      setDirectory(data);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to load user directory.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleRoleChange = async (target: DirectoryEntry, nextRole: Role) => {
    if (!isAdmin || updatingUserId !== null || target.role === nextRole) return;

    setUpdatingUserId(target.id);
    setNotice(null);

    try {
      await api.updateUserRole(target.id, nextRole);
      await loadDirectory();
      setNotice({
        type: 'success',
        message: `Updated ${target.name}'s role to ${nextRole}. They must log out and back in for the new role to take effect.`,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setNotice({ type: 'error', message: err.message });
      } else {
        setNotice({ type: 'error', message: 'Failed to update user role.' });
      }
    } finally {
      setUpdatingUserId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return directory.users;
    return directory.users.filter((u) => {
      const matchesName = u.name.toLowerCase().includes(q);
      const matchesEmail = u.email ? u.email.toLowerCase().includes(q) : false;
      const matchesId = String(u.id).includes(q);
      return matchesName || matchesEmail || matchesId;
    });
  }, [directory.users, searchQuery]);

  const renderRoleControl = (entry: DirectoryEntry) => {
    if (!isAdmin) return null;

    const isSelf = currentUser?.id === entry.id;
    const isUpdating = updatingUserId === entry.id;

    return (
      <div className="flex items-center gap-2 shrink-0">
        <select
          aria-label={`Role for ${entry.name}`}
          value={entry.role}
          disabled={isSelf || isUpdating || updatingUserId !== null}
          onChange={(e) => void handleRoleChange(entry, e.target.value as Role)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
        >
          {ROLES.map((roleOption) => (
            <option key={roleOption} value={roleOption}>
              {roleOption}
            </option>
          ))}
        </select>
        {isSelf && (
          <span className="text-xs text-slate-400 whitespace-nowrap">
            Own role locked
          </span>
        )}
        {isUpdating && (
          <span className="text-xs text-slate-500 whitespace-nowrap">Saving…</span>
        )}
      </div>
    );
  };

  const totalStaff = directory.admins.length + directory.agents.length;

  return (
    <AppShell
      title="Users"
      subtitle={
        isAdmin
          ? "View staff hierarchy and manage user roles. Role changes take effect on the user's next login."
          : 'Staff hierarchy and registered user directory.'
      }
      action={
        <button
          type="button"
          onClick={() => void loadDirectory()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-6">
        {notice && (
          <div
            role={notice.type === 'success' ? 'status' : 'alert'}
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
              notice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {notice.type === 'success' ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
            )}
            <span>{notice.message}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadDirectory()}
              className="shrink-0 font-medium text-red-900 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Box 1: Staff Hierarchy (Admins at root, Agents indented underneath with tree lines) */}
        <section
          aria-labelledby="staff-directory-heading"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h2
                id="staff-directory-heading"
                className="text-base font-semibold text-slate-900"
              >
                Staff
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Administrators and support agents overseeing ticket triage.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {totalStaff} {totalStaff === 1 ? 'member' : 'members'}
            </span>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="space-y-3" aria-busy="true" aria-label="Loading staff hierarchy">
                <div className="h-12 w-full animate-pulse rounded-lg bg-slate-100" />
                <div className="ml-8 h-12 w-5/6 animate-pulse rounded-lg bg-slate-100" />
                <div className="ml-8 h-12 w-5/6 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ) : totalStaff === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No staff accounts found.
              </div>
            ) : (
              <div>
                {/* Top tier: Admins */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-500">
                    Administrators ({directory.admins.length})
                  </p>
                  {directory.admins.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 px-4 py-3 text-xs text-slate-500">
                      No administrators listed.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {directory.admins.map((admin) => {
                        const isSelf = currentUser?.id === admin.id;
                        return (
                          <div
                            key={admin.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3"
                          >
                            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                              <span className="font-mono text-xs tabular-nums text-slate-400">
                                #{admin.id}
                              </span>
                              <span className="font-medium text-slate-900">
                                {admin.name}
                              </span>
                              {isSelf && (
                                <span className="text-xs text-slate-500">(You)</span>
                              )}
                              <RoleBadge role={admin.role} />
                              {isAdmin && admin.email && (
                                <>
                                  <span className="text-slate-300" aria-hidden="true">
                                    ·
                                  </span>
                                  <span className="text-xs text-slate-600">
                                    {admin.email}
                                  </span>
                                </>
                              )}
                            </div>

                            {renderRoleControl(admin)}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Connecting trunk line into Agents branch */}
                <div className="ml-6">
                  <div className="h-5 w-px bg-slate-300" aria-hidden="true" />
                  <div className="relative pl-6">
                    {/* Header branch for Agents tier */}
                    <div className="relative flex items-center pb-2">
                      <span
                        aria-hidden="true"
                        className={`absolute -left-6 top-0 w-px bg-slate-300 ${
                          directory.agents.length > 0 ? 'h-full' : 'h-1/2'
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -left-6 top-1/2 h-px w-4 bg-slate-300"
                      />
                      <p className="text-xs font-medium text-slate-500">
                        Support Agents ({directory.agents.length})
                      </p>
                    </div>

                    {directory.agents.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-200 px-4 py-3 text-xs text-slate-500">
                        No support agents assigned yet.
                      </div>
                    ) : (
                      <div>
                        {directory.agents.map((agent, idx) => {
                          const isLast = idx === directory.agents.length - 1;
                          const isSelf = currentUser?.id === agent.id;
                          return (
                            <div key={agent.id} className="relative py-1.5">
                              {/* Vertical line down the left of the branch */}
                              <span
                                aria-hidden="true"
                                className={`absolute -left-6 top-0 w-px bg-slate-300 ${
                                  isLast ? 'h-1/2' : 'h-full'
                                }`}
                              />
                              {/* Horizontal connector tick into agent node */}
                              <span
                                aria-hidden="true"
                                className="absolute -left-6 top-1/2 h-px w-6 bg-slate-300"
                              />

                              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 transition-colors hover:bg-slate-50/70">
                                <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                                  <span className="font-mono text-xs tabular-nums text-slate-400">
                                    #{agent.id}
                                  </span>
                                  <span className="font-medium text-slate-900">
                                    {agent.name}
                                  </span>
                                  {isSelf && (
                                    <span className="text-xs text-slate-500">(You)</span>
                                  )}
                                  <RoleBadge role={agent.role} />
                                  {isAdmin && agent.email && (
                                    <>
                                      <span className="text-slate-300" aria-hidden="true">
                                        ·
                                      </span>
                                      <span className="text-xs text-slate-600">
                                        {agent.email}
                                      </span>
                                    </>
                                  )}
                                </div>

                                {renderRoleControl(agent)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Box 2: General Users with search */}
        <section
          aria-labelledby="general-users-heading"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white"
        >
          <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="general-users-heading"
                className="text-base font-semibold text-slate-900"
              >
                General Users
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Requesters who submit support tickets.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isAdmin ? 'Search by name, email, or #id…' : 'Search by name or #id…'
                  }
                  aria-label="Search general users"
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                {filteredUsers.length} / {directory.users.length}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading general users">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 px-6 py-4">
                  <div className="h-4 w-1/4 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-8 w-28 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <Users className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                {directory.users.length === 0
                  ? 'No general users found'
                  : 'No matching users'}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {directory.users.length === 0
                  ? 'Registered standard users will appear here.'
                  : 'Try adjusting your search query.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-6 py-3 font-medium">ID</th>
                    <th className="px-6 py-3 font-medium">Name</th>
                    <th className="px-6 py-3 font-medium">Role</th>
                    {isAdmin && <th className="px-6 py-3 font-medium">Email</th>}
                    {isAdmin && <th className="px-6 py-3 font-medium">Change role</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredUsers.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          #{u.id}
                        </td>
                        <td className="px-6 py-3 font-medium text-slate-900 whitespace-nowrap">
                          <span>{u.name}</span>
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-slate-500">
                              (You)
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          <RoleBadge role={u.role} />
                        </td>
                        {isAdmin && (
                          <td className="px-6 py-3 text-slate-600 whitespace-nowrap">
                            {u.email ?? ''}
                          </td>
                        )}
                        {isAdmin && (
                          <td className="px-6 py-3 whitespace-nowrap">
                            {renderRoleControl(u)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
