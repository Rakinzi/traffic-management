# Fleet Logbook (MERN) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the PHP Driver Logbook with a MERN + shadcn/ui app whose first feature is admin deactivate/reactivate of cars and drivers, with history preserved.

**Architecture:** Monorepo with `server/` (Express + Mongoose, REST under `/api`) and `client/` (Vite React SPA, shadcn/ui). Cookie-JWT auth; every list is server-paginated; deactivation is a flag plus an append-only `StatusChange` log, enforced server-side.

**Tech Stack:** Node 22, TypeScript, Express, Mongoose, Zod, argon2, jsonwebtoken, express-rate-limit, Vitest + supertest + mongodb-memory-server; Vite, React, Tailwind, shadcn/ui, TanStack Query, React Router.

**Spec:** `docs/superpowers/specs/2026-12-02-fleet-logbook-design.md`

## Global Constraints

- Cars and drivers are never deleted; deactivation only.
- Roles: `driver` | `admin`. One sign-in form; no username dropdown; one generic login error for wrong user or wrong password.
- Passwords hashed with Argon2; session is a JWT in an httpOnly, Secure (in production), SameSite=Lax cookie.
- Auth middleware re-reads `isActive` from the database on every request.
- Admin cannot deactivate themself or the last active admin.
- Inactive car: absent from the car picker and rejected by trip creation (server-side). Still resolvable in trips and reports.
- All list endpoints take `page`, `pageSize` (max 100), `q`, and `status=active|inactive|all`.
- Indexes: `User.username`, `User.isActive`, `Trip.driverId+date`, `Trip.carId+date`, `Car.isActive`, `Car.plate` (unique).
- Theme: primary `#E82828`; light bg `#F7F7F7`, surface `#FFFFFF`, text `#101010`, muted `#6F7376`; dark bg `#101010`, surface `#171717`, text `#F5F5F5`, muted `#939393`; font Fira Sans, Fira Code for plates and numbers.
- Every call-to-action (login, save, deactivate, reactivate, submit trip, run report, add user, reset password) uses the shared `<LoadingButton>`: while its request is pending it shows a spinner, is disabled (no double submit), and keeps its width; it restores on success or error. Data-loading screens use shadcn `Skeleton` rows, never a blank page. Respect `prefers-reduced-motion` (spinner becomes a static "…" indicator).
- Commit messages carry no Co-Authored-By trailer.

## Review Focus

1. Driver deactivated while logged in: their next request must return 401, not succeed on the cached token.
2. Two admins deactivate the last two active admins concurrently, or one deactivates the other twice: the last active admin must remain active.
3. Trip start mileage lower than the car's current mileage, or end mileage below start mileage: reject with a clear 422.
4. Deactivating an already-inactive car (or reactivating an active one): no duplicate `StatusChange`, response is 200 with current state.
5. Searching or paginating with `pageSize=100000`, negative `page`, or regex characters in `q`: clamped or escaped, never a crash or full-table dump.

---

### Task 1: Server scaffold, config, database, health

**Files:**
- Create: `server/package.json`, `server/tsconfig.json`, `server/vitest.config.ts`, `server/src/config.ts`, `server/src/db.ts`, `server/src/app.ts`, `server/src/index.ts`, `.gitignore`, `server/.env.example`
- Test: `server/tests/health.test.ts`, `server/tests/helpers.ts`

**Interfaces:**
- Produces: `createApp(): Express`; `connectDb(uri: string): Promise<void>`; `config` object `{ port, mongoUri, jwtSecret, cookieSecure, adminSeed }`; test helper `setupTestDb(): void` (starts mongodb-memory-server, clears collections after each test) and `agentWithLogin(app, role): Promise<{ agent, user }>` (added in Task 2).

- [ ] **Step 1: Write failing test** `GET /api/health` returns 200 `{ ok: true }`.
- [ ] **Step 2: Run** `cd server && npx vitest run tests/health.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** the files above; `config.ts` validates env with Zod and throws on a missing `JWT_SECRET`; `createApp` mounts `helmet`, `express.json({limit:'100kb'})`, `cookie-parser`, `/api/health`, and a JSON error handler.
- [ ] **Step 4: Run** the test — Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): scaffold express app with health check`.

### Task 2: Users and authentication

