import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ArrowRight } from 'lucide-react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import { AppShell } from '../components/AppShell';
import { PriorityBadge } from '../components/PriorityBadge';
import { PredictResponse } from '../types/ticket';
import { formatConfidence } from '../utils/format';

export function SubmitTicketPage() {
  const [ticketText, setTicketText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);

  // Synchronous double-click guard and persistent idempotency key for retries.
  const inFlightRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const lastTextRef = useRef<string | null>(null);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTicketText(e.target.value);
    if (error) setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current) return;

    const trimmed = ticketText.trim();
    if (trimmed.length === 0) {
      setError('Describe the issue before submitting your ticket.');
      return;
    }

          if (!idempotencyKeyRef.current || lastTextRef.current !== trimmed) {
      idempotencyKeyRef.current = crypto.randomUUID();
      lastTextRef.current = trimmed;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setError(null);

    try {
      const prediction = await api.predict(trimmed, idempotencyKeyRef.current);
      setResult(prediction);
      // Clear idempotency key only after a successful creation so a new ticket gets a fresh key.
      idempotencyKeyRef.current = null;
    } catch (err) {
      // Keep idempotencyKeyRef.current intact so retrying reuses the exact same key.
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Could not submit ticket. Please retry.');
      }
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  };

    const handleReset = () => {
    setTicketText('');
    setResult(null);
    setError(null);
    idempotencyKeyRef.current = null;
    lastTextRef.current = null;
  };

  const confidencePercent = result
    ? Math.round(Math.max(0, Math.min(1, result.confidence)) * 100)
    : 0;

  return (
    <AppShell
      title="Submit Ticket"
      subtitle="Describe your issue in plain text. Priority is predicted automatically."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              New support request
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Include symptoms, affected systems, and any error messages to help classify severity accurately.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="ticket-text"
                  className="block text-sm font-medium text-slate-800"
                >
                  Issue details
                </label>
                <textarea
                  id="ticket-text"
                  name="ticket_text"
                  rows={7}
                  value={ticketText}
                  onChange={handleTextChange}
                  disabled={isSubmitting}
                  placeholder="Example: Production checkout returns HTTP 502 for all European users after the latest payment gateway deploy..."
                  className="mt-1.5 block w-full resize-y rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
                />
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                  <span>Minimum 1 character required</span>
                  <span className="font-mono tabular-nums">
                    {ticketText.trim().length} chars
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || ticketText.trim().length === 0}
                  className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 whitespace-nowrap"
                >
                  {isSubmitting ? 'Submitting…' : 'Submit ticket'}
                </button>

                {result && (
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={isSubmitting}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                  >
                    Submit another ticket
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        <div className="lg:col-span-5">
          {result ? (
            <div
              aria-live="polite"
              className="rounded-xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div className="flex items-center gap-2 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900">
                    Ticket submitted
                  </h2>
                </div>
                <span className="font-mono text-xs font-medium tabular-nums text-slate-500">
                  Ticket #{result.ticket_id}
                </span>
              </div>

              <div className="mt-5 space-y-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">Predicted priority</p>
                  <div className="mt-2 flex items-center justify-between gap-4">
                    <PriorityBadge priority={result.priority} />
                    <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                      {formatConfidence(result.confidence)} confidence
                    </span>
                  </div>
                  <div
                    className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-valuenow={confidencePercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Prediction confidence"
                  >
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-200"
                      style={{ width: `${confidencePercent}%` }}
                    />
                  </div>
                </div>

                {result.needs_human_review ? (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <div>
                      <p className="font-medium">Flagged for human review</p>
                      <p className="mt-1 text-xs leading-relaxed text-amber-800">
                        Confidence fell below the auto-accept threshold. A support agent will verify and confirm this priority.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
                    Confidence meets the automatic triage threshold. Your ticket has entered the queue.
                  </div>
                )}

                <div className="border-t border-slate-200 pt-4">
                  <Link
                    to="/my-tickets"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                  >
                    <span>View in My Tickets</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">
                How classification works
              </h2>
              <ol className="mt-4 space-y-3 text-sm text-slate-600">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-400">
                    01.
                  </span>
                  <span>
                    The triage model evaluates your text and assigns one of five priorities: Blocker, Highest, High, Medium, or Low.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-400">
                    02.
                  </span>
                  <span>
                    Predictions with lower confidence are automatically flagged for human review by support staff.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-400">
                    03.
                  </span>
                  <span>
                    Track confirmation and assignment updates anytime from My Tickets.
                  </span>
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
