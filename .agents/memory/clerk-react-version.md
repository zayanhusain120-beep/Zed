---
name: Clerk React version
description: @clerk/react@5.x has a broken published dist compiled against @clerk/shared@4.x but declares ^3.x — always use @clerk/react@6.x
---

**Rule:** Always use `@clerk/react@6.x` and `@clerk/shared@^4.21.0`. Never use `@clerk/react@5.x`.

**Why:** `@clerk/react@5.54.0` was compiled against `@clerk/shared@4.x` (which exports `loadClerkUiScript`, `clerkUiScriptUrl`, `buildClerkUiScriptAttributes`) but its `package.json` declares `"@clerk/shared": "^3.33.0"`. pnpm resolves to `@clerk/shared@3.47.7` (the latest `3.x` stable), which is missing those exports, causing Vite to fail with "No matching export" errors at startup.

**How to apply:** When installing Clerk on the frontend: `pnpm add @clerk/react@6.11.0 @clerk/themes@2.4.57`. The server-side `@clerk/express@2.x` already uses `@clerk/shared@4.x` (no peer deps), which is compatible.
