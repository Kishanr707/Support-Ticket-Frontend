import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { Ticket } from '../types/ticket';
import { getTicketTitle } from '../utils/format';

interface DeleteTicketDialogProps {
  ticket: Ticket | null;
  onClose: () => void;
  onDeleted: (ticket: Ticket) => void;
  onConflictOrForbidden: (message: string) => Promise<void> | void;
}

export function DeleteTicketDialog({
  ticket,
  onClose,
  onDeleted,
  onConflictOrForbidden,
}: DeleteTicketDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (ticket) {
      setNetworkError(null);
      setIsDeleting(false);
      inFlightRef.current = false;
      // Move keyboard focus into the dialog on open.
      const id = window.requestAnimationFrame(() => {
        cancelButtonRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [ticket]);

  useEffect(() => {
    if (!ticket) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !inFlightRef.current) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ticket, onClose]);

  if (!ticket) return null;

  const handleConfirmDelete = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsDeleting(true);
    setNetworkError(null);

    try {
      await api.deleteTicket(ticket.id, ticket.version);
      onDeleted(ticket);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409 || err.status === 403 || err.status === 404) {
          onClose();
          await onConflictOrForbidden(err.message);
          return;
        }
        // Network error (status === 0) or other error: keep dialog open for retry.
        setNetworkError(err.message);
      } else {
        setNetworkError('Unable to delete ticket. Check your connection and try again.');
      }
    } finally {
      inFlightRef.current = false;
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-ticket-title"
      aria-describedby="delete-ticket-desc"
    >
      <div
        className="fixed inset-0 bg-slate-900/40"
        onClick={() => {
          if (!isDeleting) onClose();
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="delete-ticket-title"
              className="text-base font-semibold text-slate-900"
            >
              Delete ticket #{ticket.id}?
            </h2>
            <p
              id="delete-ticket-desc"
              className="mt-1.5 text-sm leading-relaxed text-slate-600"
            >
              Delete this ticket? It will be removed from all lists. This can only be undone by an administrator.
            </p>
            <p className="mt-2 truncate rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
              {getTicketTitle(ticket.ticket_text)}
            </p>
          </div>
        </div>

        {networkError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{networkError}</span>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void handleConfirmDelete()}
            aria-label={`Confirm delete ticket #${ticket.id}`}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 whitespace-nowrap"
          >
            {isDeleting ? 'Deleting…' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
