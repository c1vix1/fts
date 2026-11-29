# CLAUDE.md — Filament Tracking System (FTS)

This file summarizes the current architecture, completed work, known bugs, coding conventions, and planned roadmap for **FTS** so future sessions can pick up immediately.

---

## 1. Project Overview & Target Use Case
- **Purpose**: Track 3D printing filament spools, remaining weights, print usage history, and OpenTag3D QR tags.
- **Target Deployment**: Self-hosted **Docker** container (intended for publishing to `ghcr.io`) configured via **environment variables** (`ENV` vars) with persistent SQLite storage. *(Not yet initialized as a Git repository.)*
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
npm run build        # Production build (fetches Google Font "Inter" at build time)
npm run db:push      # Sync Prisma schema to SQLite and regenerate client
npm run db:studio    # Open Prisma Studio
```

---

## 4. Architecture & File Map

### Database (`prisma/schema.prisma` & `src/lib/prisma.ts`)
- **`Filament`**:
  - `id` (cuid), `name`, `brand`, `material`, `color`, `diameter` (default `1.75`), `weight` (default `1000`), `remaining` (default `1000`), `price?`, `purchaseDate?`, `notes?`, `tagId?` (`@unique`, nullable OpenTag3D tag identifier), `createdAt`, `updatedAt`, `usages[]`.
  - Indexes on `brand`, `material`, `color`.
  - Note: SQLite URL is currently hardcoded as `"file:./dev.db"` in `prisma/schema.prisma` — needs migration to `env("DATABASE_URL")` for Docker/ENV support.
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

### Pages & Components
- `src/app/layout.tsx` — Root layout with `Navigation` and Google `Inter` font.
- `src/app/page.tsx` -> `src/components/FilamentList.tsx` — Inventory dashboard, stats cards, add/edit modal (`FilamentForm.tsx`), cards (`FilamentCard.tsx`), QR modal (`FilamentQrModal.tsx`).
- `src/app/usage/page.tsx` — Record Usage & Usage History tabs (`UsageForm.tsx`, `UsageHistory.tsx`, Quick Record sidebar).
- `src/app/scan/page.tsx` -> `src/components/QrScanner.tsx` — Live camera QR scanner (`jsqr`), QR image upload, paste/hardware scanner input, spool matching/linking/creation, and direct usage logging.
- `src/components/Navigation.tsx` — Sticky top nav (`Inventory`, `Record Usage`, `Scan QR`).
- `src/components/Modal.tsx` — Shared dialog shell: React portal into `document.body`, Escape-to-close, body scroll lock, and a bottom-sheet layout on phones. Use this for every popup (never nest a `fixed inset-0` overlay inside a `space-y-*` container).

---

## 5. Summary of Work Completed
1. **Tooling & Security Upgrade**:
   - Upgraded `next` from `14.2.0` to `14.2.35`.
   - Added `.eslintrc.json` (`next/core-web-vitals`, `next/typescript`) and fixed TypeScript form error-map types and unused `catch` bindings across API routes and components.
   - Set up Vitest (`vitest.config.ts`, `vitest.setup.ts`) and wrote **13 test files / 52 tests** covering all API routes (mocked Prisma), OpenTag3D parsing/generation, `/scan` flow, and components.
2. **OpenTag3D QR Workflow**:
   - Added `tagId` to `Filament` schema and synced `prisma/dev.db`.
   - Built `src/lib/opentag3d.ts`, `POST /api/opentag3d/resolve`, `QrScanner.tsx`, and `/scan` page so scanning a QR tag identifies the spool (or lets you link/create one) and logs filament usage immediately.
   - Added `FilamentQrModal.tsx` on each spool card to preview/download a PNG QR code or copy OpenTag3D JSON.
   - Added auto-generated, editable `OpenTag3D Tag ID` fields (`OT3D-<MAT>-<HEX>`) in both `FilamentForm.tsx` and `FilamentQrModal.tsx`, with `409` duplicate-ID protection in the API.

*Last verified status: `npm run lint`, `npm run typecheck`, `npm test` (13 files, 52 tests), and `npm run build` all pass. Most recent session fixed all three known bugs in Section 6.*

---

## 6. Known Issues — Resolved
1. **White undarkened bar at top of Filament tab popups** — *Fixed.* Root cause was the modal's `fixed inset-0` overlay living inside the `space-y-6` container, so `margin-top: 1.5rem` pushed it down 24px. Added `src/components/Modal.tsx` (portal to `document.body`, Escape to close, scroll lock, bottom-sheet on mobile) and switched `FilamentList`, `FilamentQrModal`, and `/usage` to it. Structural fix, so ancestor margins/`overflow-hidden` can no longer clip or offset dialogs.
2. **Wrong Time Zone in Usage Logging** — *Fixed.* `UsageForm.tsx` seeds `usedAt` with local wall-clock time (`format(new Date(), "yyyy-MM-dd'T'HH:mm")`), validates it, and submits `new Date(usedAt).toISOString()` so the API stores the correct UTC instant for the time the user picked.
3. **Low stock count shows red when 0** — *Fixed.* Colour is conditional: `text-red-600` only when `lowStock > 0`, otherwise `text-gray-900`.

---

## 7. Planned Next Steps (Prioritized from `nextsteps.md` & `PROJECT_STATUS.md`)
1. ~~Fix the 3 known bugs~~ — **Done** (see Section 6).
2. **Inventory UI & Tracking Overhaul**:
   - **Replace tracking stats banner** (`FilamentList.tsx`) with **filament search & filters** (material, brand, color, location, low stock).
   - **Move low stock to a dismissible alert banner** (shows when `lowStock > 0`, dismissible by user).
   - **Spool location tracking**: Add location fields on `Filament` (e.g., `In AMS`, `External`, `Storage` with Zone / Spool slot details like `Zone 1, Spool 2`, plus `Used` / empty state).
   - **More color options with HEX codes**: Add a color picker (`<input type="color">`), HEX input, and expanded named color swatches so non-CSS color names still render accurate swatches.
   - **Mobile-friendly polish**: Responsive spacing, touch targets, modal sizing, and navigation/scanner ergonomics on phones.
   - **Custom Logo**: User plans to provide their own logo (`Navigation.tsx` / `public/`).
3. **NFC Tag Support (Read & Write)**:
   - Add Web NFC (`NDEFReader`) read & write support for `application/opentag3d` NDEF binary records (Android Chrome over HTTPS) alongside QR scanning, with clear UI messaging on unsupported browsers.
4. **Environment Variables & Docker Deployment (`ghcr.io`)**:
   - Switch `prisma/schema.prisma` datasource `url` to `env("DATABASE_URL")` and add `.env.example` + `.gitignore` (ignoring `.env`, `node_modules`, `.next`, `prisma/dev.db`).
   - Add `output: 'standalone'` to `next.config.js`, a production `Dockerfile`, `.dockerignore`, and `docker-compose.yml` mounting a persistent volume for SQLite (and running `prisma db push` / migrations on startup).
   - Prepare repository & GitHub Actions workflow for publishing container images to `ghcr.io` once initialized as a Git repo.
5. **Additional Robustness (from `PROJECT_STATUS.md`)**:
   - Zod schema validation on API routes, filament detail page (`/filaments/[id]`), usage record editing, pagination, CSV/JSON export & import, and E2E tests.
