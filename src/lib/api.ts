import { ANALYTICS_SITE_FIELD, API_BASE_URL, ENTRY_PAGE_FIELD, ENTRY_PAGE_SIZE_FIELD } from './config';

let memoryToken: string | null = null;

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setAuthToken(token: string): void {
  memoryToken = token;
}

export function clearAuthToken(): void {
  memoryToken = null;
}

async function request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  headers.set('Accept', 'application/json');

  const token = authenticated ? getAuthToken() : null;
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch {
    throw new ApiError('Cannot reach the API server. Check the server URL and network connection.', 0);
  }

  const responseText = await response.text();
  let payload: unknown = null;
  if (responseText) {
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      payload = responseText;
    }
  }

  if (!response.ok) {
    const record = asRecord(payload);
    const message = typeof record?.message === 'string'
      ? record.message
      : typeof record?.error === 'string'
        ? record.error
        : response.status === 401
          ? 'Invalid credentials or session expired.'
          : response.status === 429
            ? 'Too many requests. Please wait before trying again.'
            : `API request failed (${response.status}).`;
    throw new ApiError(message, response.status, payload);
  }

  return payload as T;
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function unwrapData(value: unknown): unknown {
  const root = asRecord(value);
  if (!root) return value;
  if ('data' in root) return root.data;
  if ('result' in root) return root.result;
  return value;
}

export type LoginResult = { token: string; userName?: string; email?: string };

export async function loginWithApi(email: string, password: string): Promise<LoginResult> {
  const payload = await request<unknown>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }, false);
  const root = asRecord(payload);
  const data = asRecord(unwrapData(payload));
  const tokenValue = root?.token ?? root?.accessToken ?? root?.jwt
    ?? data?.token ?? data?.accessToken ?? data?.jwt;
  if (typeof tokenValue !== 'string' || !tokenValue.trim()) {
    throw new ApiError('The login response did not contain a JWT token. Check the Swagger response schema.', 200, payload);
  }
  const user = asRecord(root?.user ?? data?.user);
  return {
    token: tokenValue,
    userName: typeof user?.name === 'string' ? user.name : undefined,
    email: typeof user?.email === 'string' ? user.email : undefined,
  };
}

export type SiteRecord = { id: string; name: string; [key: string]: unknown };

function listFromPayload(payload: unknown): unknown[] {
  const unwrapped = unwrapData(payload);
  if (Array.isArray(unwrapped)) return unwrapped;
  const record = asRecord(unwrapped);
  if (!record) return [];
  for (const key of ['sites', 'items', 'results', 'rows', 'records']) {
    if (Array.isArray(record[key])) return record[key] as unknown[];
  }
  return [];
}

export function normalizeSite(value: unknown): SiteRecord | null {
  const record = asRecord(value);
  if (!record) return null;
  const id = record.id ?? record._id ?? record.siteId;
  const name = record.name ?? record.siteName ?? record.title;
  if ((typeof id !== 'string' && typeof id !== 'number') || typeof name !== 'string') return null;
  return { ...record, id: String(id), name };
}

export async function getSites(): Promise<SiteRecord[]> {
  const payload = await request<unknown>('/api/sites');
  return listFromPayload(payload).map(normalizeSite).filter((site): site is SiteRecord => !!site);
}

export async function getSite(id: string): Promise<SiteRecord> {
  const payload = await request<unknown>(`/api/sites/${encodeURIComponent(id)}`);
  const site = normalizeSite(unwrapData(payload));
  if (!site) throw new ApiError('The site response did not contain a site ID and name.', 200, payload);
  return site;
}

export type AnalyticsRange = {
  siteId: string;
  fromUtc: number;
  toUtc: number;
};

function rangeBody(range: AnalyticsRange): Record<string, unknown> {
  return { [ANALYTICS_SITE_FIELD]: range.siteId, fromUtc: range.fromUtc, toUtc: range.toUtc };
}

export function getFootfall(range: AnalyticsRange): Promise<unknown> {
  return request('/api/analytics/footfall', { method: 'POST', body: JSON.stringify(rangeBody(range)) });
}

export function getDwell(range: AnalyticsRange): Promise<unknown> {
  return request('/api/analytics/dwell', { method: 'POST', body: JSON.stringify(rangeBody(range)) });
}

export function getOccupancy(range: AnalyticsRange): Promise<unknown> {
  return request('/api/analytics/occupancy', { method: 'POST', body: JSON.stringify(rangeBody(range)) });
}

export function getDemographics(range: AnalyticsRange): Promise<unknown> {
  return request('/api/analytics/demographics', { method: 'POST', body: JSON.stringify(rangeBody(range)) });
}

export type EntriesRequest = AnalyticsRange & { page: number; pageSize: number };

export function getEntryExit(params: EntriesRequest): Promise<unknown> {
  const body: Record<string, unknown> = {
    ...rangeBody(params),
    [ENTRY_PAGE_FIELD]: params.page,
    [ENTRY_PAGE_SIZE_FIELD]: params.pageSize,
  };
  return request('/api/analytics/entry-exit', { method: 'POST', body: JSON.stringify(body) });
}

export function startSimulator(): Promise<unknown> {
  return request('/api/sim/start', { method: 'GET' });
}

export function stopSimulator(): Promise<unknown> {
  return request('/api/sim/stop', { method: 'GET' });
}

export function getHealth(): Promise<unknown> {
  return request('/api/health', { method: 'GET' }, false);
}

export function getSecureHealth(): Promise<unknown> {
  return request('/api/health/secure', { method: 'GET' });
}

/** Admin-only Swagger endpoint. The request fields are passed through without guessing the schema. */
export function createUser(payload: Record<string, unknown>): Promise<unknown> {
  return request('/api/user/create', { method: 'POST', body: JSON.stringify(payload) });
}

export function getLocalTodayRange(): { fromUtc: number; toUtc: number } {
  const now = new Date();
  const localMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return { fromUtc: localMidnight.getTime(), toUtc: now.getTime() };
}
