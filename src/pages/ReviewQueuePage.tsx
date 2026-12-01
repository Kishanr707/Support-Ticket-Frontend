import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
} from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { AppShell } from '../components/AppShell';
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
} from '../utils/format';

const PAGE_SIZE = 10;

export function ReviewQueuePage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [directory, setDirectory] = useState<UserDirectory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'conflict' | 'error';
    message: string;
  } | null>(null);
  const [savingTicketId, setSavingTicketId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, dirData] = await Promise.all([
        api.getReviewQueue(),
        api.getDirectory().catch(() => null),
      ]);
      setTickets(data);
      if (dirData) {
        setDirectory(dirData);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to load the review queue.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(tickets.length / PAGE_SIZE));
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [tickets.length, page]);

  const pagedTickets = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return tickets.slice(start, start + PAGE_SIZE);
  }, [tickets, page]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const usersMap = useMemo<Map<number, DirectoryEntry>>(
    () => buildDirectoryMap(directory),
    [directory]
  );

  const assignableUsers = useMemo<DirectoryEntry[]>(() => {
    if (!directory) return [];
    return [...directory.admins, ...directory.agents];
  }, [directory]);

  const formatRequester = (userId: number | null): string => {
    if (userId === null) return 'Legacy ticket';
    return usersMap.get(userId)?.name ?? `User #${userId}`;
  };

  const handleQuickResolve = async (ticket: Ticket, priority: Priority) => {
    if (savingTicketId !== null) return;
    setSavingTicketId(ticket.id);
    setActionNotice(null);

    try {
      await api.correctTicket(ticket.id, priority, ticket.version);
      setActionNotice({
        type: 'success',
        message: `Ticket #${ticket.id} resolved as ${priority}.`,
      });
      await loadQueue();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setActionNotice({
          type: 'conflict',
          message:
            'Someone else changed this ticket. Reloading the latest version.',
        });
        await loadQueue();
      } else if (err instanceof ApiError) {
        setActionNotice({
          type: 'error',
          message: err.message,
        });
      } else {
        setActionNotice({
          type: 'error',
          message: 'Failed to save priority.',
        });
      }
    } finally {
      setSavingTicketId(null);
    }
  };

  return (
    <AppShell
      title="Review Queue"
      subtitle="Low-confidence predictions awaiting confirmation or correction."
      action={
        <button
          type="button"
          onClick={() => void loadQueue()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-4">
        {actionNotice && (
          <div
            role={actionNotice.type === 'success' ? 'status' : 'alert'}
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${
              actionNotice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : actionNotice.type === 'conflict'
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertTriangle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  actionNotice.type === 'conflict' ? 'text-amber-700' : 'text-red-600'
                }`}
                aria-hidden="true"
              />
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
              onClick={() => void loadQueue()}
              className="shrink-0 font-medium text-red-900 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-600">
            Click <span className="font-medium text-slate-900">Confirm</span> to accept the predicted priority, or select a corrected priority in one click.
          </p>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {tickets.length} pending
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading review queue">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-3 p-5">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
                  <div className="h-8 w-96 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : tickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
              <ClipboardCheck className="h-8 w-8 text-emerald-600" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">
                Review queue is clear
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                All flagged low-confidence predictions have been confirmed or corrected.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-200">
                {pagedTickets.map((ticket) => {
                  const isSaving = savingTicketId === ticket.id;
                  const otherPriorities = PRIORITIES.filter(
                    (p) => p !== ticket.predicted_priority
                  );

                  return (
                    <div key={ticket.id} className="p-5 transition-colors hover:bg-slate-50/60">
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold tabular-nums text-slate-800">
                              #{ticket.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              v{ticket.version}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRequester(ticket.user_id)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatLocalDateTime(ticket.created_at)}
                            </span>
                          </div>

                          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-900">
                            {ticket.ticket_text}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <span className="text-xs font-medium text-slate-500">
                              Predicted:
                            </span>
                            <PriorityBadge priority={ticket.predicted_priority} />
                            <span className="font-mono text-xs font-medium tabular-nums text-slate-700">
                              {formatConfidence(ticket.confidence)} confidence
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedTicketId(ticket.id)}
                              className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
                            >
                              Details
                            </button>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col gap-2 lg:items-end">
                          <button
                            type="button"
                            disabled={savingTicketId !== null}
                            onClick={() =>
                              void handleQuickResolve(ticket, ticket.predicted_priority)
                            }
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {isSaving
                                ? 'Saving…'
                                : `Confirm ${ticket.predicted_priority}`}
                            </span>
                          </button>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="mr-1 text-xs text-slate-500">Correct:</span>
                            {otherPriorities.map((p) => (
                              <button
                                key={p}
                                type="button"
                                disabled={savingTicketId !== null}
                                onClick={() => void handleQuickResolve(ticket, p)}
                                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                              >
                                {p}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                totalItems={tickets.length}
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
        onTicketUpdated={loadQueue}
        onTicketDeleted={(deletedId) => {
          setTickets((prev) => prev.filter((t) => t.id !== deletedId));
          setActionNotice({
            type: 'success',
            message: `Ticket #${deletedId} deleted.`,
          });
        }}
        onTicketDeleteError={(message) =>
          setActionNotice({ type: 'error', message })
        }
      />
    </AppShell>
  );
}
