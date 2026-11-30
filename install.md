# Installing FTS in Arcane

This guide covers deploying the **Filament Tracking System (FTS)** as a Docker
container managed by [Arcane](https://arcane.tools) (or any Docker Compose
compatible tool).

---

## 1. Prerequisites

- A host machine with **Docker** and **Docker Compose** installed.
- Arcane installed and reachable (default `http://<host>:3552` or your chosen port).
- (Optional) A GitHub account if you want to pull the pre-built image from
  `ghcr.io`.

---

## 2. Get the source

```bash
git clone https://github.com/c1vix1/fts.git
cd fts
```

> If you have not published to GitHub yet, copy the project folder to the host
> that runs Arcane (e.g. via SCP/SMB) and `cd` into it there.

---

## 3. (Optional) Keep your existing spool data

The repository already contains `prisma/dev.db` with your current spools. The
Dockerfile copies it into the image so the container starts with that data, and
the named volume `fts_data` persists it across rebuilds.

If you want a **fresh** database instead, delete `prisma/dev.db` before building:

```bash
rm prisma/dev.db
```

---

## 4. Configure environment variables

Copy the example file and adjust if needed:

```bash
cp .env.example .env
```

Default contents (local development):

```env
DATABASE_URL="file:./dev.db"
```

For the container, `compose.yml` already sets `DATABASE_URL=file:/data/dev.db`,
so no change is required for Arcane deployments. Override it in Arcane's UI if
you want a different path.

---

## 5. Deploy in Arcane

### Option A — Build from source (recommended for first install)

1. In Arcane, go to **Stacks → Add Stack** (or **Projects → New**).
2. Name it `fts`.
3. Choose **Repository** or **Upload**, and point it at the project folder /
   repository containing `compose.yml` and `Dockerfile`.
4. Arcane will detect `compose.yml`. Confirm the detected services show `fts`.
5. Click **Deploy**. Arcane runs `docker compose up -d --build`.

The first build takes a few minutes (Node dependencies + Next.js build). Watch
the build log in Arcane for `✓ Compiled` and `Ready`.

### Option B — Use a pre-built image from GHCR

If you have published the image (see §8), edit `compose.yml` to use only the
image (no `build:` block):

```yaml
services:
  fts:
    image: ghcr.io/c1vix1/fts:latest
    container_name: fts
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      - DATABASE_URL=file:/data/dev.db
      - NODE_ENV=production
    volumes:
      - fts_data:/data

volumes:
  fts_data:
```

Then in Arcane: **Stacks → Add Stack → paste the YAML → Deploy**.

---

## 6. Access the app

Open `http://<host-ip>:3000` in your browser.

- `/` — login page (first run: go to `/setup` to create the admin)
- Inventory: `/home`
- Record usage: `/usage`
- Scan QR / NFC: `/scan`
- Admin (users): `/admin/users`

See §9 for first-run admin setup.

---

## 7. Updating

### From source
```bash
cd fts
git pull
```
Then in Arcane: **Stacks → fts → Rebuild & Redeploy** (or
`docker compose up -d --build`).

### From GHCR image
In Arcane: **Stacks → fts → Pull & Redeploy**, or change the image tag and
redeploy.

The named volume `fts_data` keeps your spool data across rebuilds.

---

## 8. Publishing to GHCR (optional)

The repository includes `.github/workflows/docker.yml`. To publish:

1. Push the repo to GitHub.
2. Go to **Settings → Actions → General** and allow workflow permissions
   (read/write packages).
3. Push to `main`/`master` (or create a `v1.0.0` tag). The workflow builds and
   pushes `ghcr.io/<owner>/fts:latest` (and version tags).
4. Make the package public in **Packages → fts → Package settings** if you want
   unauthenticated pulls.

---

## 9. First-run: create the admin account

With a fresh (empty) database there are no users yet. **The first-admin page is `/setup`, not `/admin/users`.**

1. **Apply the schema** to a brand-new `.db` file first:
   ```bash
   npx prisma db push
   ```
   - Locally: `npm run db:push`
   - In Docker/Arcane: already run by `docker-entrypoint.sh` on container start (`prisma db push`).
