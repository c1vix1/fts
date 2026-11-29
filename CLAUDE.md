# CLAUDE.md — Filament Tracking System (FTS)

This file summarizes the current architecture, completed work, known bugs, coding conventions, and planned roadmap for **FTS** so future sessions can pick up immediately.

---

## 1. Project Overview & Target Use Case
- **Purpose**: Track 3D printing filament spools, remaining weights, print usage history, and OpenTag3D QR tags.
- **Target Deployment**: Self-hosted **Docker** container (intended for publishing to `ghcr.io`) configured via **environment variables** (`ENV` vars) with persistent SQLite storage. *(Now initialized as a Git repository; `.next`/`prisma/dev.db` are gitignored.)*
- **Explicit Scope Exclusion**: **No Bambu Lab integration** (per user decision).

---

## 2. Tech Stack
- **Framework**: Next.js `14.2.35` (App Router)
- **Language**: TypeScript (`strict: true`, `@/*` path alias mapped to `./src/*`)
- **UI**: React `18.2.0`, Tailwind CSS `3.4.0`
- **Database / ORM**: SQLite (`prisma/dev.db`) via Prisma `^5.10.0` (generated client `5.22.0`)
- **Dates**: `date-fns` `^3.6.0`
- **QR Scanning & Generation**: `jsqr` `^1.4.0`, `qrcode` `^1.5.4`
- **Linting & Testing**: ESLint `8.57.1` (`eslint-config-next@14.2.35`), Vitest `3.2.7`, React Testing Library `^16.3.3`, `jsdom`

---

## 3. Common Commands
Run from `c:\Users\calvi\OneDrive\Documents\AA_Projects\fts` (note: Windows PowerShell 5.1 does not support `&&`; use `;` or separate commands):

```bash
npm run dev          # Start dev server (http://localhost:3000)
npm run lint         # Run ESLint (.eslintrc.json)
npm run typecheck    # Run tsc --noEmit
npm test             # Run Vitest suite once (vitest run)
npm run test:watch   # Run Vitest in watch mode
npm run build        # Production build (self-hosted Inter font, no network fetch)
npm run db:push      # Sync Prisma schema to SQLite and regenerate client
npm run db:studio    # Open Prisma Studio
```

---

## 4. Architecture & File Map

### Database (`prisma/schema.prisma` & `src/lib/prisma.ts`)
- **`User`** (new): `id` (cuid), `username` (unique), `passwordHash`, `isAdmin` (default false), `createdAt`, `updatedAt`, `filaments[]`.
- **`Filament`**:
  - `id` (cuid), `userId?` (nullable, FK to `User`, cascade delete), `name`, `brand`, `material`, `color`, `colorHex?`, `diameter` (default `1.75`), `weight` (default `1000`), `remaining` (default `1000`), `price?`, `purchaseDate?`, `notes?`, `tagId?` (`@unique`), `location` (default `Storage`), `locationDetail?`, `createdAt`, `updatedAt`, `usages[]`.
  - Indexes on `userId`, `brand`, `material`, `color`, `location`.
  - Note: SQLite URL is configured via `env("DATABASE_URL")` (see Docker section).
- **`Usage`**:
  - `id` (cuid), `filamentId` (cascade delete on `Filament`), `amount`, `project?`, `notes?`, `usedAt`, `createdAt`.
  - Indexes on `filamentId`, `usedAt`.

### API Routes (`src/app/api/`)
- `GET /api/filaments?tagId=` — List filaments newest-first (optionally filtered by `tagId`).
- `POST /api/filaments` — Create filament; auto-generates `tagId` (`OT3D-<MAT>-<HEX>`) if omitted; returns `409` on duplicate `tagId` (`P2002`).
- `GET /api/filaments/[id]` — Fetch single filament (`404` if missing).
- `PUT /api/filaments/[id]` — Update filament (preserves `purchaseDate` when omitted; normalizes empty `tagId` to `null`; returns `409` on duplicate `tagId`).
- `DELETE /api/filaments/[id]` — Delete filament (cascades to `Usage`).
- `GET /api/usages?filamentId=&limit=` — List usage records with filament summary (`usedAt` desc).
- `POST /api/usages` — Validate `filamentId` and positive `amount <= remaining`, create `Usage` and decrement `Filament.remaining` inside `prisma.$transaction`.
- `DELETE /api/usages/[id]` — Delete `Usage` and restore `Filament.remaining` inside `prisma.$transaction`.
- `POST /api/opentag3d/resolve` — Parse an OpenTag3D QR payload, fetch remote Web API URLs safely (blocks localhost/private IP ranges, 5s timeout), match existing `Filament` by `tagId`, and return `{ parsed, matchedFilament, filamentDraft, warning? }`.

