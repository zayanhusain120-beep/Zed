import { Router, type IRouter } from "express";
import { eq, asc, desc } from "drizzle-orm";
import {
  db,
  submissionsTable,
  revisionRequestsTable,
  projectsTable,
} from "@workspace/db";

const router: IRouter = Router();

function getRole(req: any): "worker" | "admin" | null {
  const role = req.headers["x-role"];
  if (role === "worker" || role === "admin") return role;
  return null;
}

function requireRole(req: any, res: any, next: any) {
  const role = getRole(req);
  if (!role) { res.status(401).json({ error: "Unauthorized" }); return; }
  req.userRole = role;
  next();
}

function serializeRR(rr: typeof revisionRequestsTable.$inferSelect) {
  return { ...rr, createdAt: rr.createdAt.toISOString() };
}

function serializeSubmission(
  sub: typeof submissionsTable.$inferSelect,
  revisionRequests: ReturnType<typeof serializeRR>[],
) {
  return {
    ...sub,
    createdAt: sub.createdAt.toISOString(),
    revisionRequests,
  };
}

// GET /projects/:id/submissions — includes embedded revision requests
router.get("/projects/:id/submissions", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawId, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const submissions = await db
    .select()
    .from(submissionsTable)
    .where(eq(submissionsTable.projectId, projectId))
    .orderBy(asc(submissionsTable.versionNumber));

  const rrs = await db
    .select()
    .from(revisionRequestsTable)
    .where(eq(revisionRequestsTable.projectId, projectId))
    .orderBy(asc(revisionRequestsTable.revisionNumber));

  const bySubmission = new Map<number, typeof rrs>();
  for (const rr of rrs) {
    if (!bySubmission.has(rr.submissionId)) bySubmission.set(rr.submissionId, []);
    bySubmission.get(rr.submissionId)!.push(rr);
  }

  res.json(
    submissions.map((s) =>
      serializeSubmission(s, (bySubmission.get(s.id) ?? []).map(serializeRR)),
    ),
  );
});

// POST /projects/:id/submissions — worker creates a new submission
router.post("/projects/:id/submissions", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "worker") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawId, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const existing = await db
    .select()
    .from(submissionsTable)
    .where(eq(submissionsTable.projectId, projectId));

  const versionNumber = existing.length + 1;

  const { notes, files, addressedRevisionIds } = req.body as {
    notes?: string;
    files?: Array<{ url: string; name: string }>;
    addressedRevisionIds?: number[];
  };

  const [submission] = await db
    .insert(submissionsTable)
    .values({
      projectId,
      versionNumber,
      notes: notes ?? null,
      files: files ?? [],
      addressedRevisionIds: addressedRevisionIds ?? [],
      status: "pending_review",
    })
    .returning();

  // Mark addressed revisions as addressed
  if (addressedRevisionIds && addressedRevisionIds.length > 0) {
    for (const rrId of addressedRevisionIds) {
      await db
        .update(revisionRequestsTable)
        .set({ status: "addressed" })
        .where(eq(revisionRequestsTable.id, rrId));
    }
  }

  // Update project status to needs_review
  await db
    .update(projectsTable)
    .set({ status: "needs_review" })
    .where(eq(projectsTable.id, projectId));

  res.status(201).json(serializeSubmission(submission, []));
});

// GET /projects/:id/revision-requests
router.get("/projects/:id/revision-requests", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawId, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const rrs = await db
    .select()
    .from(revisionRequestsTable)
    .where(eq(revisionRequestsTable.projectId, projectId))
    .orderBy(asc(revisionRequestsTable.revisionNumber));

  res.json(rrs.map(serializeRR));
});

// POST /projects/:id/revision-requests — admin creates a revision request
router.post("/projects/:id/revision-requests", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const projectId = parseInt(rawId, 10);
  if (isNaN(projectId)) { res.status(400).json({ error: "Invalid id" }); return; }

  const { submissionId, title, requestedChanges, priority, dueDate } = req.body as {
    submissionId: number;
    title?: string;
    requestedChanges: string;
    priority?: string;
    dueDate?: string;
  };

  if (!submissionId || !requestedChanges) {
    res.status(400).json({ error: "submissionId and requestedChanges are required" });
    return;
  }

  // Global revision number per project
  const existing = await db
    .select()
    .from(revisionRequestsTable)
    .where(eq(revisionRequestsTable.projectId, projectId));
  const revisionNumber = existing.length + 1;

  const [rr] = await db
    .insert(revisionRequestsTable)
    .values({
      projectId,
      submissionId,
      revisionNumber,
      title: title?.trim() || `Revision ${revisionNumber}`,
      requestedChanges,
      priority: (priority as "low" | "normal" | "urgent") ?? "normal",
      dueDate: dueDate ?? null,
      status: "requested",
    })
    .returning();

  // Update submission status → revisions_requested
  await db
    .update(submissionsTable)
    .set({ status: "revisions_requested" })
    .where(eq(submissionsTable.id, submissionId));

  // Update project status → revisions_requested
  await db
    .update(projectsTable)
    .set({ status: "revisions_requested" })
    .where(eq(projectsTable.id, projectId));

  res.status(201).json(serializeRR(rr));
});

// PATCH /revision-requests/:id — update status
router.patch("/revision-requests/:id", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const { status } = req.body as { status?: string };
  if (!status) { res.status(400).json({ error: "status is required" }); return; }

  const [rr] = await db
    .update(revisionRequestsTable)
    .set({ status })
    .where(eq(revisionRequestsTable.id, id))
    .returning();

  if (!rr) { res.status(404).json({ error: "Not found" }); return; }

  res.json(serializeRR(rr));
});

export default router;
