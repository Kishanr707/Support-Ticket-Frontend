import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Trash2, X } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { useAuth } from '../auth/AuthContext';
import { DirectoryEntry, PRIORITIES, Priority, Ticket } from '../types/ticket';
import {
  canDeleteTicket,
  formatConfidence,
  formatLocalDateTime,
  getEffectivePriority,
} from '../utils/format';
import { DeleteTicketDialog } from './DeleteTicketDialog';
import { PriorityBadge } from './PriorityBadge';

interface TicketDetailDrawerProps {
  ticket: Ticket | null;
  usersMap?: Map<number, DirectoryEntry>;
  assignableUsers?: DirectoryEntry[];
  onClose: () => void;
  onTicketUpdated: () => Promise<void> | void;
  onTicketDeleted?: (ticketId: number) => void;
  onTicketDeleteError?: (message: string) => void;
}

export function TicketDetailDrawer({
  ticket,
  usersMap,
  assignableUsers = [],
  onClose,
  onTicketUpdated,
  onTicketDeleted,
  onTicketDeleteError,
}: TicketDetailDrawerProps) {
  const { user } = useAuth();
  const [selectedPriority, setSelectedPriority] = useState<Priority>('Medium');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [savingPriority, setSavingPriority] = useState(false);
  const [savingAssign, setSavingAssign] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (ticket) {
      setSelectedPriority(
        getEffectivePriority(ticket.predicted_priority, ticket.confirmed_priority)
      );
      setSelectedAgentId(ticket.assigned_to !== null ? String(ticket.assigned_to) : '');
      setFeedbackError(null);
      setFeedbackSuccess(null);
      setConfirmDeleteOpen(false);
    }
  }, [ticket]);

  if (!ticket) return null;

  const isStaff = user?.role === 'agent' || user?.role === 'admin';
  const isAdmin = user?.role === 'admin';
  const showDelete = canDeleteTicket(ticket, user);

  const formatUserLabel = (userId: number | null, isAssignment = false): string => {
    if (userId === null) {
      return isAssignment ? 'Unassigned' : 'Legacy ticket (no user)';
    }
    const found = usersMap?.get(userId);
    if (found) {
      return found.email ? `${found.name} (${found.email})` : found.name;
    }
    if (user && user.id === userId) {
      return isAssignment ? 'Assigned to me' : `${user.name} (You)`;
    }
    return `User #${userId}`;
  };

  const handleCorrectPriority = async () => {
    if (savingPriority) return;
    setSavingPriority(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await api.correctTicket(ticket.id, selectedPriority, ticket.version);
      setFeedbackSuccess(`Priority saved as ${selectedPriority}.`);
      await onTicketUpdated();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFeedbackError(
          'Someone else changed this ticket. Reloading the latest version.'
        );
        await onTicketUpdated();
      } else if (err instanceof ApiError) {
        setFeedbackError(err.message);
      } else {
        setFeedbackError('Failed to save priority.');
      }
    } finally {
      setSavingPriority(false);
    }
  };

  const handleAssignAgent = async () => {
    if (savingAssign) return;
    setSavingAssign(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    const agentId = selectedAgentId === '' ? null : Number(selectedAgentId);
    try {
      await api.assignTicket(ticket.id, agentId, ticket.version);
      setFeedbackSuccess(
        agentId === null ? 'Ticket unassigned.' : 'Ticket assignment updated.'
      );
      await onTicketUpdated();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFeedbackError(
          'Someone else changed this ticket. Reloading the latest version.'
        );
        await onTicketUpdated();
      } else if (err instanceof ApiError) {
        setFeedbackError(err.message);
      } else {
        setFeedbackError('Failed to update assignment.');
      }
    } finally {
      setSavingAssign(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-drawer-title"
    >
      <div className="fixed inset-0 bg-slate-900/30" onClick={onClose} />

      <div className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <h2
              id="ticket-drawer-title"
              className="font-mono text-base font-semibold tabular-nums text-slate-900"
            >
              Ticket #{ticket.id}
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              v{ticket.version}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            aria-label="Close ticket details"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
          {feedbackError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{feedbackError}</span>
            </div>
          )}

          {feedbackSuccess && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{feedbackSuccess}</span>
            </div>
          )}

          {/* Ticket message */}
          <div>
            <h3 className="text-xs font-medium text-slate-500">Ticket description</h3>
            <p className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-900">
              {ticket.ticket_text}
            </p>
          </div>

          {/* Metadata list */}
          <dl className="grid grid-cols-1 gap-x-6 gap-y-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Predicted priority</dt>
              <dd className="mt-1.5 flex items-center gap-2.5">
                <PriorityBadge priority={ticket.predicted_priority} />
                <span className="font-mono text-xs tabular-nums text-slate-600">
                  {formatConfidence(ticket.confidence)} confidence
                </span>
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Confirmed priority</dt>
              <dd className="mt-1.5">
                {ticket.confirmed_priority ? (
                  <PriorityBadge priority={ticket.confirmed_priority} />
                ) : (
                  <span className="text-sm text-slate-500">
                    {ticket.needs_human_review ? 'Awaiting human review' : 'Auto-accepted'}
                  </span>
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Submitted by</dt>
              <dd className="mt-1 text-sm text-slate-800">
                {formatUserLabel(ticket.user_id, false)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Assigned to</dt>
              <dd className="mt-1 text-sm text-slate-800">
                {formatUserLabel(ticket.assigned_to, true)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Created at</dt>
              <dd className="mt-1 font-mono text-xs tabular-nums text-slate-700">
                {formatLocalDateTime(ticket.created_at)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">Human review flag</dt>
              <dd className="mt-1 text-sm text-slate-800">
                {ticket.needs_human_review ? 'Flagged for review' : 'No review required'}
              </dd>
            </div>

            {ticket.corrected_by && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">Reviewed by</dt>
                <dd className="mt-1 text-sm text-slate-800">
                  <span>{ticket.corrected_by}</span>
                  {ticket.corrected_at && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono text-xs tabular-nums text-slate-500">
                        {formatLocalDateTime(ticket.corrected_at)}
                      </span>
                    </>
                  )}
                </dd>
              </div>
            )}
          </dl>

          {/* Staff priority review action */}
          {isStaff && (
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Confirm or correct priority
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Updates use optimistic locking (version {ticket.version}).
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {PRIORITIES.map((p) => {
                  const active = selectedPriority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setSelectedPriority(p)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={handleCorrectPriority}
                  disabled={savingPriority}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap"
                >
                  {savingPriority ? 'Saving priority…' : 'Save priority'}
                </button>
              </div>
            </div>
          )}

          {/* Admin assignment action */}
          {isAdmin && (
            <div className="border-t border-slate-200 pt-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Assign ticket
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Assign to an agent or admin, or leave unassigned.
              </p>

              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                <select
                  aria-label="Assign agent"
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="">Unassigned</option>
                  {assignableUsers.map((staff) => (
                    <option key={staff.id} value={String(staff.id)}>
                      {staff.name} ({staff.role})
                      {staff.email ? ` — ${staff.email}` : ''}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleAssignAgent}
                  disabled={savingAssign}
                  className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
                >
                  {savingAssign ? 'Updating…' : 'Apply assignment'}
                </button>
              </div>
            </div>
          )}

          {/* Delete ticket action */}
          {showDelete && (
            <div className="border-t border-slate-200 pt-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Delete ticket
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Removes this ticket from all active lists.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <DeleteTicketDialog
        ticket={confirmDeleteOpen ? ticket : null}
        onClose={() => setConfirmDeleteOpen(false)}
        onDeleted={(deleted) => {
          setConfirmDeleteOpen(false);
          onClose();
          if (onTicketDeleted) {
            onTicketDeleted(deleted.id);
          } else {
            void onTicketUpdated();
          }
        }}
        onConflictOrForbidden={async (message) => {
          setConfirmDeleteOpen(false);
          setFeedbackError(message);
          onTicketDeleteError?.(message);
          await onTicketUpdated();
        }}
      />
    </div>
  );
}
