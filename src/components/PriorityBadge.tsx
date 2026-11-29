import {
  AlertOctagon,
  ArrowDown,
  ArrowUp,
  ArrowUpCircle,
  Minus,
} from 'lucide-react';
import { Priority } from '../types/ticket';

const PRIORITY_STYLES: Record<
  Priority,
  {
    container: string;
    iconColor: string;
    Icon: typeof AlertOctagon;
  }
> = {
  Blocker: {
    container: 'border-red-200 bg-red-50 text-red-800',
    iconColor: 'text-red-600',
    Icon: AlertOctagon,
  },
  Highest: {
    container: 'border-orange-200 bg-orange-50 text-orange-800',
    iconColor: 'text-orange-600',
    Icon: ArrowUpCircle,
  },
  High: {
    container: 'border-amber-200 bg-amber-50 text-amber-900',
    iconColor: 'text-amber-600',
    Icon: ArrowUp,
  },
  Medium: {
    container: 'border-blue-200 bg-blue-50 text-blue-800',
    iconColor: 'text-blue-600',
    Icon: Minus,
  },
  Low: {
    container: 'border-slate-200 bg-slate-100 text-slate-700',
    iconColor: 'text-slate-500',
    Icon: ArrowDown,
  },
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const style = PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.Medium;
  const { Icon } = style;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${style.container}`}
    >
      <Icon className={`h-3.5 w-3.5 shrink-0 ${style.iconColor}`} aria-hidden="true" />
      <span>{priority}</span>
    </span>
  );
}
