# ServiceOps — Service Request Operations Dashboard

**Assessment ID:** `FE-ASMT-001`  
**Role:** Frontend Developer  
**Application:** Administrative Operations Dashboard for real-time service request monitoring, dispatch tracking, and role-based request cancellation.

---

## 1. Project Overview & Assessment Metadata

ServiceOps is a production-structured Next.js (App Router) administrative dashboard implementing all mandatory requirements of **FE-ASMT-001**. Authenticated operations staff can monitor live request KPI counts, search/filter/sort/paginate service requests via a server-backed API, inspect request pickup/destination coordinates and timelines in a slide-over detail sheet, cancel `PENDING` requests (Admin only, with confirmation and server-side RBAC), and observe live provider locations and request status transitions synchronized over Server-Sent Events (SSE).

| Metadata | Value |
| --- | --- |
| **Assessment ID** | `FE-ASMT-001` |
| **Package Name** | `service-request-ops-dashboard` (`0.1.0`) |
| **Routes** | `/` (protected Operations Dashboard), `/login` (public sign-in), `/api/*` (8 Route Handlers) |
| **Real-Time Transport** | Server-Sent Events (`GET /api/events`) backed by a deterministic server-side simulator |
| **Data Mode** | Synthetic in-memory dataset only (`globalThis.__opsStore`) — no external APIs or real PII |

---

## 2. Required & Supporting Technology Stack

| Layer | Technologies | Notes |
| --- | --- | --- |
| **Core Framework** | Next.js `15.5.31` (App Router), React `19`, TypeScript `5` | `strict: true`, `noUncheckedIndexedAccess: true`; zero `any` or `@ts-ignore` |
| **Styling & UI** | Tailwind CSS `v3.4`, semantic light/dark CSS variables, Lucide React | Custom tokens in `src/lib/design-tokens.ts` and `src/app/globals.css` |
| **Accessible Primitives** | Radix UI (`alert-dialog`, `dialog`, `dropdown-menu`, `label`, `select`, `slot`, `toast`, `tooltip`) | Focus trapping, `Escape` dismissal, keyboard nav, and ARIA roles |
| **Server State** | TanStack Query `v5` | Owns auth, request list/detail, providers, mutations, invalidation & live SSE cache patching |
| **Data Table** | TanStack Table `v8` | `useReactTable`, `getCoreRowModel`, `flexRender`, `manualSorting`, `manualPagination` |
| **Forms & Validation** | React Hook Form `v7`, `@hookform/resolvers`, Zod `v4` | Shared client/server validation schemas (`src/lib/validation.ts`) |
| **Utilities** | `date-fns`, `clsx`, `tailwind-merge`, `class-variance-authority` | Date formatting, class merging, variant composition |
| **Testing** | Jest `30`, React Testing Library, `@testing-library/user-event`, Playwright (Chromium) | 7 Jest/RTL suites (41 tests) + 2 Playwright E2E specs |

> **Why Zustand is intentionally omitted:** TanStack Query owns all server/synchronized state (requests, details, providers, KPI counts), a lightweight React Context (`AuthProvider`) owns session state, and local React state + URL query params (`?requestId=`) own transient UI controls. Adding Zustand would duplicate existing state layers without providing value.

---

## 3. Implemented Features (Mapped to Assessment Sections 3.1–3.5)

### 3.1 User Access & Role-Based Access Control (RBAC)
- Two seeded roles: **Operations Admin (`ADMIN`)** and **Read-only Viewer (`VIEWER`)** backed by salted `scryptSync` password hashes.
- Both roles can sign in, view the dashboard, filter/sort/paginate requests, inspect details, and monitor live provider updates.
- Only **Admin** can cancel `PENDING` requests; **Viewer** sees a `Read-only access` notice with no Cancel button, and direct `POST /api/requests/:id/cancel` calls return `403 FORBIDDEN` without mutating state.
- Protected route enforcement via Edge middleware (`src/middleware.ts` redirects unauthenticated `/` and `/dashboard/:path*` to `/login?next=<pathname>`) plus client `AuthGuard` and Node Route Handler `requireSession`/`requireRole`.
- Full sign-in (RHF + Zod validation, password visibility toggle, demo quick-fill buttons), sign-out (server-side session revocation with zero spurious `401` refetches), and expired session handling (`401 SESSION_EXPIRED` clears query cache and redirects to `/login?reason=session_expired`).

