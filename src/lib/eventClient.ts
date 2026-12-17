import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { API_BASE_URL, LIVE_TRANSPORT, SOCKET_URL, SSE_URL } from './config';
import { getAuthToken } from './api';
import type { CrowdAlert } from '../types';

export type LiveOccupancyUpdate = {
  occupancy: number;
  zone?: string;
  site?: string;
  timestamp: string;
};

type EventHandlers = {
  onAlert: (alert: CrowdAlert) => void;
  onOccupancy: (update: LiveOccupancyUpdate) => void;
  onConnectionChange?: (connected: boolean, message?: string) => void;
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function stringValue(value: unknown, fallback: string): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

function eventTimestamp(value: unknown): string {
  if (typeof value === 'number') {
    const date = new Date(value < 1_000_000_000_000 ? value * 1000 : value);
    return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
  }
  if (typeof value === 'string') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
  }
  return new Date().toISOString();
}

export function normalizeAlertEvent(raw: unknown): CrowdAlert {
  const item = record(raw);
  const actionRaw = stringValue(item.action ?? item.actionType ?? item.type ?? item.eventType, 'entry').toLowerCase();
  const action = actionRaw.includes('exit') ? 'exit' : 'entry';
  const severityRaw = stringValue(item.severity ?? item.severityLevel, 'low').toLowerCase();
  const severity = severityRaw === 'high' || severityRaw === 'critical' ? 'high' : severityRaw === 'medium' || severityRaw === 'warning' ? 'medium' : 'low';
  return {
    id: stringValue(item.id ?? item.eventId, `alert-${Date.now()}`),
    action,
    zone: stringValue(item.zone ?? item.zoneName ?? item.zoneId, 'Unknown zone'),
    site: stringValue(item.site ?? item.siteName ?? item.siteId, 'Unknown site'),
    severity,
    timestamp: eventTimestamp(item.timestamp ?? item.createdAt ?? item.eventTime),
  };
}

export function normalizeLiveOccupancyEvent(raw: unknown): LiveOccupancyUpdate | null {
  const item = record(raw);
  const value = item.occupancy ?? item.liveOccupancy ?? item.count ?? item.peopleCount ?? item.totalOccupancy ?? item.currentCount;
  const numeric = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(numeric)) return null;
  return {
    occupancy: Math.max(0, numeric),
    zone: stringValue(item.zone ?? item.zoneName ?? item.zoneId, '') || undefined,
    site: stringValue(item.site ?? item.siteName ?? item.siteId, '') || undefined,
    timestamp: eventTimestamp(item.timestamp ?? item.updatedAt ?? item.eventTime),
  };
}

/** Socket.IO event names follow the problem statement: `alert` and `live_occupancy`. */
function connectSseEvents(handlers: EventHandlers): () => void {
  const controller = new AbortController();
  const token = getAuthToken();
  const consume = async () => {
    try {
      const headers = new Headers({ Accept: 'text/event-stream' });
      if (token) headers.set('Authorization', `Bearer ${token}`);
      const response = await fetch(SSE_URL, { headers, signal: controller.signal, cache: 'no-cache' });
      if (!response.ok || !response.body) throw new Error(`SSE connection failed (${response.status}).`);
      handlers.onConnectionChange?.(true);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let eventName = 'message';
      let dataLines: string[] = [];
      const dispatch = () => {
        if (!dataLines.length) { eventName = 'message'; return; }
        const text = dataLines.join('\n');
        try {
          const payload = JSON.parse(text) as unknown;
          const name = eventName === 'message' ? stringValue(record(payload).type ?? record(payload).event, '') : eventName;
          if (name === 'alert') handlers.onAlert(normalizeAlertEvent(payload));
          if (name === 'live_occupancy') {
            const update = normalizeLiveOccupancyEvent(payload);
            if (update) handlers.onOccupancy(update);
          }
        } catch {
          // Ignore malformed SSE frames; a later valid frame can still be processed.
        }
        eventName = 'message';
        dataLines = [];
      };
      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundaryMatch = /\r?\n\r?\n/.exec(buffer);
        while (boundaryMatch) {
          const boundary = boundaryMatch.index;
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + boundaryMatch[0].length);
          for (const line of block.split(/\r?\n/)) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
          }
          dispatch();
          boundaryMatch = /\r?\n\r?\n/.exec(buffer);
        }
      }
      if (!controller.signal.aborted) handlers.onConnectionChange?.(false, 'SSE stream closed.');
    } catch (error) {
      if (!controller.signal.aborted) handlers.onConnectionChange?.(false, error instanceof Error ? error.message : 'SSE connection failed.');
    }
  };
  void consume();
  return () => controller.abort();
}

export function connectLiveEvents(handlers: EventHandlers): () => void {
  if (LIVE_TRANSPORT === 'sse' && SSE_URL) return connectSseEvents(handlers);
  const token = getAuthToken();
  const socket: Socket = io(SOCKET_URL || API_BASE_URL, {
    transports: ['websocket'],
    auth: token ? { token } : undefined,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
  });

  socket.on('connect', () => handlers.onConnectionChange?.(true));
  socket.on('disconnect', (reason) => handlers.onConnectionChange?.(false, reason));
  socket.on('connect_error', (error: Error) => handlers.onConnectionChange?.(false, error.message));
  socket.on('alert', (payload: unknown) => handlers.onAlert(normalizeAlertEvent(payload)));
  socket.on('live_occupancy', (payload: unknown) => {
    const update = normalizeLiveOccupancyEvent(payload);
    if (update) handlers.onOccupancy(update);
  });

  return () => socket.disconnect();
}
