# Filament Tracking System (FTS) - Project Status

## Overview
Next.js 14 (App Router) + TypeScript application for tracking 3D printing filament inventory and usage. Uses Prisma with SQLite for local persistence.

## Tech Stack
- **Framework**: Next.js 14.2.35 (App Router)
- **Language**: TypeScript
- **Database**: SQLite via Prisma (`prisma/dev.db`)
- **ORM**: Prisma Client 5.10.0+
- **Styling**: Tailwind CSS
- **Date formatting**: date-fns
- **Linting & Testing**: ESLint (`eslint-config-next`), Vitest, React Testing Library

## Implemented

### Project Setup
- `package.json` with `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`, and `db:*` scripts
- `tsconfig.json`, `next.config.js`, `tailwind.config.js`, `postcss.config.js`, `.eslintrc.json`, `vitest.config.ts`, `vitest.setup.ts`
- Prisma schema and generated client
- `.env` not required; SQLite file path configured in schema

### Database Schema (`prisma/schema.prisma`)
- **Filament**: `id`, `name`, `brand`, `material`, `color`, `diameter` (default 1.75), `weight` (default 1000g), `remaining` (default 1000g), `price?`, `purchaseDate?`, `notes?`, `tagId?` (unique OpenTag3D tag identifier), `createdAt`, `updatedAt`
- **Usage**: `id`, `filamentId`, `amount`, `project?`, `notes?`, `usedAt`, `createdAt`
- Relation: `Filament.usages[]` / `Usage.filament` with cascade delete on filament
- Indexes on filament brand/material/color and usage filamentId/usedAt

### API Routes
- `GET /api/filaments?tagId=` - list filaments (newest first, optional `tagId` filter)
- `POST /api/filaments` - create filament
- `GET /api/filaments/[id]` - get filament by ID
- `PUT /api/filaments/[id]` - update filament
- `DELETE /api/filaments/[id]` - delete filament
- `GET /api/usages?filamentId=&limit=` - list usage records with filament info
- `POST /api/usages` - record usage; validates amount, checks remaining stock, decrements filament remaining in a transaction
- `DELETE /api/usages/[id]` - delete usage record; restores filament remaining in a transaction
- `POST /api/opentag3d/resolve` - parse OpenTag3D QR payloads (JSON, Web API JSON/URL, Base64/Hex `application/opentag3d` binary) and match against inventory `tagId`

### UI / Pages
- **Navigation** (`src/components/Navigation.tsx`): links to Inventory, Record Usage, and Scan QR
- **Inventory page** (`src/app/page.tsx` + `FilamentList.tsx`):
  - Stats cards: total filaments, total weight, remaining, low stock (<20%)
  - Filament grid with color swatch, material/brand, remaining progress bar, price/purchase date, OpenTag3D `tagId` badge, and QR code generator/download modal (`FilamentQrModal.tsx`)
  - Add/Edit modal form (`FilamentForm.tsx`) with validation and optional OpenTag3D Tag ID
  - Delete with confirmation
- **Usage page** (`src/app/usage/page.tsx`):
  - Record usage form with filament selector, amount, date/time, project, notes
  - Remaining-stock validation and selected filament summary
  - Quick-record sidebar for fast filament selection
  - Usage history list with delete (restores remaining amount)
  - Tabs for Record Usage / History
- **Scan QR page** (`src/app/scan/page.tsx` + `QrScanner.tsx`):
  - Live camera QR scanner (`jsqr`), QR image upload, and raw payload/hardware-scanner input
  - Parses OpenTag3D tags, matches linked spools automatically, or lets you link to an existing spool / create a new spool from tag metadata
  - Logs filament usage directly for the scanned spool and updates remaining weight immediately

### Types / Utilities & Tests
- `src/lib/prisma.ts` - Prisma client singleton
- `src/lib/types.ts` - Filament, FilamentFormData, Usage, UsageFormData interfaces
- `src/lib/opentag3d.ts` - OpenTag3D specification (`2.004`) parser, draft converter, and QR JSON builder
- API route tests in `src/app/api/**/__tests__/route.test.ts` (mocked Prisma client)
- Component, page, and library tests in `src/components/__tests__/`, `src/app/scan/__tests__/`, and `src/lib/__tests__/`

## How to Run
```bash
cd C:\Users\calvi\OneDrive\Documents\AA_Projects\fts
npm install
npx prisma db push      # create/sync SQLite DB
npm run dev             # http://localhost:3000
```

Optional:
```bash
npm run db:studio       # Prisma Studio at http://localhost:5555
npm run build           # production build
npm run lint            # ESLint check
npm run typecheck       # TypeScript check
npm test                # Vitest unit, API, and component tests
```

## Known Issues / Gaps
- **No authentication/authorization**: API and UI are open to anyone with access.
- **No input sanitization beyond basic validation**: server-side validation is minimal; consider zod/schema validation.
- **Color swatch rendering**: uses `filament.color.toLowerCase()` as CSS background; non-CSS color names may not render as intended.
- **No pagination/filtering/search**: inventory and usage history load all/recent records; large datasets need pagination and filters.
- **No edit for usage records**: usage can be recorded/deleted but not edited.
- **No filament detail page**: inventory cards show details, but no dedicated `/filaments/[id]` view with usage history per filament.
- **No E2E tests**: API route and component unit tests are implemented, but full browser E2E tests are not yet added.
- **No error boundaries/loading states beyond basic spinners**.
- **No data export/import**: no CSV/JSON backup or restore.
- **No stock adjustment audit trail**: manual remaining edits in filament form are not tracked as usage/adjustment events.
- **Delete cascade behavior**: deleting a filament deletes usage records; consider soft delete or warning with impact summary.
- **Currency/units fixed**: price displayed as `$`, weight in grams only.
- **No mobile-specific polish beyond responsive Tailwind classes**.

## Suggested Next Steps
1. ~~Add ESLint config and run lint/typecheck; upgrade Next.js to patched version.~~ (Done: `next@14.2.35`, `.eslintrc.json`, `npm run lint` & `npm run typecheck` passing)
2. Add schema validation (zod) for API inputs and consistent error responses.
3. Add filament detail page with per-filament usage history and quick usage action.
4. Add search/filter/sort for inventory (material, brand, color, low stock).
5. Add pagination for usage history and inventory.
6. Add usage edit capability and/or adjustment records for inventory corrections.
7. Add E2E tests (API route and component unit tests are done via Vitest).
8. Add export/import (CSV/JSON) and database backup guidance.
9. Improve color handling (color picker or mapped swatches).
10. Consider auth if deployed beyond local single-user use.
