# Deploy notes

## Local dev (this Mac)

Two servers, run via the Claude Code preview tooling (`zed-api`, `zed-frontend`)
or manually:

```bash
# API server (port 8080)
cd /Users/zayanhusain/Zed && set -a && source .env && set +a && pnpm --filter @workspace/api-server run dev

# Frontend (port 5180) — proxies /api to the API server in local dev
cd /Users/zayanhusain/Zed && PORT=5180 BASE_PATH=/ pnpm --filter @workspace/zedengine run dev
```

Requires a local Postgres and a `.env` (gitignored) with `DATABASE_URL`,
`PORT`, `NODE_ENV`, and `SHEETS_ENDPOINT`.

### Recurring gotcha: native binaries get wiped

`pnpm-workspace.yaml` deliberately excludes non-Linux platform binaries
(Replit runs Linux). On this Mac, any `pnpm install` re-strips them and Vite
fails with `Cannot find module @rollup/rollup-darwin-arm64` (also affects
`@tailwindcss/oxide`, `lightningcss`, `esbuild`). Reinstall the darwin-arm64
builds for whichever package errors, e.g.:

```bash
cd /tmp && npm pack @rollup/rollup-darwin-arm64@4.62.2 && tar -xzf *.tgz
cp -r package "/Users/zayanhusain/Zed/node_modules/.pnpm/rollup@4.62.2/node_modules/@rollup/rollup-darwin-arm64"
```

## Production (Replit)

The DATABASE is separate from local — configured G-code files, statuses,
assignments, and imported files live only in whichever DB the app is pointed
at. After deploying this code to Replit, run these once from Replit's shell so
the production DB has the schema and the already-completed files:

```bash
# 1. Create the gcode_files / gcode_revisions tables
pnpm --filter @workspace/db run push

# 2. Backfill the 49 already-completed G-code files (idempotent, safe to re-run)
pnpm --filter @workspace/scripts run import-existing-gcode
```

`SHEETS_ENDPOINT` (in `.replit`) points at the Apps Script web app for the
`FilesM` Google Sheet; the same endpoint also serves the `Demand` tab.

### Two products left out of the import (need a human call)

`scripts/src/import-existing-gcode.ts` skips two products whose source SKUs
didn't map cleanly — see the comment at the top of that file:

- **Griffith Observatory** — 3 files vs. 3 sheet SKUs, unclear which goes where.
- **Twin Towers** — resolved by attaching both files to the single sheet SKU
  `NYC-TwinTwr`; double-check that's correct.
