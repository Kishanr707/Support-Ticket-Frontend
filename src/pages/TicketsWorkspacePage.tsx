import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/AppShell';
import { DeleteTicketDialog } from '../components/DeleteTicketDialog';
import { Pagination } from '../components/Pagination';
import { PriorityBadge } from '../components/PriorityBadge';
import { TicketDetailDrawer } from '../components/TicketDetailDrawer';
import {
  DirectoryEntry,
  PRIORITIES,
  Priority,
  Ticket,
  UserDirectory,
} from '../types/ticket';
import {
  buildDirectoryMap,
  formatConfidence,
  formatLocalDateTime,
  getEffectivePriority,
  getTicketTitle,
} from '../utils/format';

const PAGE_SIZE = 15;

type ReviewFilter = 'all' | 'needs_review' | 'reviewed' | 'auto_accepted';
type AssignmentFilter = 'all' | 'assigned' | 'unassigned' | 'mine';

interface TicketsWorkspacePageProps {
  mode: 'all' | 'assigned';
}

export function TicketsWorkspacePage({ mode }: TicketsWorkspacePageProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [directory, setDirectory] = useState<UserDirectory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | Priority>('all');
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('all');
  const [page, setPage] = useState(1);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [ticketToDelete, setTicketToDelete] = useState<Ticket | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ticketPromise =
        mode === 'all' ? api.getAllTickets() : api.getAssignedTickets();
      const directoryPromise = api.getDirectory().catch(() => null);

      const [ticketRows, dirData] = await Promise.all([
        ticketPromise,
        directoryPromise,
      ]);
      setTickets(ticketRows);
      if (dirData) {
        setDirectory(dirData);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to load tickets.');
      }
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const usersMap = useMemo<Map<number, DirectoryEntry>>(
    () => buildDirectoryMap(directory),
    [directory]
  );

  const assignableUsers = useMemo<DirectoryEntry[]>(() => {
    if (!directory) return [];
    return [...directory.admins, ...directory.agents];
  }, [directory]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return tickets.filter((ticket) => {
      if (q) {
        const matchesText = ticket.ticket_text.toLowerCase().includes(q);
        const matchesId = String(ticket.id).includes(q);
        if (!matchesText && !matchesId) return false;
      }

      if (priorityFilter !== 'all') {
        const effective = getEffectivePriority(
          ticket.predicted_priority,
          ticket.confirmed_priority
        );
        if (effective !== priorityFilter && ticket.predicted_priority !== priorityFilter) {
          return false;
        }
      }

      if (reviewFilter === 'needs_review') {
        if (!ticket.needs_human_review || ticket.confirmed_priority !== null) {
          return false;
        }
      } else if (reviewFilter === 'reviewed') {
        if (ticket.confirmed_priority === null) {
          return false;
        }
      } else if (reviewFilter === 'auto_accepted') {
        if (ticket.needs_human_review || ticket.confirmed_priority !== null) {
          return false;
        }
      }

      if (mode === 'all' && assignmentFilter !== 'all') {
        if (assignmentFilter === 'assigned' && ticket.assigned_to === null) {
          return false;
        }
        if (assignmentFilter === 'unassigned' && ticket.assigned_to !== null) {
          return false;
        }
        if (
          assignmentFilter === 'mine' &&
          (!user || ticket.assigned_to !== user.id)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [tickets, searchQuery, priorityFilter, reviewFilter, assignmentFilter, mode, user]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, priorityFilter, reviewFilter, assignmentFilter, mode]);

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [filteredTickets.length, page]);

  const pagedTickets = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredTickets.slice(start, start + PAGE_SIZE);
  }, [filteredTickets, page]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const handleTicketDeleted = useCallback((deletedId: number) => {
    setTickets((prev) => prev.filter((t) => t.id !== deletedId));
    setTicketToDelete(null);
    setActionNotice({
      type: 'success',
      message: `Ticket #${deletedId} deleted.`,
    });
  }, []);

  const formatStaffCell = (assignedTo: number | null): string => {
    if (assignedTo === null) return 'Unassigned';
    const found = usersMap.get(assignedTo);
    if (found) return found.name;
    if (user && user.id === assignedTo) return 'Assigned to me';
    return `User #${assignedTo}`;
  };

  const formatRequesterCell = (userId: number | null): string => {
    if (userId === null) return 'Legacy';
    const found = usersMap.get(userId);
    if (found) return found.name;
    if (user && user.id === userId) return user.name;
    return `User #${userId}`;
  };

  const renderReviewState = (ticket: Ticket) => {
    if (ticket.confirmed_priority) {
      return <span className="text-emerald-700">Reviewed</span>;
    }
    if (ticket.needs_human_review) {
      return <span className="text-amber-800">Needs review</span>;
    }
    return <span className="text-slate-600">Auto-accepted</span>;
  };

  const title = mode === 'all' ? 'All Tickets' : 'Assigned to Me';
  const subtitle =
    mode === 'all'
      ? 'Search, filter, inspect, and manage every support ticket.'
      : 'Tickets currently assigned to your account.';
  const EmptyIcon = mode === 'all' ? Layers : UserCheck;

  return (
    <AppShell
      title={title}
      subtitle={subtitle}
      action={
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-4">
        {/* Search & Filters Bar */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ticket text or #id…"
              aria-label="Search tickets"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className={mode === 'all' ? 'md:col-span-2' : 'md:col-span-3'}>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as 'all' | Priority)
              }
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="all">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className={mode === 'all' ? 'md:col-span-3' : 'md:col-span-4'}>
            <select
              aria-label="Filter by review status"
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value as ReviewFilter)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="all">All review states</option>
              <option value="needs_review">Needs human review</option>
              <option value="reviewed">Reviewed</option>
              <option value="auto_accepted">Auto-accepted</option>
            </select>
          </div>

          {mode === 'all' && (
            <div className="md:col-span-2">
              <select
                aria-label="Filter by assignment"
                value={assignmentFilter}
                onChange={(e) =>
                  setAssignmentFilter(e.target.value as AssignmentFilter)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              >
                <option value="all">All assignees</option>
                <option value="assigned">Assigned</option>
                <option value="unassigned">Unassigned</option>
                <option value="mine">Assigned to me</option>
              </select>
            </div>
          )}
        </div>

        {actionNotice && (
          <div
            role={actionNotice.type === 'success' ? 'status' : 'alert'}
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
              actionNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            )}
            <span>{actionNotice.message}</span>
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
              onClick={() => void loadData()}
              className="shrink-0 font-medium text-red-900 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>Click any row to inspect details, confirm priority, or assign staff.</span>
          <span className="font-mono tabular-nums">
            {filteredTickets.length} {filteredTickets.length === 1 ? 'ticket' : 'tickets'}
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading tickets">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="h-4 w-2/5 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-20 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-28 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
              <EmptyIcon className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">
                {tickets.length === 0
                  ? mode === 'assigned'
                    ? 'No tickets assigned to you'
                    : 'No tickets found'
                  : 'No tickets match your filters'}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                {tickets.length === 0
                  ? mode === 'assigned'
                    ? 'Tickets assigned to you by an admin will appear here.'
                    : 'Submitted tickets will appear here as soon as users create them.'
                  : 'Try clearing one or more search or filter selections.'}
              </p>
              {tickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPriorityFilter('all');
                    setReviewFilter('all');
                    setAssignmentFilter('all');
                  }}
                  className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="px-4 py-3 font-medium">ID</th>
                      <th className="px-4 py-3 font-medium">Ticket</th>
                      <th className="px-4 py-3 font-medium">Priority</th>
                      <th className="px-4 py-3 font-medium">Review</th>
                      <th className="px-4 py-3 font-medium">Requester</th>
                      <th className="px-4 py-3 font-medium">Assignee</th>
                      <th className="px-4 py-3 text-right font-medium">Created</th>
                      {isAdmin && (
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pagedTickets.map((ticket) => {
                      const effectivePriority = getEffectivePriority(
                        ticket.predicted_priority,
                        ticket.confirmed_priority
                      );

                      return (
                        <tr
                          key={ticket.id}
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className="cursor-pointer transition-colors hover:bg-slate-50"
                        >
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                            #{ticket.id}
                          </td>
                          <td className="max-w-sm px-4 py-3">
                            <p className="truncate font-medium text-slate-900">
                              {getTicketTitle(ticket.ticket_text)}
                            </p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <PriorityBadge priority={effectivePriority} />
                              <span className="font-mono text-xs tabular-nums text-slate-500">
                                {formatConfidence(ticket.confidence)}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                            {renderReviewState(ticket)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                            {formatRequesterCell(ticket.user_id)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                            {formatStaffCell(ticket.assigned_to)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                            {formatLocalDateTime(ticket.created_at)}
                          </td>
                          {isAdmin && (
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActionNotice(null);
                                  setTicketToDelete(ticket);
                                }}
                                aria-label={`Delete ticket #${ticket.id}`}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                totalItems={filteredTickets.length}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>

      <TicketDetailDrawer
        ticket={selectedTicket}
        usersMap={usersMap}
        assignableUsers={assignableUsers}
        onClose={() => setSelectedTicketId(null)}
        onTicketUpdated={loadData}
        onTicketDeleted={handleTicketDeleted}
        onTicketDeleteError={(message) =>
          setActionNotice({ type: 'error', message })
        }
      />

      <DeleteTicketDialog
        ticket={ticketToDelete}
        onClose={() => setTicketToDelete(null)}
        onDeleted={(deleted) => handleTicketDeleted(deleted.id)}
        onConflictOrForbidden={async (message) => {
          setTicketToDelete(null);
          setActionNotice({ type: 'error', message });
          await loadData();
        }}
      />
    </AppShell>
  );
}