### 3.2 Dashboard & Request List
- **KPI Summary Cards:** Full-store counts (`Pending`, `Accepted`, `Completed`, `Cancelled`) returned independently of active search/filter/pagination. Clicking a card toggles the status filter.
- **Seeded Dataset:** 36 deterministic requests (`REQ-1001`–`REQ-1036`) spanning all 4 statuses (`10 PENDING`, `9 ACCEPTED`, `10 COMPLETED`, `7 CANCELLED`).
- **API-Driven Table (TanStack Table v8):**
  - Required columns: **Request ID**, **Customer**, **Assigned Provider** (`Unassigned` fallback), **Status**, **Created**, **Updated**.
  - Debounced search across request ID, customer name, and assigned provider name.
  - Status dropdown filter (`All`, `Pending`, `Accepted`, `Completed`, `Cancelled`).
  - Manual server-side sorting across 5 fields (`id`, `customerName`, `status`, `createdAt`, `updatedAt`, `asc`/`desc`).
  - Server-side pagination with metadata (`page`, `pageSize`, `total`, `totalPages`, `hasNext`, `hasPrev`) and automatic page clamping.

### 3.3 Request Details & Actions
- Slide-over `RequestDetailSheet` synced to `?requestId=` displaying pickup/destination coordinates (5-decimal formatting), assigned provider, status badge, created/updated timestamps, notes, cancellation metadata, and route vector preview.
- Admin cancellation workflow for `PENDING` requests using a Radix `AlertDialog` (`CancelRequestDialog`) with optional cancellation reason (`<= 240` chars).
- Synchronous ref locking prevents duplicate submissions on rapid double-clicks (2 rapid clicks produce exactly 1 `POST`).
- Structured error handling (inline + toast for `400`/`403`/`404`/`409`) and automatic query cache refresh; non-pending transitions (`PENDING -> ACCEPTED -> COMPLETED`) are simulated by the backend data source.

### 3.4 Live Operations
- **6 Simulated Providers** (`PRV-01`–`PRV-06`) across `AVAILABLE`, `EN_ROUTE`, `BUSY`, and `OFFLINE` plotted on an interactive pan/zoom/reset SVG coordinate canvas and synchronized roster cards with coordinates, status badges, and relative timestamps.
- Live SSE stream (`GET /api/events`) updates provider markers, roster cards, request table rows, detail sheets, and KPI summary cards **without page refresh**.
- Explicit connection state indicators (`Live Connected`, `Reconnecting`, `Disconnected` + map banner) and **stale-location warnings** (`> 20s` default threshold): `PRV-06` remains offline/stale, and `PRV-03` periodically pauses for 8 ticks (~28s) so staleness appears naturally.
- Duplicate (`eventId` FIFO buffer) and outdated (`(sequence, timestamp)` watermark) event suppression, plus manual Disconnect / Reconnect controls that resynchronize authoritatively via REST before reopening SSE.

### 3.5 Usability, Accessibility & Responsive Design
- Verified across desktop (`1440×900`), tablet (`768×1024`), and mobile (`390×844`) with zero horizontal overflow; table scrolls cleanly inside its container on smaller viewports.
- Full light/dark theme toggle persisted to `localStorage` (`ops-theme`) with pre-hydration script to prevent flash of wrong theme.
- Explicit loading skeletons, empty state with `Clear filters` recovery, and error state with `Retry` recovery.
- Semantic HTML & ARIA: `<h1>` on `/login`, keyboard-reachable password toggle with `aria-pressed`, native `<tr>` rows with Request ID `<button>` triggers (`Enter`/`Space`), Radix focus-trapping dialogs/sheets with `DialogTitle`/`DialogDescription`, and gated `aria-describedby` hints.

---

## 4. Setup, Environment Configuration & Execution Commands

### Prerequisites
- **Node.js** `>= 20` (verified on `v22.18.0`)
- **npm** `>= 10` (verified on `10.9.3`)
- **Git**

> **Windows PowerShell Note:** If execution policy blocks `npm.ps1` (`PSSecurityException`), use `npm.cmd` and `npx.cmd` instead of `npm` and `npx`.

