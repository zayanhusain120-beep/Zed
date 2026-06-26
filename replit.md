# ZedEngine

A full-stack project management platform for fixed-price 3D modeling work. Workers (3D modelers) browse and claim projects, submit deliverables, and communicate with admins via per-project chat threads. Admins create and manage projects, review submissions, approve work, and mark payouts.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, served at `/api`)
- `pnpm --filter @workspace/zedengine run dev` — run the frontend (served at `/`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19 + Vite + Tailwind v4 + shadcn/ui + Wouter routing
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Auth: Passcode-based — worker code `18963` triggers profile signup form; admin code `200611` bypasses form and goes directly to admin. Role stored in `localStorage` as `zedengine_role`; worker profile stored as `zedengine_profile` JSON. `X-Role` header sent on all API calls.
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/zedengine/` — React+Vite frontend, preview path `/`
- `artifacts/api-server/` — Express API, preview path `/api`
- `lib/db/src/schema/index.ts` — DB schema (source of truth)
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for codegen)
- `lib/api-client-react/` — generated React Query hooks
- `lib/api-zod/` — generated Zod schemas

## Architecture decisions

- **Contract-first API**: OpenAPI spec drives codegen for both React Query hooks (`@workspace/api-client-react`) and Zod validators (`@workspace/api-zod`). Always run codegen after changing `openapi.yaml`.
- **Clerk auth via proxy**: Clerk JS is proxied through the Express server at `/__clerk` to support custom domains in production. The `clerkMiddleware` and `clerkProxyMiddleware` handle this; cookie-based auth is used in the browser (no token headers needed).
- **Role-based access**: Roles (`admin`/`worker`) are stored in the local `users` table, not in Clerk metadata. Workers are created on first sign-in via JIT provisioning.
- **Dark-only UI**: `document.documentElement.classList.add("dark")` is forced in `App.tsx`. All pages are dark-first.
- **`@clerk/react@6.x` required**: v5.54.0 had a broken published dist (compiled against `@clerk/shared@4.x` but declared `^3.x` dependency). Always use `@clerk/react@6.x` with `@clerk/shared@4.x`.

## Product

- **Landing**: Public page with sign-in/apply CTA
- **Worker dashboard**: Browse available projects (tabs: Available / My Projects), claim/unclaim
- **Worker project detail**: View brief, reference images carousel, chat thread for submissions and messages
- **Admin dashboard**: Stats summary + full project table with status
- **Admin project form**: Create / edit project (title, description, instructions, price, deadline, reference images)
- **Admin project detail**: Review submissions, request revisions, approve, mark paid, per-project chat

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Do NOT use `@clerk/react@5.x` — it has a broken published dist. Use `6.x`.
- Run `pnpm --filter @workspace/api-spec run codegen` after any change to `openapi.yaml`.
- The API server `dev` script runs `build` then `start` — a workflow restart triggers a full rebuild.
- `price` column is `numeric` in Drizzle, returned as a string from the DB — the `serializeProject()` helper converts to float.
- `useGetMe` must be gated on `useAuth().isSignedIn` to avoid 401 retry loops when signed out.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `.local/skills/clerk-auth/references/setup-and-customization.md` for Clerk wiring reference
