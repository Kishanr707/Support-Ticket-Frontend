import { DirectoryEntry, Priority, Ticket, User, UserDirectory } from '../types/ticket';

/**
 * Backend timestamps are UTC ISO strings WITHOUT a timezone suffix.
 * Append 'Z' when missing so JS parses them as UTC and displays in local time.
 */
export function parseUtcDate(isoString: string): Date {
  const trimmed = isoString.trim();
  const hasTimezone =
    trimmed.endsWith('Z') ||
    trimmed.endsWith('z') ||
    /[+-]\d{2}:?\d{2}$/.test(trimmed);
  return new Date(hasTimezone ? trimmed : `${trimmed}Z`);
}

export function formatLocalDateTime(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = parseUtcDate(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatConfidence(confidence: number): string {
  const pct = Math.max(0, Math.min(1, confidence)) * 100;
  return `${pct.toFixed(1)}%`;
}

export function getTicketTitle(ticketText: string, maxLength = 80): string {
  const firstLine =
    ticketText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? ticketText.trim();

  if (firstLine.length <= maxLength) {
    return firstLine || 'Untitled ticket';
  }
  return `${firstLine.slice(0, maxLength - 1).trimEnd()}…`;
}

export function getEffectivePriority(
  predicted: Priority,
  confirmed: Priority | null
): Priority {
  return confirmed ?? predicted;
}

export function buildDirectoryMap(
  directory: UserDirectory | null
): Map<number, DirectoryEntry> {
  const map = new Map<number, DirectoryEntry>();
  if (!directory) return map;
  for (const entry of directory.admins) {
    map.set(entry.id, entry);
  }
  for (const entry of directory.agents) {
    map.set(entry.id, entry);
  }
  for (const entry of directory.users) {
    map.set(entry.id, entry);
  }
  return map;
}

export function canDeleteTicket(ticket: Ticket, currentUser: User | null): boolean {
  if (!currentUser) return false;
  if (currentUser.role === 'admin') return true;
  return (
    ticket.user_id === currentUser.id &&
    ticket.confirmed_priority === null &&
    ticket.assigned_to === null
  );
}