### Installation & Local Startup

1. Install dependencies:
   ```bash
   npm install
   # Windows PowerShell: npm.cmd install
   ```

2. *(Optional)* Copy `.env.example` to `.env.local` and adjust as needed:
   ```bash
   cp .env.example .env.local
   ```

   | Variable | Default | Purpose |
   | --- | --- | --- |
   | `SESSION_SECRET` | local dev fallback | Server-only HMAC-SHA256 signing key for `ops_session` cookies |
   | `SESSION_TTL_SECONDS` | `1800` | Session expiration lifetime in seconds (30 minutes) |
   | `SESSION_COOKIE_SECURE` | `false` | Set `true` behind HTTPS in production; keep `false` on local `http://localhost` |
   | `STALE_LOCATION_THRESHOLD_MS` | `20000` | Threshold (ms) after which a provider without updates is marked stale |

3. *(Optional, for Playwright E2E)* Install Chromium:
   ```bash
   npx playwright install chromium
   # Windows PowerShell: npx.cmd playwright install chromium
   ```

### Available npm Scripts

| Task | Command | Description |
| --- | --- | --- |
| Development server | `npm run dev` | Starts `next dev` on `http://localhost:3000` |
| Production build | `npm run build` | Builds optimized production bundle (`next build`) |
| Production server | `npm run start` | Serves production build (`next start`) |
| TypeScript check | `npm run typecheck` | Runs `tsc --noEmit` (strict mode) |
| ESLint check | `npm run lint` | Runs `eslint .` |
| Unit & integration tests | `npm test` | Runs Jest + React Testing Library (7 suites, 41 tests) |
| Watch unit tests | `npm run test:watch` | Runs `jest --watch` |
| End-to-end tests | `npm run test:e2e` | Runs Playwright Chromium specs (2 specs, `workers: 1`) |

### Troubleshooting: Blank Page on `http://localhost:3000/` (Stale Service Worker)
ServiceOps does **not** register a Service Worker. If you previously ran an unrelated app (for example, a Vite PWA registering `dev-sw.js`) on `http://localhost:3000/`, your browser may serve a stale cached `index.html` from that other project and render a blank page.

To fix:
1. Open Chrome DevTools (`F12`) on `http://localhost:3000/`.
2. Go to **Application → Service Workers** and click **Unregister** for any worker on `http://localhost:3000`.
3. Go to **Application → Storage** and click **Clear site data** (or perform a hard reload after unregistering).
4. Reload `http://localhost:3000/` — you should be redirected to `/login`.

---

## 5. Seeded Test Accounts & Synthetic Dataset

> All accounts, names, companies, requests, and coordinates are **100% synthetic**. No real user credentials, personal data, or external third-party services are used.

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| **Operations Admin** (`ADMIN`) | `admin@serviceops.local` | `AdminOps!2026` | View dashboard & live map, inspect details, cancel `PENDING` requests |
| **Read-only Viewer** (`VIEWER`) | `viewer@serviceops.local` | `ViewerOps!2026` | View dashboard & live map, inspect details; cancel blocked in UI & API (`403`) |

Quick-fill convenience buttons are provided on `/login` for local assessment evaluation.

### Deterministic Seeded Dataset (`src/lib/server/seed-data.ts`)

| Entity | Total | Breakdown |
| --- | --- | --- |
| **Service Requests** | **36** (`REQ-1001`–`REQ-1036`) | `10 PENDING` (`REQ-1001`–`1010`), `9 ACCEPTED` (`REQ-1011`–`1019`), `10 COMPLETED` (`REQ-1020`–`1029`), `7 CANCELLED` (`REQ-1030`–`1036`) |
| **Providers** | **6** (`PRV-01`–`PRV-06`) | `2 AVAILABLE` (`PRV-01`, `PRV-04`), `2 EN_ROUTE` (`PRV-02`, `PRV-05`), `1 BUSY` (`PRV-03`), `1 OFFLINE` (`PRV-06`, seeded 45s stale) |
| **Metro Bounds** | San Francisco (synthetic) | Latitude `37.72..37.81`, Longitude `-122.49..-122.38` |

---

## 6. API Reference (All 8 Endpoints)

All endpoints live under `src/app/api/*`, share a unified `globalThis.__opsStore` singleton, and emit `Cache-Control: no-store` on JSON responses.

