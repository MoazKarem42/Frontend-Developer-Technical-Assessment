import { format, formatDistanceToNowStrict, isValid, parseISO } from 'date-fns';
import type { Coordinates } from '@/types';

function toDate(value: string | Date): Date | null {
  const date = typeof value === 'string' ? parseISO(value) : value;
  return isValid(date) ? date : null;
}

export function formatTimestamp(value: string | Date): string {
  const date = toDate(value);
  return date ? format(date, 'MMM d, yyyy · HH:mm:ss') : '—';
}

export function formatShortDateTime(value: string | Date): string {
  const date = toDate(value);
  return date ? format(date, 'MMM d, HH:mm') : '—';
}

export function formatTimeOnly(value: string | Date): string {
  const date = toDate(value);
  return date ? format(date, 'HH:mm:ss') : '—';
}

export function formatRelativeTime(value: string | Date, now?: Date): string {
  const date = toDate(value);
  if (!date) return '—';
  if (now) {
    const diffSeconds = Math.max(0, Math.round((now.getTime() - date.getTime()) / 1000));
    if (diffSeconds < 5) return 'just now';
    if (diffSeconds < 60) return `${diffSeconds}s ago`;
    const diffMinutes = Math.round(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.round(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${Math.round(diffHours / 24)}d ago`;
  }
  return formatDistanceToNowStrict(date, { addSuffix: true });
}

export function formatCoordinates(coords: Coordinates, precision = 4): string {
  return `${coords.lat.toFixed(precision)}, ${coords.lng.toFixed(precision)}`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}
