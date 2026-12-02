# Fleet Logbook (MERN) — Design

Date: 2026-12-02 · Status: **awaiting approval**

## Intent and why

Dicomm McCann's PHP "Driver Logbook" runs on an old shared-host PHP stack, and PHP 8.1 is already out of security support (8.2 follows on 2026-12-31). The decision is to replace it with a new MERN + shadcn/ui app. The first feature the business asked for is an **administrator function to deactivate and reactivate cars and drivers**, so people and vehicles that have left the fleet disappear from day-to-day use while their historical mileage and reports stay intact.

## Goals

- Admin can deactivate/reactivate a **car**: it no longer appears as a choice for new trips; past trips and reports still show it.
- Admin can deactivate/reactivate a **driver**: they cannot sign in and any live session stops working; their trip history stays.
- Every status change is recorded (who, when, optional reason).
- Drivers can do what they do today: sign in, pick a car, record a trip, view their own trips and total mileage.
- Existing data (drivers, cars, clients, trips back to 2020) is imported from the PHP database.
- Built to cope with very large user counts (see Scale).
- Looks like Dicomm McCann: red and near-black from the logo.

## Non-goals

- Deleting cars or drivers (deactivation replaces delete).
- Features not seen in the current app (maintenance schedules, GPS, fuel analytics) in v1.
- Mobile apps. The web UI is responsive.

## Anti-goals

- A deactivated car or driver must never silently vanish from reports.
- No usernames exposed before login (the old login lists every user in a dropdown).

## Constraints / what we know about the current app

- Pages seen as a driver: `index.php` (login), `welcome.php`, `cars.php` (11 cars), `start-trip.php`, `trips.php`.
- Trip fields: client (~90, with duplicates such as "NBS" ×2 and "PIZZA INN 2"/"PIZZA INN2"), job number, description, destination, fuelling (mileage, amount, litres), two leg times (start/end each), start mileage (pre-filled from the car's last reading), end mileage.
- Old trips store the car as text (name + plate); import must link them to car records.
- The admin screens of the old app were **not** visible (no admin login available). Admin UI is designed new.
- Database schema of the PHP app has **not** been seen. A structure-only export is still needed before the import is written.

## Approaches considered

1. **Status flag only** (`isActive`): simplest, no record of who/when.
2. **Status flag + history log** (chosen): same flag plus an append-only log of each change. Small extra cost, answers "who removed this car and when".
3. Soft delete via `deletedAt`: rejected, because "inactive" must be reversible and visible in admin lists, not look deleted.

## Design

**Stack (my calls):** React + Vite + TypeScript, shadcn/ui + Tailwind; Node + Express; MongoDB + Mongoose; Zod validation.

**Data model**
- `User` { name, username (unique), email?, passwordHash (Argon2), role: `driver`|`admin`, isActive, createdAt }
- `Car` { name, plate (unique), currentMileage, isActive }
- `Client` { name (unique, normalized) }
- `Trip` { driverId, carId, clientId, jobNumber, description, destination, fuel {mileage, amount, litres}, legs [{start,end}] ×2, startMileage, endMileage, date } — references by id, never deleted, so history survives deactivation.
- `StatusChange` { entityType: `user`|`car`, entityId, active, changedBy, reason?, at }

**Deactivation rules**
- Car inactive → excluded from the car picker and rejected by the trip-create endpoint (enforced on the server, not just hidden in the UI). Still resolvable in trips and reports.
- Driver inactive → login refused; auth middleware re-checks `isActive` on every request so existing sessions die immediately.
- Admin cannot deactivate their own account or the last active admin.
- Reactivation flips the flag and logs a `StatusChange`.

**Auth:** typed username/email + password (no dropdown); generic error message; Argon2; JWT in httpOnly, Secure, SameSite cookie; rate limiting per account and per IP; one sign-in form for all roles, role decides what you see.

**Admin UI (shadcn):** Cars and Drivers pages, each a server-paginated data table with search, an Active/Inactive/All filter, a status badge, a Deactivate/Reactivate action behind a confirm dialog (with optional reason), and a history side panel. Reports page: mileage by driver/car over a date range, including inactive ones (marked).

**Driver UI:** vehicle picker (active cars only), trip form, my-trips list with total mileage.

**Scale:** server-side pagination on every list; indexes on `User.username`, `User.isActive`, `Trip.driverId+date`, `Trip.carId+date`, `Car.isActive`; reports aggregate by date range in the database.

**Branding:** reuse the palette from the sibling `ticketing-system` project (`app/static/css/app.css`), so both Dicomm apps match. Primary red `#E82828` (hover `#B02020` light / `#F72600` dark). Light theme: background `#F7F7F7`, surface `#FFFFFF`, text `#101010`, muted `#6F7376`. Dark theme: background `#101010`, surface `#171717`, surface-2 `#202020`, text `#F5F5F5`, muted `#939393`. Font: Fira Sans (Fira Code for numbers/plates). These map onto shadcn's CSS variables (`--primary`, `--background`, `--card`, `--muted-foreground`), with light and dark modes. Logo: `dicom-logo-transparent.png` from that project, or the old app's logo (a red `#F02030`-ish DICOMM wordmark, measured from the image) if the business prefers.

**Import:** a one-off script reads a MySQL dump/export, merges duplicate clients, creates cars from the distinct car names/plates, links trips to cars and drivers, and reports anything it could not match. Old passwords are not trusted: imported drivers get a forced password reset.

## Left to the builder

Folder layout, test setup, exact table columns, import script details once the schema is seen, report layout.

## Open items needing the user

1. Structure-only SQL export of the PHP database (for the import).
2. Official brand hex values, if they exist.
3. Hosting target for the new app and MongoDB.
