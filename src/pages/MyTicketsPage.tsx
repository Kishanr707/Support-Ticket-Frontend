import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Inbox, RefreshCw, Search } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { AppShell } from '../components/AppShell';
import { Pagination } from '../components/Pagination';
import { PriorityBadge } from '../components/PriorityBadge';
import { TicketDetailDrawer } from '../components/TicketDetailDrawer';
import { Ticket } from '../types/ticket';
import {
  formatConfidence,
  formatLocalDateTime,
  getTicketTitle,
} from '../utils/format';

const PAGE_SIZE = 15;

export function MyTicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getMyTickets();
      setTickets(data);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Failed to load your tickets.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter(
      (t) =>
        t.ticket_text.toLowerCase().includes(q) ||
        String(t.id).includes(q)
    );
  }, [tickets, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  const pagedTickets = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredTickets.slice(start, start + PAGE_SIZE);
  }, [filteredTickets, page]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const renderStatusText = (ticket: Ticket) => {
    if (ticket.confirmed_priority) {
      return <span className="text-emerald-700">Confirmed</span>;
    }
    if (ticket.needs_human_review) {
      return <span className="text-amber-800">Pending review</span>;
    }
    return <span className="text-slate-600">Auto-accepted</span>;
  };

  return (
    <AppShell
      title="My Tickets"
      subtitle="Track tickets you have submitted and their priority status."
      action={
        <button
          type="button"
          onClick={() => void loadTickets()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your tickets by text or #id…"
              aria-label="Search your tickets"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <p className="font-mono text-xs tabular-nums text-slate-500">
            {filteredTickets.length} {filteredTickets.length === 1 ? 'ticket' : 'tickets'}
          </p>
        </div>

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
              onClick={() => void loadTickets()}
              className="shrink-0 font-medium text-red-900 underline hover:no-underline"
            >
              Retry
            </button>
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading tickets">
              {Array.from({ length: 5 }).map((_, idx) => (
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
              <Inbox className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">
                {tickets.length === 0 ? 'No tickets submitted yet' : 'No matching tickets'}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                {tickets.length === 0
                  ? 'Submit your first support ticket to see its predicted priority and review status here.'
                  : 'Try adjusting your search query.'}
              </p>
              {tickets.length === 0 && (
                <Link
                  to="/submit"
                  className="mt-5 inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
                >
                  Submit your first ticket
                </Link>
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
                      <th className="px-4 py-3 font-medium">Predicted</th>
                      <th className="px-4 py-3 font-medium">Confirmed</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {pagedTickets.map((ticket) => (
                      <tr
                        key={ticket.id}
                        onClick={() => setSelectedTicketId(ticket.id)}
                        className="cursor-pointer transition-colors hover:bg-slate-50"
                      >
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          #{ticket.id}
                        </td>
                        <td className="max-w-md px-4 py-3">
                          <p className="truncate font-medium text-slate-900">
                            {getTicketTitle(ticket.ticket_text)}
                          </p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <PriorityBadge priority={ticket.predicted_priority} />
                            <span className="font-mono text-xs tabular-nums text-slate-500">
                              {formatConfidence(ticket.confidence)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {ticket.confirmed_priority ? (
                            <PriorityBadge priority={ticket.confirmed_priority} />
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium whitespace-nowrap">
                          {renderStatusText(ticket)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          {formatLocalDateTime(ticket.created_at)}
                        </td>
                      </tr>
                    ))}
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
        onClose={() => setSelectedTicketId(null)}
        onTicketUpdated={loadTickets}
      />
    </AppShell>
  );
}