**Files:**
- Create: `server/src/models/user.ts`, `server/src/middleware/auth.ts`, `server/src/middleware/rateLimit.ts`, `server/src/routes/auth.ts`, `server/src/seed.ts`
- Modify: `server/src/app.ts`, `server/tests/helpers.ts`
- Test: `server/tests/auth.test.ts`

**Interfaces:**
- Produces: `User` model `{ name, username (unique, lowercase), email?, passwordHash, role, isActive, mustChangePassword }`; `requireAuth` (sets `req.user: { id, role }`, 401 if no cookie, bad token, user missing, or `isActive === false`); `requireRole(role)`; `POST /api/auth/login {username,password}`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`; `seedAdmin()` from env on startup if no admin exists.
- Consumes: `createApp`, `setupTestDb` (Task 1).

- [ ] **Step 1: Write failing tests** in `auth.test.ts`: login success sets cookie and `/me` returns role; wrong password and unknown username both return 401 with identical body; **inactive driver login returns 401 same body**; **driver deactivated after login gets 401 on `/me` (Review Focus 1)**; 11th failed login in a minute from one IP returns 429; `mustChangePassword` users can only call `change-password` and `me`.
- [ ] **Step 2: Run** `npx vitest run tests/auth.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the files; login does a dummy Argon2 verify when the user is not found, to equalise timing; JWT carries `sub` and 8h expiry only (no role trust; role read from DB each request).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): user model and cookie-jwt auth`.

### Task 3: Cars and list helpers

**Files:**
- Create: `server/src/models/car.ts`, `server/src/services/pagination.ts`, `server/src/routes/cars.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/cars.test.ts`, `server/tests/pagination.test.ts`

**Interfaces:**
- Produces: `Car` model `{ name, plate (unique, uppercase), currentMileage, isActive }`; `parseListQuery(query): { page, pageSize, q, status }` (clamps `page>=1`, `1<=pageSize<=100`, escapes regex in `q`); `paginated<T>(items, total, page, pageSize)` shape `{ items, total, page, pageSize }`; `GET /api/cars` (admin: all statuses; supports filters), `GET /api/cars/available` (any signed-in user, active only, no pagination needed beyond max 100 per page), `POST /api/cars` and `PATCH /api/cars/:id` (admin).
- Consumes: `requireAuth`, `requireRole` (Task 2).

- [ ] **Step 1: Write failing tests**: `parseListQuery` clamps `pageSize=100000` to 100 and `page=-3` to 1, and escapes `.*` in `q` (Review Focus 5); `/available` excludes inactive cars; non-admin `POST /api/cars` is 403; duplicate plate is 409.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** with `Car.find` using `escapeRegex(q)` against name and plate, sorted by name.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): cars API with safe pagination`.

### Task 4: Deactivate / reactivate with history

**Files:**
- Create: `server/src/models/statusChange.ts`, `server/src/services/status.ts`, `server/src/routes/users.ts`
- Modify: `server/src/routes/cars.ts`, `server/src/app.ts`
- Test: `server/tests/status.test.ts`

**Interfaces:**
- Produces: `StatusChange` model `{ entityType: 'user'|'car', entityId, active, changedBy, reason?, at }`; `setActive(entityType, entityId, active, actorId, reason?): Promise<{ changed: boolean, doc }>` (writes the flag and log in a Mongo transaction; no-op with `changed:false` if already in that state); `PATCH /api/cars/:id/status {active, reason?}`; `PATCH /api/users/:id/status {active, reason?}`; `GET /api/cars/:id/history`, `GET /api/users/:id/history`; `GET /api/users` (admin, paginated, filters), `POST /api/users`, `PATCH /api/users/:id` (admin).
- Consumes: `Car`, `User`, `requireRole`, `parseListQuery`.

