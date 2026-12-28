import type { DistanceUnit, WeightUnit } from '../types/database';
import { kgToDisplay, metersToDisplayDistance } from './calculations';

export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDurationShort(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${sec}s`;
}

export function formatPace(secPerKm: number | null, unit: DistanceUnit): string {
  if (secPerKm === null || !Number.isFinite(secPerKm) || secPerKm <= 0) {
    return `--:-- /${unit}`;
  }
  const perUnit = unit === 'mi' ? secPerKm * 1.609344 : secPerKm;
  if (perUnit > 3600) return `--:-- /${unit}`;
  const m = Math.floor(perUnit / 60);
  const s = Math.floor(perUnit % 60);
  return `${m}:${String(s).padStart(2, '0')} /${unit}`;
}

export function formatDistance(meters: number, unit: DistanceUnit): string {
  return `${metersToDisplayDistance(meters, unit).toFixed(2)} ${unit}`;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  const val = kgToDisplay(kg, unit);
  return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)} ${unit}`;
}

export function formatTimeOfDay(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${String(minute).padStart(2, '0')} ${period}`;
}

export function formatRelativeDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor(
    (new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() -
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
      86400000
  );
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
