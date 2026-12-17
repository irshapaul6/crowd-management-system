export const API_MODE = import.meta.env.VITE_DATA_MODE === 'api';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'https://hiring-dev.internal.kloudspot.com').replace(/\/+$/, '');
export const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || API_BASE_URL).replace(/\/+$/, '');
export const SSE_URL = import.meta.env.VITE_SSE_URL || '';
export const LIVE_TRANSPORT = import.meta.env.VITE_LIVE_TRANSPORT || 'socket';

export const ANALYTICS_SITE_FIELD = import.meta.env.VITE_ANALYTICS_SITE_FIELD || 'siteId';

export const ENTRY_PAGE_FIELD = import.meta.env.VITE_ENTRY_PAGE_FIELD || 'page';
export const ENTRY_PAGE_SIZE_FIELD = import.meta.env.VITE_ENTRY_PAGE_SIZE_FIELD || 'limit';