2. Open `http://<host>:3000/setup`.
3. Create the first admin (username + password, min 6 chars). This page only works when **zero** users exist; afterwards it shows "Setup complete".
   - `GET /api/auth/setup-allowed` returns `{"allowed":true}` only when there are no users. On a completely empty `.db` (schema not yet applied) it still returns `allowed:true`; `POST /api/auth/setup` will then require the schema to be applied first.
   - On setup, **legacy filaments with no owner are backfilled** to this first admin.
4. Sign in at `/`. A `fts_session` httpOnly cookie is set.

**Adding more users (no public signup):**
- Sign in as admin, go to **Users → `/admin/users`**, or
- `POST /api/auth/users` with `{ "username", "password", "isAdmin" }` (admin only).
- Visiting `/admin/users` while unauthenticated or as a non-admin redirects to `/setup`.

**Auth details:**
- Sessions are JWTs in an httpOnly `fts_session` cookie (30 days). Set `AUTH_SECRET` to a strong random value in production.
- `GET /api/auth/me` returns `{ id, username, isAdmin }`; `POST /api/auth/logout` clears the session.
- All data API routes are scoped to the signed-in user's `userId`. Unauthenticated API calls return `401`.

---

## 10. Backing up / restoring the database

The SQLite database lives in the `fts_data` named volume at `/data/dev.db`.

**Backup (from the host):**
```bash
docker run --rm -v fts_data:/data -v $(pwd):/backup alpine \
  cp /data/dev.db /backup/fts-backup.db
```

**Restore:**
```bash
docker run --rm -v fts_data:/data -v $(pwd):/backup alpine \
  cp /backup/fts-backup.db /data/dev.db
```

Then restart the container in Arcane.

---

## 11. Troubleshooting

| Symptom | Cause / Fix |
|---|---|
| Build fails: `COPY --from=builder /app/public: not found` | Ensure `public/` exists (it contains `.gitkeep`). Re-pull the repo. |
| Container exits immediately / `prisma db push` fails | Check `DATABASE_URL` is set and `/data` is writable. Inspect logs in Arcane. |
| `./docker-entrypoint.sh: ... .bin/prisma: not found` | Stale image cache from an older build. In Arcane: delete the cached image and **Rebuild without cache**, or run `docker compose build --no-cache && docker compose up -d`. The current Dockerfile invokes Prisma directly via `node node_modules/prisma/build/index.js`, so no `.bin/prisma` is needed. |
| `Prisma failed to detect the libssl/openssl version` / `Could not parse schema engine response` | The base image was missing OpenSSL (or used Alpine). The Dockerfile now uses `node:20-slim` with `openssl` installed and pins `binaryTargets = ["native", "debian-openssl-3.0.x"]`. Delete the cached image and **Rebuild without cache**. |
| `Environment variable not found: DATABASE_URL` | Add `DATABASE_URL=file:/data/dev.db` to the service environment in Arcane. |
| Page keeps loading on first visit | First request triggers a compile; wait ~10s and refresh. If it persists, check container logs. |
| Data lost after rebuild | Confirm the `fts_data` volume is attached (not an anonymous volume). |
| NFC not working | Web NFC requires Android Chrome over HTTPS (or localhost). Serve Arcane/FTS behind HTTPS. |
| Port 3000 already in use | Change the host port mapping in `compose.yml` (e.g. `"3001:3000"`) and redeploy. |

---

## 12. Environment variables reference

| Variable | Default (container) | Description |
|---|---|---|
| `DATABASE_URL` | `file:/data/dev.db` | SQLite file path (must be inside the mounted volume for persistence). |
| `AUTH_SECRET` | `dev-secret-change-me-in-production-please` | Secret used to sign session JWTs. **Set a strong random value in production.** |
| `NODE_ENV` | `production` | Next.js runtime mode. |
| `PORT` | `3000` | Port the standalone server listens on. |
| `HOSTNAME` | `0.0.0.0` | Bind address. |

---

*Generated for FTS — see `CLAUDE.md` for full architecture notes.*