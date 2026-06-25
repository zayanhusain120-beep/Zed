---
name: Submission system architecture
description: How submissions and revision requests work as first-class entities (not messages)
---

## The model

- `submissionsTable`: id, projectId, versionNumber (auto-incremented per project), notes, files (json), status (pending_review | revisions_requested | approved), addressedRevisionIds (json int[])
- `revisionRequestsTable`: id, projectId, submissionId (FK), revisionNumber (auto-incremented per project globally), title, requestedChanges, priority (low | normal | urgent), dueDate, status (requested | in_progress | addressed)
- `messagesTable`: chat-only; server filters type = 'text' | 'file' on GET, ignores old legacy types in DB

## Project status flow

available → claimed → needs_review → revisions_requested → needs_review → approved → complete → paid

**Why:** Status drives UI state machines for both worker and admin; the old `submitted`/`revision` values are backward-compat mapped in `serializeProject()`.

## API

- POST `/projects/:id/submissions` — worker, auto-sets versionNumber, updates project to needs_review
- POST `/projects/:id/revision-requests` — admin, auto-sets revisionNumber, updates submission + project to revisions_requested
- PATCH `/revision-requests/:id` — worker marks in_progress / addressed
- POST `/projects/:id/approve` — admin, approves latest submission AND project status
- POST `/projects/:id/complete` — admin, marks complete
- GET `/projects/:id/submissions` — returns submissions with embedded revisionRequests sorted by versionNumber

## Frontend architecture

- `project-timeline.tsx` — shared component; builds a merged sorted list of messages + submissions; revision requests are grouped under their parent submission (not in the main timeline sort)
- Worker detail: action bar shows open revisions or "submit first" prompt; SubmitDeliverableModal has file upload, notes, and "addresses R1/R2" checkboxes
- Admin detail: action bar shows pending review state; RequestRevisionModal has submission picker, title, changes, priority, dueDate
- Right sidebar (260px, hidden on small screens): status pill, current submission version, open revisions list, deadlines, price, deliverables
- ChatInput (compose-bar.tsx): text-only, has file attach, separate from Submit Deliverable / Request Revision buttons
