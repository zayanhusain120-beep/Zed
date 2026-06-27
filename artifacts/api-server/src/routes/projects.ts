import { Router, type IRouter } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db, projectsTable, messagesTable, submissionsTable, workersTable } from "@workspace/db";
import {
  ListProjectsQueryParams,
  ListProjectsResponse,
  CreateProjectBody,
  CreateProjectResponse,
  GetProjectParams,
  GetProjectResponse,
  UpdateProjectParams,
  UpdateProjectBody,
  UpdateProjectResponse,
  DeleteProjectParams,
  ClaimProjectParams,
  ClaimProjectResponse,
  UnclaimProjectParams,
  UnclaimProjectResponse,
  ApproveProjectParams,
  ApproveProjectResponse,
  CompleteProjectParams,
  CompleteProjectResponse,
  MarkProjectPaidParams,
  MarkProjectPaidResponse,
  GetDashboardStatsResponse,
} from "@workspace/api-zod";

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

function serializeProject(p: typeof projectsTable.$inferSelect) {
  // Map legacy status values to new values for backward compat
  let status = p.status;
  if (status === "submitted") status = "needs_review";
  if (status === "revision") status = "revisions_requested";

  return {
    ...p,
    status,
    price: parseFloat(p.price as unknown as string),
    referenceImages: p.referenceImages ?? [],
    milestones: (p.milestones as any[]) ?? [],
    claimedAt: p.claimedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt?.toISOString() ?? null,
  };
}

function buildClaimMessage(project: typeof projectsTable.$inferSelect): string {
  const milestones = (project.milestones as any[]) ?? [];
  const deadline = new Date(project.deadline).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric",
  });
  let msg = `👋 Project claimed! Here's a quick summary:\n\n📅 Final deadline: ${deadline}`;
  if (milestones.length > 0) {
    msg += "\n\n🎯 Milestones:\n";
    for (const m of milestones) {
      const due = new Date(m.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      msg += `  • ${m.title} — due ${due}\n`;
    }
  }
  msg += "\n\nUse the Submit Deliverable button to upload your work. Good luck!";
  return msg;
}

router.get("/projects", requireRole, async (req: any, res): Promise<void> => {
  const query = ListProjectsQueryParams.safeParse(req.query);
  if (!query.success) { res.status(400).json({ error: query.error.message }); return; }

  const conditions = [];
  if (query.data.status) {
    // Handle legacy status values in query params too
    let s = query.data.status as string;
    if (s === "submitted") s = "needs_review";
    if (s === "revision") s = "revisions_requested";
    conditions.push(eq(projectsTable.status, s));
  }
  if (query.data.claimedBy) {
    // When a worker requests their own projects, translate "worker" to their actual UUID
    let claimedByValue = query.data.claimedBy;
    if (claimedByValue === "worker" && req.userRole === "worker") {
      const workerId = req.headers["x-worker-id"];
      if (workerId && typeof workerId === "string") claimedByValue = workerId;
    }
    conditions.push(eq(projectsTable.claimedBy, claimedByValue));
  }

  const projects = conditions.length > 0
    ? await db.select().from(projectsTable).where(and(...conditions))
    : await db.select().from(projectsTable);

  res.json(ListProjectsResponse.parse(projects.map(serializeProject)));
});

router.post("/projects", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [project] = await db
    .insert(projectsTable)
    .values({
      ...parsed.data,
      price: String(parsed.data.price),
      referenceImages: parsed.data.referenceImages ?? [],
      milestones: (parsed.data.milestones ?? []) as any,
      status: "available",
    })
    .returning();

  res.status(201).json(CreateProjectResponse.parse(serializeProject(project)));
});

router.get("/projects/:id", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = GetProjectParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!project) { res.status(404).json({ error: "Project not found" }); return; }

  res.json(GetProjectResponse.parse(serializeProject(project)));
});

router.patch("/projects/:id", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateProjectParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const updateData: Record<string, unknown> = { ...parsed.data };
  if (parsed.data.price !== undefined) updateData.price = String(parsed.data.price);
  if (parsed.data.milestones !== undefined) updateData.milestones = parsed.data.milestones;

  const [project] = await db
    .update(projectsTable)
    .set(updateData)
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(UpdateProjectResponse.parse(serializeProject(project)));
});

router.delete("/projects/:id", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = DeleteProjectParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  await db.delete(projectsTable).where(eq(projectsTable.id, params.data.id));
  res.sendStatus(204);
});

router.post("/projects/:id/claim", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ClaimProjectParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [existing] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!existing) { res.status(404).json({ error: "Project not found" }); return; }
  if (existing.status !== "available") { res.status(400).json({ error: "Project is not available to claim" }); return; }

  const workerId = (req.headers["x-worker-id"] as string) || "worker";
  let workerName = "Worker";
  if (workerId !== "worker") {
    const [w] = await db.select().from(workersTable).where(eq(workersTable.id, workerId));
    if (w) workerName = w.name;
  }

  const [project] = await db
    .update(projectsTable)
    .set({ claimedBy: workerId, claimedByName: workerName, status: "claimed", claimedAt: new Date() })
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  await db.insert(messagesTable).values({
    projectId: params.data.id,
    senderId: "system",
    senderName: "ZedEngine",
    senderRole: "admin",
    content: buildClaimMessage(existing),
    type: "text",
  });

  res.json(ClaimProjectResponse.parse(serializeProject(project)));
});

router.post("/projects/:id/unclaim", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UnclaimProjectParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [project] = await db
    .update(projectsTable)
    .set({ claimedBy: null, claimedByName: null, claimedAt: null, status: "available" })
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(UnclaimProjectResponse.parse(serializeProject(project)));
});

router.post("/projects/:id/approve", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ApproveProjectParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  // Approve the latest submission
  const latest = await db
    .select()
    .from(submissionsTable)
    .where(eq(submissionsTable.projectId, params.data.id))
    .orderBy(desc(submissionsTable.versionNumber));

  if (latest[0]) {
    await db
      .update(submissionsTable)
      .set({ status: "approved" })
      .where(eq(submissionsTable.id, latest[0].id));
  }

  const [project] = await db
    .update(projectsTable)
    .set({ status: "approved" })
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(ApproveProjectResponse.parse(serializeProject(project)));
});

router.post("/projects/:id/complete", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = CompleteProjectParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [project] = await db
    .update(projectsTable)
    .set({ status: "complete" })
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(CompleteProjectResponse.parse(serializeProject(project)));
});

router.post("/projects/:id/mark-paid", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = MarkProjectPaidParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [project] = await db
    .update(projectsTable)
    .set({ status: "paid" })
    .where(eq(projectsTable.id, params.data.id))
    .returning();

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }
  res.json(MarkProjectPaidResponse.parse(serializeProject(project)));
});

router.get("/dashboard/stats", requireRole, async (_req: any, res): Promise<void> => {
  const projects = await db.select().from(projectsTable);
  const stats = {
    totalProjects: projects.length,
    availableProjects: projects.filter((p) => p.status === "available").length,
    claimedProjects: projects.filter((p) => p.status === "claimed").length,
    submittedProjects: projects.filter((p) =>
      p.status === "needs_review" || p.status === "submitted"
    ).length,
    approvedProjects: projects.filter((p) =>
      p.status === "approved" || p.status === "complete"
    ).length,
    paidProjects: projects.filter((p) => p.status === "paid").length,
    totalValue: projects.reduce((acc, p) => acc + parseFloat(p.price as unknown as string), 0),
  };
  res.json(GetDashboardStatsResponse.parse(stats));
});

export default router;