| Method | Endpoint | Auth | Request Query / Body Schema | Response Shape | Status Codes |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public | `{ email: string (<=254), password: string (1..128) }` | `{ user: AuthUser, expiresAt: string }` + `Set-Cookie: ops_session=...` | `200`, `400`, `401` |
| `GET` | `/api/auth/me` | Required | — | `{ user: AuthUser, expiresAt: string }` (clears stale cookie on `401`) | `200`, `401` (`UNAUTHORIZED` / `SESSION_EXPIRED`) |
| `POST` | `/api/auth/logout` | Optional | — | `{ ok: true }` + clears `ops_session` (`Max-Age=0`) | `200` |
| `GET` | `/api/requests` | Required | `search?` (`<=200`), `status?` (`ALL\|PENDING\|ACCEPTED\|COMPLETED\|CANCELLED`, default `ALL`), `sortBy?` (`id\|customerName\|status\|createdAt\|updatedAt`, default `updatedAt`), `sortDir?` (`asc\|desc`, default `desc`), `page?` (`int >=1`, default `1`), `pageSize?` (`int 1..50`, default `10`) | `{ items: ServiceRequest[], pagination: PaginationMeta, summary: RequestSummaryCounts, serverTime: string }` | `200`, `400`, `401` |
| `GET` | `/api/requests/:id` | Required | Path param `id` | `{ item: ServiceRequest, serverTime: string }` | `200`, `401`, `404` |
| `POST` | `/api/requests/:id/cancel` | `ADMIN` | Optional JSON `{ reason?: string (<=240) }` | `{ item: ServiceRequest, summary: RequestSummaryCounts }` | `200`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/providers` | Required | — | `{ items: Provider[], staleThresholdMs: number, serverTime: string }` | `200`, `401` |
| `GET` | `/api/events` | Required | — | `text/event-stream` (`: connected`, `retry: 3000`, `event: update` JSON `LiveEvent`, `: heartbeat` every 15s) | `200`, `401` |

### Pagination Metadata (`PaginationMeta`)
```json
{
  "page": 1,
  "pageSize": 10,
  "total": 36,
  "totalPages": 4,
  "hasNext": true,
  "hasPrev": false
}
```

### Standard Error Envelope (`ApiErrorResponse`)
```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | SESSION_EXPIRED | FORBIDDEN | NOT_FOUND | CONFLICT | INTERNAL_ERROR",
    "message": "Human-readable description",
    "details": { "field": ["Validation message"] }
  }
}
```

### Real-Time `LiveEvent` Contract (`src/types/events.ts`, validated via `liveEventSchema`)
```ts
type LiveEvent =
  | {
      eventId: string;
      entityType: 'provider';
      entityId: string;
      sequence: number;
      timestamp: string;
      payload: {
        status: 'AVAILABLE' | 'EN_ROUTE' | 'BUSY' | 'OFFLINE';
        location: { lat: number; lng: number };
        activeRequestId: string | null;
        lastLocationAt?: string;
      };
    }
  | {
      eventId: string;
      entityType: 'request';
      entityId: string;
      sequence: number;
      timestamp: string;
      payload: {
        status: 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'CANCELLED';
        assignedProviderId: string | null;
        assignedProviderName: string | null;
        cancellationReason?: string;
        cancelledBy?: string;
      };
    };