### OpenTag3D Support (`src/lib/opentag3d.ts`)
Implements OpenTag3D spec `2.004` (`https://opentag3d.info/spec.json`):
- **Supported QR payload formats**:
  1. Direct OpenTag3D JSON (`tag_version`, `material`, `material_mod`, `manufacturer`, `color_name`, `color_1`, `serial`, `sku`, `barcode`, `diameter`, `weight`, etc.)
  2. OpenTag3D Web API wrapper JSON (`opentag_version`, `tag_data`, `price`, `notes`)
  3. Binary `application/opentag3d` (`0x00`–`0xDF` memory map) as Base64, `data:application/opentag3d;base64,...`, or Hex
  4. OpenTag3D `data_url` / HTTP(S) URLs (including protocol-less URLs like `pfil.us?i=8078-RQSR`)
- **Helpers**:
  - `generateOpenTag3DId(material?)` — Generates `OT3D-<MAT>-<6-HEX>` IDs.
  - `buildOpenTag3DJson(filament)` — Builds OpenTag3D JSON for QR generation.
  - `openTag3DToFilamentDraft(tag)` — Converts parsed tag metadata to `FilamentFormData`.

### Shared options (`src/lib/filament-options.ts`)
- `MATERIALS`, `DIAMETERS`, `FILAMENT_COLORS` (named colour → hex), `FILAMENT_LOCATIONS` (AMS / External / Storage / Used).
- `normalizeHex`, `resolveColorHex`, `colorNameForHex`, `normalizeColorHex`, `normalizeLocation`, `normalizeLocationDetail`, `isLowStock`, `getLocationOption`, `isFilamentLocation`.
- Used by `FilamentForm`, `FilamentCard`, the filament API routes, and `opentag3d.ts`.

