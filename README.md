# Kloudspot Crowd Management System

React + TypeScript + Vite frontend based on the provided Kloudspot prototype screenshots and Crowd Management System requirements. The project supports both a **local demo mode** and an **API mode** for the Swagger backend.

## Screens

- **Login:** Kloudspot-branded sign-in screen with validation and password visibility toggle.
- **Overview:** live occupancy, today's footfall, average dwell time, historical occupancy chart and gender-demographics charts.
- **Crowd Entries:** visitor name, sex, entry time, exit time and dwell time with pagination.
- **Alerts:** recent entry/exit alerts with zone, site and severity.

## Run in demo mode

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Demo mode is the default. It uses browser-local sample data and simulated occupancy/alert events; no backend is needed. Only the two approved staging accounts (`test@test.com` and `dummy@example.com`) with the supplied staging password are accepted by the temporary frontend allowlist.

## Temporary staging login allowlist

The frontend currently accepts only `test@test.com` and `dummy@example.com`, both with the staging password supplied for the assessment. The allowlist is checked before either demo-mode login or the API login request. This is a temporary assessment convenience, not secure production authentication: frontend credentials can be inspected in the browser bundle. Keep real credential validation and authorization on the backend.

## Configure the Swagger backend

Copy `.env.example` to `.env` and set:

```dotenv
VITE_DATA_MODE=api
VITE_API_BASE_URL=https://hiring-dev.internal.kloudspot.com
VITE_SOCKET_URL=https://hiring-dev.internal.kloudspot.com
VITE_LIVE_TRANSPORT=socket
```

Restart Vite after changing environment variables. In API mode the login calls `POST /api/auth/login` with the Swagger request body `{ "email": "...", "password": "..." }`. The returned JWT is held in memory only and sent in the `Authorization: Bearer` header for protected requests. It is never written to local/session storage or printed to logs. Refreshing the browser requires signing in again. The password is not persisted or logged.

### REST endpoints included

| Method | Endpoint | Frontend use |
|---|---|---|
| POST | `/api/auth/login` | Sign-in and JWT acquisition |
| GET | `/api/sites` | Populate the site selector |
| GET | `/api/sites/{id}` | Refresh selected-site details |
| POST | `/api/analytics/footfall` | Today's total entries |
| POST | `/api/analytics/dwell` | Average dwell duration |
| POST | `/api/analytics/occupancy` | Historical hourly occupancy series |
| POST | `/api/analytics/demographics` | Hourly male/female trends |
| POST | `/api/analytics/entry-exit` | Paginated visitor table |
| GET | `/api/sim/start` | Start the backend simulator |
| GET | `/api/sim/stop` | Stop the backend simulator |
| GET | `/api/health` | Public API health check |
| GET | `/api/health/secure` | Authenticated API health check |
| POST | `/api/user/create` | Admin-only API helper; no user-management screen is in the supplied UI scope |

Analytics requests send `fromUtc` and `toUtc` as epoch milliseconds and include the selected `siteId`. The date range represents today in the browser's local timezone, encoded as UTC epoch milliseconds. The entries request also sends `page` and `limit` by default.

If the Swagger pagination contract uses different field names, configure `VITE_ENTRY_PAGE_FIELD` and `VITE_ENTRY_PAGE_SIZE_FIELD`. If the site identifier request key differs, configure `VITE_ANALYTICS_SITE_FIELD`.

### Live events

The default live transport is Socket.IO. The client listens for the event names specified in the supplied project brief:

- `alert` — normalized into an in-app notification and recent-alert row (action, zone, site, severity and timestamp).
- `live_occupancy` — updates the live occupancy metric and latest chart point.

Set `VITE_SOCKET_URL` if the Socket.IO server uses a different origin. The dashboard simulator controls call the documented GET start/stop endpoints in API mode.

The Swagger overview also identifies SSE support. Because the uploaded full-page Swagger screenshot is too low-resolution to read the exact SSE route, the frontend supports a configurable authenticated SSE stream without inventing an endpoint:

```dotenv
VITE_LIVE_TRANSPORT=sse
VITE_SSE_URL=https://your-api-host/<exact-sse-route-from-swagger>
```

The SSE stream must emit `event: alert` and `event: live_occupancy` frames with JSON `data:`. The access token is sent as a Bearer header. Socket.IO remains the default because the supplied project brief gives the exact Socket.IO event names.

## Important integration notes

- The source screenshot and Swagger overview show the endpoint groups and purposes, but do not expose legible request/response schemas for every endpoint. The response adapter therefore handles common field names; verify those mappings against the full OpenAPI JSON before treating API mode as production-ready.
- Analytics endpoints are read-only historical aggregations. Live events are consumed separately and are not generated by analytics calls.
- The actual server must be reachable from the browser and allow the frontend origin through CORS.
- `POST /api/user/create` is exposed as an API helper only. The submitted product scope includes Login, Overview and Crowd Entries, not an admin user-management screen.
- Demo data is not silently substituted when API mode is active. Failed requests appear as status messages or empty states.


## Visual reference matching

The desktop login screen uses the latest supplied Kloudspot reference screenshot as its visual canvas. The login ID and password inputs, password visibility control, and Login action remain real interactive HTML controls positioned over the reference fields. On narrow screens, the login switches to a responsive card layout.

The authenticated screens follow the supplied dashboard and Crowd Entries references:
- Kloudspot teal sidebar and wordmark.
- Crowd Solutions top bar, Avenue Mall site selector, language switch, notifications, and profile portrait.
- Three occupancy summary metrics, occupancy time series, demographics donut, and male/female trend chart.
- Five-column visitor table with the 11 visible reference rows, portrait thumbnails, and pagination.

Recent alerts are opened from the header bell instead of taking space below the dashboard charts. The demo simulator continues to generate alert notifications and update live occupancy. In API mode, analytics are loaded from REST endpoints and live events are received from the configured Socket.IO/SSE transport.

The small wordmark/avatar images and visitor portraits are crops from the screenshots supplied for this project and are included as local assets in `public/`.
