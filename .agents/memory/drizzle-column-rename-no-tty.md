---
name: Drizzle column rename requires TTY
description: drizzle-kit push fails non-interactively when a column rename is detected; apply migrations via raw SQL instead.
---

`drizzle-kit push` detects column additions/deletions that look like renames and prompts interactively to confirm. In non-TTY shells (CI, bash tool) this throws: "Interactive prompts require a TTY terminal."

**Why:** drizzle-kit's column resolver asks whether a new column is a rename of an old column. It can't proceed without user input.

**How to apply:** When renaming or adding columns from bash, skip `drizzle-kit push` and use `executeSql` in the code_execution sandbox to apply the DDL directly:
```sql
ALTER TABLE workers
  ADD COLUMN IF NOT EXISTS payment_handle TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS access_code TEXT,
  ADD COLUMN IF NOT EXISTS suspended BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE workers SET payment_handle = handle WHERE payment_handle = '' AND handle IS NOT NULL;
ALTER TABLE workers DROP COLUMN IF EXISTS handle;
```
This is safe and idempotent with `IF NOT EXISTS` / `IF EXISTS`.