### Auth (`src/lib/auth.ts`, `src/middleware.ts`, `src/app/api/auth/*`)
- `src/lib/auth.ts` — `hashPassword`/`verifyPassword` (bcryptjs), JWT sign/verify (jose), `getSession`/`requireUser`, cookie helpers, `userCount`.
- `src/middleware.ts` — protects all routes except `/`, `/login`, `/setup`, `/register`, `/api/auth/*`; redirects unauthenticated to `/`; redirects authenticated away from login.
- API routes: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/setup-allowed`, `POST /api/auth/setup` (bootstrap first admin + backfill legacy filaments).
- Admin-only user management: `GET/POST /api/auth/users`, `PUT/DELETE /api/auth/users/[id]`, and `/admin/users` page.
- All data API routes now filter by the logged-in user's `userId`.

### Docker / Deployment
- `next.config.js` — `output: 'standalone'`.
- `Dockerfile` — multi-stage build (deps → builder → runner), full `node:20` base (OpenSSL included), non-root user, copies standalone + static + Prisma CLI for runtime `db push` (non-fatal). (Requires `public/` to exist; added `public/.gitkeep`.)
- `docker-entrypoint.sh` — runs `node node_modules/prisma/build/index.js db push --skip-generate`, then starts `node server.js`.
- `compose.yml` / `docker-compose.yml` - `fts` service, port 3000, named volume `fts_data` at `/data`, `DATABASE_URL=file:/data/dev.db`. Ships the existing `prisma/dev.db` into the image (volume pre-populated on first run) so current spool data is kept.
- `.dockerignore` — excludes node_modules, .next, .git, .env, docs (keeps prisma/dev.db so it ships in the image).
- `.env.example` — `DATABASE_URL="file:./dev.db"` (local) / `file:/data/dev.db` (container).
- `.github/workflows/docker.yml` — builds & pushes to `ghcr.io` on push to main/master/tags.
- `install.md` — step-by-step Arcane/Docker installation guide.
- `prisma/schema.prisma` — datasource `url = env("DATABASE_URL")`.

### Pages & Components
- `src/app/layout.tsx` — Root layout with `Navigation` and self-hosted `Inter` font (latin + latin-ext, `next/font/local`).
- `src/app/page.tsx` — Login page (username/password). Redirects to `/home` when authenticated.
- `src/app/setup/page.tsx` — One-time bootstrap: creates the first admin account (only when zero users exist) and backfills legacy filaments.
- `src/app/home/page.tsx` — Inventory dashboard (moved from `/`); renders `FilamentList`.
- `src/components/FilamentList.tsx` — Inventory dashboard with search + filters (material, brand, color, location, low stock), dismissible low-stock banner, Add/Edit modal (`FilamentForm.tsx`), cards (`FilamentCard.tsx`), QR modal (`FilamentQrModal.tsx`).
- `src/app/usage/page.tsx` — Record Usage & Usage History tabs (`UsageForm.tsx`, `UsageHistory.tsx`, Quick Record sidebar).
- `src/app/scan/page.tsx` -> `src/components/QrScanner.tsx` — Live camera QR scanner (`jsqr`), QR image upload, paste/hardware scanner input, spool matching/linking/creation, and direct usage logging. Scan results open in a `Modal` with Info/Record-usage tabs.
- `src/components/Navigation.tsx` — Sticky top nav (`Inventory`, `Record Usage`, `Scan QR`).
- `src/components/Modal.tsx` — Shared dialog shell: React portal into `document.body`, Escape-to-close, body scroll lock, and a bottom-sheet layout on phones. Use this for every popup (never nest a `fixed inset-0` overlay inside a `space-y-*` container).
- `src/components/NfcControls.tsx` — Web NFC read (text/URL/`application/opentag3d` binary) and write (OpenTag3D JSON as text record) with unsupported-browser messaging.

---

## 5. Summary of Work Completed
1. **Tooling & Security Upgrade**:
   - Upgraded `next` from `14.2.0` to `14.2.35`.
   - Added `.eslintrc.json` (`next/core-web-vitals`, `next/typescript`) and fixed TypeScript form error-map types and unused `catch` bindings across API routes and components.
   - Set up Vitest (`vitest.config.ts`, `vitest.setup.ts`) and wrote **14 test files / 54 tests** covering all API routes (mocked Prisma), OpenTag3D parsing/generation, `/scan` flow, and components.
2. **OpenTag3D QR Workflow**:
   - Added `tagId` to `Filament` schema and synced `prisma/dev.db`.
   - Built `src/lib/opentag3d.ts`, `POST /api/opentag3d/resolve`, `QrScanner.tsx`, and `/scan` page so scanning a QR tag identifies the spool (or lets you link/create one) and logs filament usage immediately.
   - Added `FilamentQrModal.tsx` on each spool card to preview/download a PNG QR code or copy OpenTag3D JSON.
   - Added auto-generated, editable `OpenTag3D Tag ID` fields (`OT3D-<MAT>-<HEX>`) in both `FilamentForm.tsx` and `FilamentQrModal.tsx`, with `409` duplicate-ID protection in the API.
3. **Filament Inventory Overhaul & Bug Fixes**:
   - Fixed the 3 known bugs: modal white bar (shared `Modal` portal), usage time zone (local → UTC), low-stock colour conditional.
   - Added spool **location tracking** (`AMS` / `External` / `Storage` / `Used` + detail text) to schema, API, form, and card.
   - Added **HEX colour support**: named swatches, `<input type="color">` picker, hex input, `colorHex` field, swatch resolution in cards/usage history/OpenTag3D JSON.
   - Replaced the stats banner with **search + filters** (material, brand, colour, location, low stock) and a **dismissible low-stock alert banner**.
   - Cards now show both **Bought …** and **Last used …** (inventory API includes latest usage).
   - **Mobile polish**: hamburger nav, bottom-sheet modals, touch targets, responsive grids.
   - **Loading resilience**: self-hosted `Inter` (no build-time fetch), 20s `AbortController` timeout + Retry button.
   - **Popup stability**: `scrollbar-gutter: stable` + html background to prevent horizontal shift/white bar when modals open.
   - **Scan result tabs**: after a scan, "Info" and "Record usage" tabs let you either inspect the spool/tag details or log usage.
   - **Location detail as dropdowns**: AMS uses Zone (AMS 1–4) + Spool (Slot 1–4) selects; Storage uses Zone/Spool selects; External keeps a free-text field. Location detail and notes revert to their previous value if cleared (cannot be emptied once set).
   - **NFC (read + write)**: `NfcControls` component using `NDEFReader` — reads text/URL/`application/opentag3d` binary records and feeds them into the existing scan flow; writes the OpenTag3D JSON payload as a text record. Integrated into `/scan` and the QR modal, with unsupported-browser messaging.
   - Untracked `.next`/`prisma/dev.db` and replaced the one-line `.gitignore`.
4. **Authentication System (multi-user)**:
   - Added `User` model (username, passwordHash, isAdmin) and nullable `userId` FK on `Filament` (cascade delete).
   - Auth lib: bcryptjs password hashing, JWT sessions (jose) in httpOnly cookies, `getSession`/`requireUser`.
   - Middleware protects all routes except `/`, `/login`, `/setup`, `/register`, `/api/auth/*`; redirects unauthenticated to `/`.
   - Pages: `/` login, `/setup` one-time bootstrap (creates first admin + backfills legacy filaments), `/home` (moved inventory).
   - API: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/setup-allowed`, `POST /api/auth/setup`.
   - All data API routes (`/api/filaments`, `/api/usages`, `/api/opentag3d/resolve`) filter by the logged-in user's `userId`.
   - Admin-only user management: `GET/POST /api/auth/users`, `PUT/DELETE /api/auth/users/[id]`, `/admin/users` page (create, reset password, set admin, delete; can't delete self). No public registration.
   - Navigation shows signed-in user, a Sign out button, and an admin Users link.

*Last verified status: `npm run lint`, `npm run typecheck`, `npm test` (14 files, 54 tests), and `npm run build` all pass. Recent sessions: fixed the 3 known bugs, completed the filament inventory overhaul (location tracking, HEX colours, search/filters, dismissible low-stock banner, last-used display, mobile nav, self-hosted font, client-side load timeout, popup stability), added NFC read/write support, and added multi-user authentication (login/setup, protected routes, data isolation).*

---

## 6. Known Issues — Resolved
1. **White undarkened bar at top of Filament tab popups** — *Fixed.* Root cause was the modal's `fixed inset-0` overlay living inside the `space-y-6` container, so `margin-top: 1.5rem` pushed it down 24px. Added `src/components/Modal.tsx` (portal to `document.body`, Escape to close, scroll lock, bottom-sheet on mobile) and switched `FilamentList`, `FilamentQrModal`, and `/usage` to it. Structural fix, so ancestor margins/`overflow-hidden` can no longer clip or offset dialogs.
2. **Wrong Time Zone in Usage Logging** — *Fixed.* `UsageForm.tsx` seeds `usedAt` with local wall-clock time (`format(new Date(), "yyyy-MM-dd'T'HH:mm")`), validates it, and submits `new Date(usedAt).toISOString()` so the API stores the correct UTC instant for the time the user picked.
3. **Low stock count shows red when 0** — *Fixed.* Colour is conditional: `text-red-600` only when `lowStock > 0`, otherwise `text-gray-900`.

4. **First visit never finishes loading** — *Mitigated.* The dev compile could hang on the `next/font/google` Inter fetch (and stale `.next` artifacts synced through OneDrive); switched to self-hosted `Inter` via `next/font/local` and added a 20s `AbortController` timeout + Retry button in `FilamentList` so the inventory fetch can never spin forever. Also untracked `.next`/`prisma/dev.db` and replaced the one-line `.gitignore`.

5. **Page shifts horizontally when a popup opens** — *Fixed.* Locking body scroll (`overflow: hidden`) removed the scrollbar and reflowed the centered content. Removed the JS `padding-right` compensation (which left a visible strip) and instead set `scrollbar-gutter: stable` plus a matching `background-color` on `html` in `globals.css`, so the gutter is always reserved and painted with the page colour. `Modal` now only toggles `overflow` on the body.

---

## 7. Planned Next Steps (Prioritized from `nextsteps.md` & `PROJECT_STATUS.md`)
1. ~~Fix the 3 known bugs~~ — **Done** (see Section 6).
2. **Inventory UI & Tracking Overhaul** — *Core overhaul done (location tracking, HEX colours, search/filters, dismissible low-stock banner, last-used display, mobile nav). Remaining:* NFC tag support (below), plus custom logo (provided by user) and further mobile polish.
   - ~~Replace tracking stats banner~~ with **filament search & filters** ✅
   - ~~Move low stock to a dismissible alert banner~~ ✅
   - ~~Spool location tracking~~ (AMS / External / Storage / Used + detail) ✅
   - ~~More color options with HEX codes~~ (picker + swatches + hex input) ✅
   - ~~Mobile-friendly polish~~ (partial: nav menu, bottom-sheet modals, touch targets) — keep iterating
3. ~~**NFC Tag Support (Read & Write)**~~ — **Done.** `NfcControls` component using `NDEFReader`: reads text/URL/`application/opentag3d` binary records into the existing scan flow; writes the OpenTag3D JSON payload as a text record. Integrated into `/scan` and the QR modal, with clear messaging on unsupported browsers.
4. ~~**Environment Variables & Docker Deployment (`ghcr.io`)**~~ — **Done.** Schema uses `env("DATABASE_URL")`, `.env.example` added, `output: 'standalone'`, multi-stage `Dockerfile`, `docker-entrypoint.sh` (runtime `db push`), `compose.yml`/`docker-compose.yml` with persistent volume, `.dockerignore`, and a `ghcr.io` GitHub Actions workflow. Standalone server tested locally (page + API).
5. **Additional Robustness (from `PROJECT_STATUS.md`)**:
   - Zod schema validation on API routes, filament detail page (`/filaments/[id]`), usage record editing, pagination, CSV/JSON export & import, and E2E tests.
