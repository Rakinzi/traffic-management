# Dicomm Traffic

MERN + shadcn/ui replacement for the PHP Driver Logbook. First feature: administrators can **deactivate and
reactivate cars and drivers** while their historical trips and reports are preserved.

- `server/` — Express + Mongoose API (`/api`), Vitest tests
- `client/` — Vite + React + TypeScript + shadcn/ui, Vitest tests
- `docs/superpowers/` — design and implementation plan

## Run locally

Needs Node 20+ and a MongoDB on `127.0.0.1:27017` (a standalone `mongod` is fine).

```bash
cp server/.env.example server/.env    # set JWT_SECRET (16+ chars)
npm run install:all                   # once
npm run dev                           # API on :4000 and the app on http://localhost:5173
```

The API seeds an admin on first start, and the app proxies `/api` to it.
Set `UPLOAD_DIR` in `server/.env` for car photos (default `./uploads`, git-ignored).

## What it does

- Drivers: record trips (start and end mileage, client, job number, fuel), pick a car with a photo, and see every trip
  in My trips with a detail view. New trips show a map of the destination and the road distance, from OpenStreetMap,
  OSRM and Photon (free, no keys), with place suggestions that start in Zimbabwe.
- Admins: manage cars (with photos) and drivers, browse every trip on the Trips page, see charts on the dashboard and
  download mileage reports as PDF.
- Lists are paged, and the app installs as a PWA.

The first admin is created from `ADMIN_USERNAME` / `ADMIN_PASSWORD` in `server/.env` and must choose a new password
at first sign-in. In production the API refuses to start with the default or a short (<12) admin password.

## Try it with sample data

```bash
cd server
JWT_SECRET=dev-jwt-secret-dev-jwt-secret MONGODB_URI=mongodb://127.0.0.1:27017/fleet_dev npx tsx scripts/dev-seed.ts
```

This wipes and fills `fleet_dev` (local only, refuses production) with a dev admin, a dev driver, an inactive driver,
four cars, clients and a trip. The accounts are listed in `server/scripts/dev-seed.ts`.

## Tests

```bash
npm test                  # both suites; the server needs the local mongod and each test file uses a throwaway database
# or run one: cd server && npm test, cd client && npm test
```

## How deactivation works

- Cars and drivers are never deleted; `isActive` is flipped by `PATCH /api/cars/:id/status` and
  `PATCH /api/users/:id/status` (admin only), each writing a `StatusChange` history row (who, when, reason).
- Inactive cars disappear from `GET /api/cars/available` and are rejected by trip creation on the server.
- Inactive drivers cannot sign in, and live sessions stop working on their next request.
- An admin cannot deactivate themself or the last active admin.
- Reports still include inactive cars and drivers, marked Inactive.

## Deploy (Render + MongoDB Atlas)

`render.yaml` defines one web service that builds the client and API and serves both. Set `MONGODB_URI` and
`ADMIN_PASSWORD` (12+ characters) in the dashboard.

Car photos use the private `dicomm-traffic` Supabase Storage bucket when `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` are set. Otherwise they use `UPLOAD_DIR` on disk. The Render Blueprint includes a paid
persistent disk as a fallback; remove it and choose the free plan if you will always use Supabase Storage.

## Still to do

The one-off import from the PHP database needs a structure-only SQL export of that database. The helpers it will
use (`server/scripts/normalize.ts`) are done and tested.
