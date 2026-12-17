import { asRecord, unwrapData } from './api';
import type { DashboardData, PaginatedEntries, SeriesPoint, VisitorEntry } from '../types';

function firstNumber(record: Record<string, unknown> | null, keys: string[]): number | null {
  if (!record) return null;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

function findNumber(value: unknown, keys: string[]): number | null {
  const root = asRecord(unwrapData(value));
  if (!root) {
    if (typeof unwrapData(value) === 'number') return unwrapData(value) as number;
    return null;
  }
  const direct = firstNumber(root, keys);
  if (direct !== null) return direct;
  for (const nestedKey of ['metrics', 'summary', 'analytics', 'data', 'result']) {
    const nested = asRecord(root[nestedKey]);
    const result = firstNumber(nested, keys);
    if (result !== null) return result;
  }
  return null;
}

function findArray(value: unknown): unknown[] {
  const unwrapped = unwrapData(value);
  if (Array.isArray(unwrapped)) return unwrapped;
  const record = asRecord(unwrapped);
  if (!record) return [];
  for (const key of ['items', 'rows', 'records', 'entries', 'results', 'series', 'data', 'analytics', 'history']) {
    if (Array.isArray(record[key])) return record[key] as unknown[];
  }
  return [];
}

function toLabel(value: unknown, fallbackIndex: number): string {
  if (typeof value === 'string' && value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime()) && /\d{4}-\d{2}-\d{2}T/.test(value)) {
      return new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(parsed);
    }
    return value;
  }
  if (typeof value === 'number') {
    const millis = value < 1_000_000_000_000 ? value * 1000 : value;
    const date = new Date(millis);
    if (!Number.isNaN(date.getTime())) return new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(date);
  }
  return `${fallbackIndex + 1}`;
}

function numberFromItem(item: unknown, keys: string[]): number {
  return firstNumber(asRecord(item), keys) ?? 0;
}

export function normalizeFootfall(value: unknown): number | null {
  return findNumber(value, ['totalEntries', 'totalFootfall', 'footfall', 'entryCount', 'entries', 'count', 'total', 'value']);
}

export function normalizeDwellMinutes(value: unknown): number | null {
  return findNumber(value, ['averageDwellMinutes', 'avgDwellMinutes', 'averageDwellTimeMinutes', 'averageDwellTime', 'avgDwellTime', 'averageDwellDuration', 'averageDwell', 'avgDwell', 'minutes', 'value']);
}

export function formatDwellMinutes(value: number | null): string {
  if (value === null) return '--';
  const totalSeconds = Math.max(0, Math.round(value * 60));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0
    ? `${String(hours).padStart(2, '0')}h ${String(remainingMinutes).padStart(2, '0')}m`
    : `${String(remainingMinutes).padStart(2, '0')}min ${String(seconds).padStart(2, '0')}sec`;
}

export function normalizeOccupancySeries(value: unknown): SeriesPoint[] {
  return findArray(value).map((item, index) => {
    const record = asRecord(item);
    const label = toLabel(record?.hour ?? record?.timestamp ?? record?.time ?? record?.bucket ?? record?.date, index);
    const count = numberFromItem(item, ['averageOccupancy', 'avgOccupancy', 'averageCount', 'avgCount', 'occupancy', 'peopleCount', 'count', 'average', 'value', 'total']);
    return { label, value: count };
  });
}

export function normalizeDemographics(value: unknown): { series: SeriesPoint[]; maleShare: number; femaleShare: number } {
  const items = findArray(value);
  const series = items.map((item, index) => {
    const record = asRecord(item);
    const male = numberFromItem(item, ['maleCount', 'males', 'male', 'men', 'maleVisitors']);
    const female = numberFromItem(item, ['femaleCount', 'females', 'female', 'women', 'femaleVisitors']);
    return {
      label: toLabel(record?.hour ?? record?.timestamp ?? record?.time ?? record?.bucket ?? record?.date, index),
      value: male + female,
      male,
      female,
    };
  });
  const totals = series.reduce((acc, point) => ({ male: acc.male + (point.male ?? 0), female: acc.female + (point.female ?? 0) }), { male: 0, female: 0 });
  const total = totals.male + totals.female;
  return {
    series,
    maleShare: total ? Math.round((totals.male / total) * 100) : 0,
    femaleShare: total ? 100 - Math.round((totals.male / total) * 100) : 0,
  };
}

export function normalizeApiDashboard(footfallRaw: unknown, dwellRaw: unknown, occupancyRaw: unknown, demographicsRaw: unknown): DashboardData {
  const demographics = normalizeDemographics(demographicsRaw);
  const occupancySeries = normalizeOccupancySeries(occupancyRaw);
  const footfall = normalizeFootfall(footfallRaw);
  const dwellMinutes = normalizeDwellMinutes(dwellRaw);
  return {
    // Analytics returns hourly averages, not the live event count. That value is filled by live_occupancy events.
    occupancy: { value: '--' },
    footfall: { value: footfall === null ? '--' : footfall },
    dwell: { value: formatDwellMinutes(dwellMinutes) },
    occupancySeries,
    demographicsSeries: demographics.series,
    maleShare: demographics.maleShare,
    femaleShare: demographics.femaleShare,
  };
}

function toTimestamp(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') {
    const millis = value < 1_000_000_000_000 ? value * 1000 : value;
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  if (typeof value === 'string') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
  }
  return null;
}

function formatDwellValue(item: Record<string, unknown>): string {
  const value = item.dwellTime ?? item.dwellDuration ?? item.duration ?? item.dwellMinutes ?? item.durationMinutes;
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return formatDwellMinutes(value);
  return '--';
}

export function normalizeEntryExit(value: unknown, requestedPage: number, pageSize: number): PaginatedEntries {
  const root = asRecord(unwrapData(value));
  const rowsRaw = findArray(value);
  const rows: VisitorEntry[] = rowsRaw.map((item, index) => {
    const record = asRecord(item) ?? {};
    const entryTime = toTimestamp(record.entryTime ?? record.entryAt ?? record.entryTimestamp ?? record.enteredAt ?? record.entry);
    const exitTime = toTimestamp(record.exitTime ?? record.exitAt ?? record.exitTimestamp ?? record.exitedAt ?? record.exit);
    return {
      id: String(record.id ?? record._id ?? record.sessionId ?? record.visitorId ?? `${requestedPage}-${index}`),
      name: String(record.visitorName ?? record.name ?? record.fullName ?? record.visitor ?? 'Unknown visitor'),
      gender: String(record.gender ?? record.sex ?? 'Not specified'),
      entryTime: entryTime ?? '--',
      exitTime,
      dwellTime: formatDwellValue(record),
    };
  });
  const outer = asRecord(value);
  const meta = asRecord(outer?.pagination) ?? asRecord(outer?.meta) ?? asRecord(root?.pagination) ?? asRecord(root?.meta) ?? root ?? outer;
  const page = firstNumber(meta, ['page', 'currentPage']) ?? requestedPage;
  const size = firstNumber(meta, ['pageSize', 'limit', 'size', 'perPage']) ?? pageSize;
  const total = firstNumber(meta, ['total', 'totalRecords', 'totalCount', 'totalItems', 'count']) ?? rows.length;
  const totalPages = firstNumber(meta, ['totalPages', 'pages', 'pageCount']) ?? Math.max(1, Math.ceil(total / Math.max(1, size)));
  return { rows, page, pageSize: size, total, totalPages };
}
