import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Users } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { ROLES, Role, User } from '../types/ticket';

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to load users.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleRoleChange = async (targetUser: User, nextRole: Role) => {
    if (updatingUserId !== null) return;
    if (targetUser.role === nextRole) return;

    setUpdatingUserId(targetUser.id);
    setNotice(null);

    try {
      const updated = await api.updateUserRole(targetUser.id, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u.id === updated.id ? updated : u))
      );
      setNotice({
        type: 'success',
        message: `Updated ${updated.name}'s role to ${updated.role}. They must log out and back in for the new role to take effect.`,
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

  return (
    <AppShell
      title="Users"
      subtitle="Manage user roles. Role changes take effect on the user's next login."
      action={
        <button
          type="button"
          onClick={() => void loadUsers()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-4">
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
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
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
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadUsers()}
              className="shrink-0 font-medium text-red-900 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading users">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="h-4 w-1/4 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-8 w-28 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <Users className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">
                No users found
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Registered users will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3 font-medium">ID</th>
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {users.map((u) => {
                    const isSelf = currentUser?.id === u.id;
                    const isUpdating = updatingUserId === u.id;

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          #{u.id}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                          <span>{u.name}</span>
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-slate-500">
                              (You)
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {u.email}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={`Role for ${u.email}`}
                              value={u.role}
                              disabled={isSelf || isUpdating || updatingUserId !== null}
                              onChange={(e) =>
                                void handleRoleChange(u, e.target.value as Role)
                              }
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                            >
                              {ROLES.map((roleOption) => (
                                <option key={roleOption} value={roleOption}>
                                  {roleOption}
                                </option>
                              ))}
                            </select>
                            {isSelf && (
                              <span className="text-xs text-slate-400">
                                Own role locked
                              </span>
                            )}
                            {isUpdating && (
                              <span className="text-xs text-slate-500">Saving…</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