```

---

## 7. Architecture, Module Boundaries & Folder Structure

```text
.
├── .env.example
├── next.config.ts
├── playwright.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── e2e/
│   ├── auth-and-cancel.spec.ts
│   └── viewer-and-live-ops.spec.ts
├── docs/
│   ├── architecture.md
│   ├── assessment-requirements.md
│   ├── final-audit-report.md
│   ├── implementation-plan.md
│   ├── security-notes.md
│   └── testing-report.md
└── src/
    ├── middleware.ts                         # Edge cookie-shape guard for / and /dashboard/:path*
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx                        # Fonts, metadata, pre-hydration theme script
    │   ├── (dashboard)/
    │   │   ├── layout.tsx
    │   │   └── page.tsx                      # Protected Operations Dashboard
    │   ├── login/
    │   │   └── page.tsx                      # Public sign-in route
    │   └── api/
    │       ├── __tests__/api-routes.test.ts
    │       ├── auth/{login,logout,me}/route.ts
    │       ├── events/route.ts               # SSE stream with session expiry/revocation checks
    │       ├── providers/route.ts
    │       └── requests/
    │           ├── route.ts
    │           └── [id]/{route.ts,cancel/route.ts}
    ├── components/
    │   ├── providers.tsx                     # QueryClient + AuthProvider + Tooltip + Toaster
    │   ├── layout/                           # AppShell, AppHeader, SidebarNav, ThemeToggle, UserMenu
    │   ├── operations/                       # AuthScreenPattern, FilterBar, MapMarker, ProviderLocationCard, RequestDetailPattern, StatusIndicators
    │   └── ui/                               # Reusable Radix/Tailwind primitives (badge, button, card, confirm-dialog, dialog, dropdown-menu, empty-state, error-state, form-field, input, label, numeric, pagination, search-input, select, skeleton, spinner, stat-card, table, textarea, toast, tooltip)
    ├── features/
    │   ├── auth/                             # api, AuthGuard, LoginForm, useAuth, __tests__/auth-ui.test.tsx
    │   ├── live-ops/                         # api, ConnectionStatusBar, LiveOpsPanel, useLiveSync, useProviders, event-reconciler, staleness, __tests__/
    │   └── requests/                         # api, CancelRequestDialog, DashboardShell, RequestDetailSheet, RequestsColumns, RequestsPagination, RequestsTable, RequestsWorkspace, SummaryCards, hooks, __tests__/
    ├── lib/
    │   ├── api-client.ts                     # Typed fetch wrapper + global 401/SESSION_EXPIRED hook
    │   ├── design-tokens.ts
    │   ├── format.ts
    │   ├── query-client.ts                   # Centralized queryKeys & QueryClient defaults
    │   ├── utils.ts
    │   ├── validation.ts                     # Zod schemas (inputs, query params, LiveEvent union)
    │   └── server/                           # Server-only modules (never imported by client)
    │       ├── __tests__/store-and-simulator.test.ts
    │       ├── auth.ts                       # scryptSync, timingSafeEqual, HMAC cookies, sessions
    │       ├── config.ts                     # Env parsing & defaults
    │       ├── http.ts                       # jsonOk / jsonError (Cache-Control: no-store)
    │       ├── seed-data.ts                  # Deterministic synthetic users, providers, requests
    │       ├── simulator.ts                  # globalThis.__opsSimulator (3.5s deterministic tick)
    │       └── store.ts                      # globalThis.__opsStore & event bus
    └── types/                                # Shared TypeScript contracts (api, auth, events, providers, requests)