- [ ] **Step 1: Write failing tests**: deactivate car → `isActive` false and one `StatusChange` with actor and reason; repeating the call returns 200 and still one log entry (Review Focus 4); reactivate logs a second entry; admin deactivating self is 409; deactivating the last active admin is 409; **two concurrent deactivations of the last two admins leave one active (Review Focus 2)**; history endpoint returns entries newest-first.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the last-admin guard inside the same transaction by counting active admins excluding the target and aborting if zero.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): deactivate/reactivate cars and drivers with history`.

### Task 5: Clients and trips

**Files:**
- Create: `server/src/models/client.ts`, `server/src/models/trip.ts`, `server/src/routes/trips.ts`, `server/src/routes/clients.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/trips.test.ts`

**Interfaces:**
- Produces: `Client { name (unique, normalized: trimmed, case-folded key) }`; `Trip { driverId, carId, clientId?, jobNumber?, description?, destination, fuel?{mileage,amount,litres}, legs[{start,end}] (max 2, "HH:mm"), startMileage, endMileage, date }`; `POST /api/trips` (driver; startMileage defaults to car's `currentMileage`; updates `Car.currentMileage` to `endMileage`); `GET /api/trips/mine` (paginated, includes `totalMileage` for the driver); `GET /api/clients` (search by `q`, max 100).
- Consumes: `Car`, `requireAuth`, `parseListQuery`.

- [ ] **Step 1: Write failing tests**: creating a trip on an **inactive car is rejected 409** and on an active car is 201; `endMileage < startMileage` is 422 and `startMileage < car.currentMileage` is 422 (Review Focus 3); trips for a car deactivated later still list under `/trips/mine` with the car name; `totalMileage` equals the sum of `endMileage - startMileage`; a driver cannot read another driver's trips.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** with Zod request schemas; the car update uses `findOneAndUpdate` with `isActive:true` in the filter so a concurrent deactivation can't slip a trip in.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): clients and trip recording`.

### Task 6: Reports

**Files:**
- Create: `server/src/routes/reports.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/reports.test.ts`

**Interfaces:**
- Produces: `GET /api/reports/mileage?from=YYYY-MM-DD&to=YYYY-MM-DD&groupBy=driver|car` (admin) returning `[{ id, name, isActive, trips, distance }]`, aggregated in MongoDB; max range 366 days (422 beyond), `from > to` is 422.
- Consumes: `Trip`, `Car`, `User`.

- [ ] **Step 1: Write failing tests**: rows for **deactivated** cars and drivers are still returned with `isActive:false`; distances sum correctly; out-of-range and inverted dates are 422; non-admin is 403.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** with `$match` on date, `$group` by `carId` or `driverId`, `$lookup` for name and status.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): mileage reports`.

### Task 7: Client scaffold, theme, auth screens

**Files:**
- Create: `client/` (Vite React TS), `client/src/lib/api.ts`, `client/src/auth/AuthProvider.tsx`, `client/src/pages/Login.tsx`, `client/src/pages/ChangePassword.tsx`, `client/src/components/AppShell.tsx`, `client/src/components/ProtectedRoute.tsx`, `client/src/index.css` (theme tokens), `client/src/assets/dicom-logo-transparent.png` (copied from `../ticketing-system/app/static/`), Fira Sans/Code fonts
- Test: `client/src/pages/Login.test.tsx`

**Interfaces:**
- Produces: `<LoadingButton loading?: boolean, onClick?: () => Promise<unknown>>` in `client/src/components/LoadingButton.tsx` (if `onClick` returns a promise it manages its own pending state; shows spinner, `aria-busy`, disabled; test in `LoadingButton.test.tsx` asserts a second click while pending does not call the handler twice and the label stays mounted); `<TableSkeleton rows cols>` in `client/src/components/TableSkeleton.tsx`; `api<T>(path, init?): Promise<T>` (JSON, credentials included, throws `ApiError {status, message}`); `useAuth(): { user, login(u,p), logout(), loading }`; `<ProtectedRoute role?>`; shadcn components installed: button, input, label, card, table, badge, dialog, textarea, select, dropdown-menu, sheet, sonner, form.
- Consumes: Task 2 endpoints.

- [ ] **Step 1: Write failing tests**: `LoadingButton` as described above; the Sign in button shows its spinner while the login request is pending; Login shows a typed username field (no `<select>`), shows the server's generic error on 401, and on success navigates by role (`admin` → `/admin/cars`, `driver` → `/vehicles`).
- [ ] **Step 2: Run** `cd client && npx vitest run` — Expected: FAIL.
- [ ] **Step 3: Implement**; map the Global Constraints theme to shadcn CSS variables for `:root` and `.dark`; theme toggle in `AppShell`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): scaffold, dicomm theme, login`.

### Task 8: Admin Cars and Drivers pages

**Files:**
- Create: `client/src/pages/admin/Cars.tsx`, `client/src/pages/admin/Drivers.tsx`, `client/src/components/admin/EntityTable.tsx`, `client/src/components/admin/StatusDialog.tsx`, `client/src/components/admin/HistorySheet.tsx`
- Test: `client/src/pages/admin/Cars.test.tsx`