```

### Layer Responsibilities & Caching Strategy
- **`src/lib/server/*`**: Single unified `globalThis.__opsStore` shared by all 8 Route Handlers and `globalThis.__opsSimulator`, guaranteeing REST reads/mutations and SSE broadcasts always reflect one source of truth.
- **`src/lib/query-client.ts`**: Centralizes `queryKeys` (`authMe`, `requests(params)`, `requestDetail(id)`, `providers`), sets `staleTime: 10_000`, disables retries on `4xx` responses, and disables `refetchOnWindowFocus`.
- **Feature Isolation:** `auth`, `requests`, and `live-ops` expose narrow barrel exports (`index.ts`) while sharing primitives from `src/components/*` and contracts from `src/types/*`. Zero circular dependencies exist across `src/`.

---

## 8. Real-Time Synchronization & Consistency Decisions

1. **Deterministic Simulator (`src/lib/server/simulator.ts`):** Anchored on `globalThis.__opsSimulator` with a `3.5s` tick interval (`unref()`'d so processes/tests exit cleanly). Uses fixed `STEP_VECTORS` (no `Math.random()`) bounded to San Francisco metro coordinates, and transitions one request every 3rd tick (`PENDING -> ACCEPTED -> COMPLETED`) while preserving at least `4` `PENDING` requests.
2. **Store-First Mutation Ordering:** Both simulator ticks and `POST /api/requests/:id/cancel` update `globalThis.__opsStore` (incrementing entity `sequence`) **before** calling `broadcastEvent`. Failing SSE listeners are isolated with `try/catch`.
3. **Runtime Schema Validation:** Incoming SSE `update` frames are JSON-parsed and validated against `liveEventSchema` (Zod discriminated union) before touching cache state; malformed frames are dropped safely.
4. **Duplicate & Outdated Event Protection (`event-reconciler.ts`):**
   - Bounded FIFO `seenEventIds` buffer (default `500`) rejects duplicate `eventId`s.
   - Per-entity `(sequence, timestampMs)` watermarks reject any frame with `sequence <= prev.sequence` or `eventMs < prev.timestampMs`.
   - Status-only provider events emit a monotonic event `timestamp` while preserving `payload.lastLocationAt`, preventing status dispatches/releases from falsely resetting GPS freshness.
5. **Staleness Detection (`staleness.ts`):** Default threshold `20,000 ms` (`STALE_LOCATION_THRESHOLD_MS`). `PRV-06` starts `OFFLINE` (45s old) and stays stale; `PRV-03` skips updates for 8 consecutive ticks out of every 12 (~28s pause) so staleness visibly appears and clears in real time.
6. **Off-Page KPI & Filter Consistency:** `useLiveSync` patches matching rows immediately and triggers a `250 ms` debounced `queryClient.invalidateQueries({ queryKey: queryKeys.requests() })` on request status events so off-page KPI counts stay exact and status-filtered tables drop transitioned rows promptly.
7. **Reconnect Resynchronization:** On SSE recovery or manual **Disconnect → Reconnect**, `useLiveSync` fetches `/api/providers`, `/api/requests`, and (if open) `/api/requests/:id` in parallel (isolating `404` on optional detail fetches while bubbling `401`), advances reconciler watermarks from the authoritative snapshot, invalidates `requests` queries, and reopens `EventSource`. Exponential backoff (`1s` up to `8s`) handles transient drops; `401` stops reconnect loops immediately.

---

## 9. Security Architecture & Production Hardening

### 9.1 Genuinely Enforced in Current Implementation
- **Server-side RBAC:** `POST /api/requests/:id/cancel` enforces `requireRole(request, 'ADMIN')` before reading the body or mutating the store (`403 FORBIDDEN` for Viewers).
- **Signed `HttpOnly` Cookies:** `ops_session` uses `<sessionId>.<hmacSha256Hex>` with `HttpOnly`, `SameSite=Lax`, `Path=/`, `Expires`, verified via `crypto.timingSafeEqual`.
- **Automatic Stale Cookie Cleanup:** When `GET /api/auth/me` returns `401` (missing, invalid, revoked, or expired cookie), it calls `clearSessionCookie` (`Max-Age=0`) so stale cookies from prior server restarts are automatically purged by the browser.
- **Salted `scryptSync` + Timing Parity:** Seeded passwords use salted 64-byte `scryptSync` hashes compared via `timingSafeEqual`; unknown emails run a dummy `scryptSync` verification to prevent email-enumeration timing leaks.
- **Active SSE Session Enforcement:** `GET /api/events` validates `getActiveSessionStatus(sessionId)` before every broadcast event/heartbeat and sets an `unref()`'d expiry timer to close revoked/expired streams.
- **Session Revocation on Logout & Re-Login:** `POST /api/auth/logout` and successful `POST /api/auth/login` both revoke the prior session server-side.
- **Open-Redirect Defense (`resolveNextPath`):** Rejects raw and decoded ASCII control chars, protocol-relative `//` / `/\`, dot-segment normalization (`/a/..//example.com`), cross-origin URLs, and `/login` loops while preserving encoded query params.
- **Input Bounds, Headers & Secret Hygiene:** Zod `.max()` caps (`email` 254, `password` 128, `search` 200, `reason` 240); `poweredByHeader: false`; `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`; `Cache-Control: no-store` on JSON API responses; zero `NEXT_PUBLIC_*` secrets and zero client imports from `src/lib/server/*`.

### 9.2 Simulated Only for Local Assessment
- In-memory `globalThis.__opsStore` and `store.sessions` (resets on restart, single process).
- Synthetic seeded accounts and `/login` quick-fill buttons.
- Local HTTP defaults (`SESSION_COOKIE_SECURE=false` and dev fallback `SESSION_SECRET`).
- Edge `middleware.ts` cookie-shape pre-check (full HMAC + registry validation runs in Node Route Handlers).
- Server-internal `expireSessionForTest(sessionId)` helper used strictly by Jest.

### 9.3 Production Session Cookies, CSRF Protection, and Backend Authorization
Before deploying to production, apply these hardening measures (full details in [docs/security-notes.md](docs/security-notes.md)):
- **Session Cookies:** Rename cookie with the `__Host-` prefix (`__Host-ops_session`), require `Secure` (HTTPS only), `HttpOnly`, `Path=/`, omit `Domain`, and enforce `SameSite=Lax` or `SameSite=Strict`.
- **CSRF Protection:** Validate `Origin` and `Sec-Fetch-Site` headers on all state-changing requests (`POST`/`PUT`/`PATCH`/`DELETE`) and enforce a cryptographically bound CSRF token (synchronizer or double-submit cookie) verified via `timingSafeEqual`.
- **Backend Session Store & Rotation:** Replace `globalThis.__opsStore.sessions` with Redis or a database supporting idle/absolute TTLs, session ID rotation on auth/privilege changes, periodic pruning, and pub/sub revocation across instances.
- **Secrets & KMS:** Load high-entropy signing secrets (`>= 32` random bytes) from a secret manager/KMS with startup fail-fast (no dev fallback) and versioned key rotation (`kid`).
- **Centralized Authorization & Enterprise IdP:** Centralize RBAC/ABAC policies in a shared authorization layer; replace local passwords and demo quick-fill UI with OIDC/SAML SSO + MFA.
- **Abuse, Audit & Transport Controls:** Rate-limit `/api/auth/login` and API routes, switch `scryptSync` to async `crypto.scrypt`, cap per-user SSE connections, validate `:id` length/format, emit immutable structured audit logs, enforce HSTS + strict CSP, and add `import 'server-only'` guards.

---

## 10. Testing Strategy & Verification Results

### Coverage Mapped to Assessment Section 5
1. **Request list filtering / sorting / rendering:** `store-and-simulator.test.ts` (API/store queries, clamping, summary counts) + `requests-workspace.test.tsx` (loading, 6 columns, search/status/KPI/sort/pagination, empty & error recovery).
2. **Cancel workflow & double-submit prevention:** `cancel-workflow.test.tsx` (confirmation dialog, rapid double-click lock sending 1 POST, `403`/`409` errors, Viewer read-only notice) + `api-routes.test.ts` (`400`/`401`/`403`/`404`/`409`/`200`, provider release & event broadcast) + `e2e/auth-and-cancel.spec.ts`.
3. **Auth / protected route / expired session & RBAC:** `auth-ui.test.tsx` (form validation, `SESSION_EXPIRED` global redirect, `resolveNextPath` open-redirect defenses) + `api-routes.test.ts` (cookie flags, stale cookie cleanup on `401`, logout revocation, middleware redirect) + `e2e/viewer-and-live-ops.spec.ts` (Viewer UI + direct `403` API rejection).
4. **Live event reconciliation (duplicates, outdated, staleness, reconnect resync):** `event-reconciler.test.ts` (FIFO duplicate rejection, `(sequence, timestamp)` watermarking, staleness helpers) + `use-live-sync.test.tsx` (cache patching, debounced invalidation, `lastLocationAt` preservation, reconnect resync + 404 detail isolation) + `e2e/viewer-and-live-ops.spec.ts`.

### Post-Cleanup Quality Gate Results
### Post-Cleanup Quality Gate Results

Verified against a clean `.next` build and fresh production server on port `3000` (`PORT_3000_CLEAN_BEFORE_BUILD` / `PORT_3000_CLEAN_AFTER_E2E`):

| Gate | Command | Exit Code | Result | Duration |
| --- | --- | --- | --- | --- |
| **Typecheck** | `npm.cmd run typecheck` | `0` | **PASS** — `0` errors (`strict: true`, `noUncheckedIndexedAccess: true`) | `15.99s` |
| **Lint** | `npm.cmd run lint` | `0` | **PASS** — `0` errors, `0` warnings, `0` `eslint-disable` | `67.3s` |
| **Unit & Integration** | `npm.cmd test -- --no-color` | `0` | **PASS** — `7 passed, 7 total` suites \| `41 passed, 41 total` tests \| `0` snapshots | `28.14s` (Jest `21.087 s`) |
| **Production Build** | `npm.cmd run build` | `0` | **PASS** — Next.js `15.5.31`, compiled `14.8s`, `0` errors/warnings (`9/9` static pages; `/design-system` removed) | `94.27s` |
| **Playwright E2E** | `npm.cmd run test:e2e` | `0` | **PASS** — `2 passed` (`auth-and-cancel.spec.ts` `6.7s`, `viewer-and-live-ops.spec.ts` `3.8s`), `0` failed, `0` skipped | `25.09s` (PW `21.4s`) |

**Production Bundle Sizes:** `/` `27.8 kB` (`277 kB` First Load JS), `/login` `250 B` (`249 kB`), `/_not-found` `995 B` (`104 kB`), all 8 `/api/*` routes `143 B` (`103 kB`), Middleware `34.4 kB`, shared JS `103 kB`.

---

## 11. Optional Enhancements Status (Section 6)

| Enhancement | Status | Notes |
| --- | --- | --- |
| WebSocket transport | Not implemented | SSE (`GET /api/events`) implemented for unidirectional real-time updates |
| Marker clustering | Not implemented | 6 providers render clearly without overlap on the synthetic metro grid |
| Analytics charts | Not implemented | KPI summary cards provide live status breakdown |
| CSV export | Not implemented | Prioritized core filtering, sorting, pagination, and live sync |
| Docker containerization | Not implemented | Runs directly with Node.js >= 20 and `npm run build` / `npm run start` |
| CI workflow | Not implemented | All 5 quality gates run locally via npm scripts |

*Value-adds included:* light/dark theme toggle persisted in `localStorage` and pickup-to-destination route vector inside the request detail sheet.

---

## 12. Known Limitations & Assumptions (Section 8)

- **In-memory store reset:** Requests, providers, and sessions live in `globalThis.__opsStore` and reset whenever the Node.js server restarts.
- **Synthetic coordinate map:** Interactive pan/zoom/reset SVG grid plots synthetic San Francisco coordinates with no paid map API keys or external tile dependencies.
- **Local HTTP cookie default:** `SESSION_COOKIE_SECURE` defaults to `false` for local `http://localhost` evaluation; HTTPS production environments must set `true` and use `__Host-`.
- **Nested-dialog first-`Escape` quirk (Low):** Inside `RequestDetailSheet`, after cancelling via the nested `AlertDialog`, focus restores to `Close panel` and `Enter` closes the sheet, but the **first** `Escape` press is not intercepted; a second `Escape` closes the sheet.
- **Expected initial `/login` `401` probe (Low):** Loading `/login` unauthenticated performs an initial `GET /api/auth/me` check, logging one expected `401` entry in the browser console.
- **Mock-scope security caveats (Low):** Retained dev fallback `SESSION_SECRET`, unbounded `:id` echo in 404 JSON text, no periodic pruning of expired in-memory sessions or SSE listener cap, and no `server-only` package import guard.

---

## 13. AI-Assisted Development Disclosure (Section 8)

AI assistance (**Google Antigravity** with multi-agent coordination) was used during this assessment for architecture planning, modular code generation, UI component scaffolding, test authoring, independent security/architecture/QA auditing, and documentation synthesis. Every generated module, security control, synchronization rule, and bug fix was reviewed, integrated, and verified against automated TypeScript, ESLint, Jest/RTL, production build, and Playwright Chromium E2E checks.

---

## 14. Project Documentation Index

- [docs/assessment-requirements.md](docs/assessment-requirements.md) — Requirement-by-requirement traceability matrix, risks, and assumptions.
- [docs/architecture.md](docs/architecture.md) — System architecture diagram, module boundaries, contracts, and sync design.
- [docs/implementation-plan.md](docs/implementation-plan.md) — Phased implementation plan and ownership matrix.
- [docs/security-notes.md](docs/security-notes.md) — Mock session architecture, Edge vs Node enforcement, API RBAC, and production hardening guide.
- [docs/testing-report.md](docs/testing-report.md) — Automated Jest/RTL and Playwright E2E suites, execution results, and defect log.
- [docs/final-audit-report.md](docs/final-audit-report.md) — Independent audit report (compliance matrix, SOLID review, security findings, cleanup log, and verdict).