**Interfaces:**
- Produces: `<EntityTable<T>>` props `{ endpoint, columns, onAdd? }` handling search, Active/Inactive/All filter, server pagination; `<StatusDialog entity target active onDone>` (confirm + optional reason); `<HistorySheet entityType id>`.
- Consumes: Tasks 3 and 4 endpoints.

- [ ] **Step 1: Write failing tests**: the table shows `TableSkeleton` while loading; the dialog's confirm button shows its spinner and is disabled while the `PATCH` is pending; active row shows a "Deactivate" action, inactive row shows an "Inactive" badge and "Reactivate"; confirming calls `PATCH …/status` with `{active:false, reason}`; a 409 from the server (e.g. last admin) is shown in the dialog and the row is unchanged.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement**; the table refetches after a status change; Drivers page also has add-driver and reset-password (sets `mustChangePassword`).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): admin cars and drivers with deactivate/reactivate`.

### Task 9: Driver screens

**Files:**
- Create: `client/src/pages/driver/Vehicles.tsx`, `client/src/pages/driver/NewTrip.tsx`, `client/src/pages/driver/MyTrips.tsx`
- Test: `client/src/pages/driver/NewTrip.test.tsx`

**Interfaces:**
- Consumes: `GET /api/cars/available`, `GET /api/clients`, `POST /api/trips`, `GET /api/trips/mine`.

- [ ] **Step 1: Write failing tests**: the vehicle picker shows skeleton cards while loading; the trip "Enter" button spins and blocks a second submit; the form pre-fills start mileage from the chosen car; submitting with end < start shows the 422 message; a car deactivated mid-session shows the server's 409 and offers to go back to the picker.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the three pages; clients use a searchable combobox (server search), not a 90-item dropdown.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): driver vehicle picker, trip form, my trips`.

### Task 10: Admin reports page

**Files:**
- Create: `client/src/pages/admin/Reports.tsx`
- Test: `client/src/pages/admin/Reports.test.tsx`

- [ ] **Step 1: Write failing test**: "Run report" shows its spinner while pending and the results area shows a skeleton; inactive cars/drivers appear with an "Inactive" badge; a date range over 366 days shows the validation message.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** a date-range + group-by control and a table (chart optional, not in v1).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(client): mileage report page`.

### Task 11: Import from the PHP database

**Blocked until the structure-only SQL export is provided.**

**Files:**
- Create: `server/scripts/import-php.ts`, `server/scripts/normalize.ts`
- Test: `server/tests/import.test.ts`

**Interfaces:**
- Produces: `normalizeClientName(raw: string): string` (trim, collapse spaces, case-fold; merges "PIZZA INN 2"/"PIZZA INN2" via a space-insensitive key); `parseCarLabel(label: string): { name, plate }` (e.g. "Toyota Fielder AGI2489" → plate `AGI2489`); `importAll(source, db): Promise<{ matched, unmatched: Row[] }>` (idempotent).

- [ ] **Step 1: Write failing tests** with fixture rows from the observed data: duplicate clients merge ("NBS" ×2, "Population Services Zimbabwe" ×2); car labels split into name + plate; trips link to cars and drivers; unmatched rows are reported not dropped; running twice creates no duplicates; imported users get `mustChangePassword: true` and random unusable hashes.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** once the schema is known; the reader takes a MySQL dump file path.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(server): one-off PHP data import`.

### Task 12: Deployment config

**Files:**
- Create: `render.yaml` (or host-specific equivalent), `README.md`
- Modify: `server/src/app.ts` (serve `client/dist` in production, SPA fallback)

- [ ] **Step 1: Write failing test**: in production mode a non-`/api` path returns `index.html`; `/api/unknown` still returns JSON 404.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** and document env vars (`MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NODE_ENV`).
- [ ] **Step 4: Run full suite** `npm test` in `server/` and `client/` — Expected: all PASS.
- [ ] **Step 5: Commit** `chore: deployment config and readme`.

---

## Self-review notes

- Spec coverage: deactivate/reactivate and history (T4), login rules (T2), pagination/indexes/scale (T3, constraints), driver flows (T5, T9), reports incl. inactive (T6, T10), branding (T7), import (T11, blocked on schema), hosting (T12, host still to be confirmed).
- Hosting target remains an open item from the spec; T12 assumes Render + MongoDB Atlas (as in `ticketing-system`) until told otherwise.
