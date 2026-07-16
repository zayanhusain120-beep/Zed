import { Router, type IRouter } from "express";
import { eq, and, or, desc } from "drizzle-orm";
import { db, projectsTable, workersTable, appSettingsTable } from "@workspace/db";
import { fetchSheetProducts, invalidateSheetsCache } from "../lib/sheetsFeed";
import { getProductGcodeRollup } from "../lib/gcodeRollup";

const router: IRouter = Router();

const SAMPLE_PROJECTS_KEY = "sample_projects";

async function fetchSheets(): Promise<any[]> {
  return fetchSheetProducts();
}

async function getSampleProjects(): Promise<any[]> {
  const [row] = await db
    .select()
    .from(appSettingsTable)
    .where(eq(appSettingsTable.key, SAMPLE_PROJECTS_KEY));
  if (!row) return [];
  const val = row.value;
  if (Array.isArray(val)) return val;
  return [];
}

function requireWorker(req: any, res: any, next: any) {
  const role = req.headers["x-role"];
  if (role !== "worker" && role !== "admin") {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.userRole = role;
  req.workerId = req.headers["x-worker-id"] ?? null;
  next();
}

function requireAdmin(req: any, res: any, next: any) {
  if (req.headers["x-role"] !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

function serializeProject(p: typeof projectsTable.$inferSelect) {
  return {
    ...p,
    price: parseFloat(p.price as unknown as string),
    referenceImages: p.referenceImages ?? [],
    milestones: p.milestones ?? [],
  };
}

// GET /api/sheets — returns all product rows (regular feed, cached)
router.get("/sheets", async (_req, res): Promise<void> => {
  try {
    const data = await fetchSheets();
    res.json({ data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sheets/sample — returns sample projects from DB config
router.get("/sheets/sample", async (_req, res): Promise<void> => {
  try {
    const data = await getSampleProjects();
    res.json({ data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sheets/invalidate-cache — force refresh (admin)
router.post("/sheets/invalidate-cache", (req: any, res): void => {
  if (req.headers["x-role"] !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }
  invalidateSheetsCache();
  res.json({ ok: true });
});

// GET /api/admin/sample-projects — read current sample project config
router.get("/admin/sample-projects", requireAdmin, async (_req, res): Promise<void> => {
  try {
    const data = await getSampleProjects();
    res.json({ data });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/sample-projects — save sample project config
router.put("/admin/sample-projects", requireAdmin, async (req: any, res): Promise<void> => {
  try {
    const { data } = req.body as { data: any[] };
    if (!Array.isArray(data)) {
      res.status(400).json({ error: "data must be an array" });
      return;
    }

    await db
      .insert(appSettingsTable)
      .values({ key: SAMPLE_PROJECTS_KEY, value: data })
      .onConflictDoUpdate({
        target: appSettingsTable.key,
        set: { value: data, updatedAt: new Date() },
      });

    res.json({ ok: true, count: data.length });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ── Project template endpoints ────────────────────────────────────────────────

const TEMPLATE_KEY_PREFIX = "project_template_";

// GET /api/admin/project-templates/:productName
router.get("/admin/project-templates/:productName", requireAdmin, async (req: any, res): Promise<void> => {
  try {
    const key = TEMPLATE_KEY_PREFIX + req.params.productName;
    const [row] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, key));
    res.json({ data: row?.value ?? null });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/admin/project-templates/:productName
router.put("/admin/project-templates/:productName", requireAdmin, async (req: any, res): Promise<void> => {
  try {
    const key = TEMPLATE_KEY_PREFIX + req.params.productName;
    const { data } = req.body as { data: any };
    await db
      .insert(appSettingsTable)
      .values({ key, value: data })
      .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: data, updatedAt: new Date() } });
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/admin/project-templates/:productName/publish
router.post("/admin/project-templates/:productName/publish", requireAdmin, async (req: any, res): Promise<void> => {
  try {
    const productName = req.params.productName;
    const key = TEMPLATE_KEY_PREFIX + productName;
    const [row] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, key));
    if (!row) { res.status(404).json({ error: "No template draft found. Save the form first." }); return; }

    const d = row.value as any;
    const selectedTags = (d.tags ?? [])
      .filter((t: any) => (d.selectedTagIds ?? []).includes(t.id))
      .map((t: any) => t.label)
      .join(", ");

    const lightTypeLabel = d.lightType === "special" ? "Special Light Unit" : "Standard Base";

    // Build description (summary block)
    let description = `SUMMARY\n`;
    if (d.buildingName) description += `Building: ${d.buildingName}\n`;
    const loc = [d.locationCity, d.locationState].filter(Boolean).join(", ");
    if (loc) description += `Location: ${loc}\n`;
    if (d.coordinates) description += `Coordinates: ${d.coordinates}\n`;
    description += `Light Type: ${lightTypeLabel}\n`;
    if (d.proposedPay) description += `Proposed Pay: $${d.proposedPay} USD\n`;
    if (selectedTags) description += `\nTags: ${selectedTags}`;

    // Build instructions
    let instructions = "";

    // Dimensions
    const dims = (d.dimensions ?? []).filter((dim: any) => dim.value);
    if (dims.length > 0) {
      instructions += `DIMENSIONS\n`;
      for (const dim of dims) instructions += `• ${dim.constraint}: ${dim.value} ${dim.unit}\n`;
      if (dims.length > 1) {
        instructions += `\n⚠️ This project requires two size variants. Scale up the 3D models from the smaller version and be sure to readjust the base mold so it stays the standard size.\n`;
      }
      instructions += "\n";
    }

    // Light unit specs
    if (d.lightType === "special") {
      instructions += `LIGHT UNIT SPECIFICATIONS\n`;
      instructions += (d.lightUnitDescription || "This project must be designed to accommodate the light unit from the product link below. Utilize dimensions from manufacturer product photos for a seamless fit. (Always account for tolerances and make the hole slightly larger than an exact match).");
      instructions += "\n";
      if (d.lightUnitLink) instructions += `Link to Light Unit: ${d.lightUnitLink}\n`;
      instructions += "\n";
    }

    // Resources
    instructions += `RESOURCES\n`;
    instructions += `Provided Model: ${d.providedModel ? "Yes" : "No"}\n`;
    for (const f of (d.providedModelFiles ?? []).filter(Boolean)) instructions += `• ${f}\n`;
    instructions += `On Google Earth: ${d.onGoogleEarth ? "Yes" : "No"}\n`;
    if (d.onGoogleEarth && d.coordinates) {
      const coords = d.coordinates.trim().replace(/\s+/g, "");
      instructions += `https://earth.google.com/web/search/${coords}\n`;
    }
    const photoRefs = (d.additionalPhotoRefs ?? []).filter(Boolean);
    if (photoRefs.length > 0) {
      instructions += `\nAdditional Photo References:\n`;
      for (const ref of photoRefs) instructions += `• ${ref}\n`;
    }
    instructions += "\n";

    // Additional notes
    if (d.hasNotes && (d.notes ?? []).some((n: any) => n.text)) {
      instructions += `ADDITIONAL NOTES\n`;
      for (const note of (d.notes ?? [])) {
        if (note.text) instructions += `${note.category}: ${note.text}\n`;
      }
      instructions += "\n";
    }

    // General requirements
    const reqs = (d.generalRequirements ?? []).filter(Boolean);
    if (reqs.length > 0) {
      instructions += `GENERAL REQUIREMENTS\n`;
      for (const req of reqs) instructions += `• ${req}\n`;
    }

    const price = parseFloat(d.proposedPay) || 0;
    const deadline = new Date();
    deadline.setFullYear(deadline.getFullYear() + 1);
    const images = (d.images ?? []).filter(Boolean);

    // Check if project with this title already exists
    const existing = await db.select().from(projectsTable).where(eq(projectsTable.title, productName));
    let projectId: number;

    if (existing.length > 0 && existing[0].status === "available") {
      const [updated] = await db
        .update(projectsTable)
        .set({ description, instructions: instructions || null, price: price.toFixed(2), referenceImages: images })
        .where(eq(projectsTable.id, existing[0].id))
        .returning();
      projectId = updated.id;
    } else if (existing.length === 0) {
      const [project] = await db
        .insert(projectsTable)
        .values({
          title: productName,
          description,
          instructions: instructions || null,
          price: price.toFixed(2),
          deadline: deadline.toISOString().split("T")[0],
          status: "available",
          referenceImages: images,
          milestones: [],
        })
        .returning();
      projectId = project.id;
    } else {
      res.status(400).json({ error: "A project with this name is already active and cannot be republished." });
      return;
    }

    res.json({ ok: true, projectId });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/project-brief/:id — fetch template data for a project (worker + admin)
router.get("/project-brief/:id", requireWorker, async (req: any, res): Promise<void> => {
  try {
    const projectId = Number(req.params.id);
    if (!projectId) { res.status(400).json({ error: "Invalid ID" }); return; }
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
    if (!project) { res.status(404).json({ error: "Not found" }); return; }
    const key = TEMPLATE_KEY_PREFIX + project.title;
    const [settings] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, key));
    res.json({ templateData: settings?.value ?? null });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sheets/claim — create DB project from Sheets row + claim it
router.post("/sheets/claim", requireWorker, async (req: any, res): Promise<void> => {
  if (req.userRole !== "worker") { res.status(403).json({ error: "Forbidden" }); return; }

  const { productName, variantName, sample } = req.body as {
    productName?: string;
    variantName?: string;
    sample?: boolean;
  };
  const workerId: string | null = req.workerId;

  if (!productName) { res.status(400).json({ error: "productName is required" }); return; }
  if (!workerId) { res.status(400).json({ error: "Worker ID missing" }); return; }

  // Check if worker is already blocked from claiming
  const blockingProjects = await db
    .select()
    .from(projectsTable)
    .where(
      and(
        eq(projectsTable.claimedBy, workerId),
        or(eq(projectsTable.status, "claimed"), eq(projectsTable.status, "revisions_requested"))
      )
    );
  if (blockingProjects.length > 0) {
    res.status(400).json({ error: "Submit your current project before claiming a new one." });
    return;
  }

  // Find the product in the correct source
  let row: any;
  if (sample) {
    const sampleProducts = await getSampleProjects();
    row = sampleProducts.find((r: any) => r.product_name === productName);
  } else {
    const sheets = await fetchSheets();
    row = sheets.find((r) => r.product_name === productName);
  }

  if (!row) { res.status(404).json({ error: "Product not found" }); return; }

  // Get worker name
  const [worker] = await db.select().from(workersTable).where(eq(workersTable.id, workerId));

  const payout = parseFloat(row["Payout"]) || 0;
  const deadline = new Date();
  deadline.setFullYear(deadline.getFullYear() + 1);
  const now = new Date();

  const [project] = await db
    .insert(projectsTable)
    .values({
      title: productName,
      price: payout.toFixed(2),
      deadline: deadline.toISOString().split("T")[0],
      status: "claimed",
      claimedBy: workerId,
      claimedByName: worker?.name ?? "Worker",
      sizeRequirements: variantName || null,
      claimedAt: now,
    })
    .returning();

  res.json({ project: serializeProject(project) });
});

// ── Admin Projects Board ──────────────────────────────────────────────────────

// GET /api/admin/projects-board
router.get("/admin/projects-board", requireAdmin, async (_req, res): Promise<void> => {
  try {
    const [sheetRows, dbProjects, workers, gcodeRollup] = await Promise.all([
      fetchSheets().catch(() => []),
      db.select().from(projectsTable).orderBy(desc(projectsTable.createdAt)),
      db.select({ id: workersTable.id, name: workersTable.name, email: workersTable.email })
        .from(workersTable).where(eq(workersTable.suspended, false)),
      getProductGcodeRollup(),
    ]);
    const configuredTitles = new Set(dbProjects.map((p: any) => p.title));
    // A product needs configuration automatically as soon as any of its
    // variants still needs a gcode file — that's the whole point of
    // configuring it (to set up the work order that produces the gcode).
    // Once every variant has moved past "needs_gcode", there's nothing left
    // to configure.
    const unconfiguredRows = sheetRows.filter((row: any) => {
      if (configuredTitles.has(row.product_name)) return false;
      const rollup = gcodeRollup.get(row.product_name);
      return rollup ? rollup.needsGcodeCount > 0 : true;
    });
    const sheetDates: Record<string, string> = {};
    for (const row of sheetRows) {
      if (row["Date Created"]) sheetDates[row.product_name] = row["Date Created"];
    }
    res.json({ unconfiguredRows, projects: dbProjects.map(serializeProject), workers, sheetDates });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/projects/:id/invite — invite a registered worker (status stays "invited" until they accept)
router.patch("/admin/projects/:id/invite", requireAdmin, async (req, res): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (!id) { res.status(400).json({ error: "Invalid ID" }); return; }
    const { workerId } = req.body as { workerId: string };
    if (!workerId) { res.status(400).json({ error: "workerId required" }); return; }
    const [worker] = await db.select({ name: workersTable.name })
      .from(workersTable).where(eq(workersTable.id, workerId));
    if (!worker) { res.status(404).json({ error: "Worker not found" }); return; }
    const [updated] = await db.update(projectsTable)
      .set({ claimedBy: workerId, claimedByName: worker.name, status: "invited", claimedAt: null })
      .where(eq(projectsTable.id, id)).returning();
    if (!updated) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ project: serializeProject(updated) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/projects/:id/accept-invite — worker accepts their invite; countdown starts here
router.patch("/projects/:id/accept-invite", requireWorker, async (req: any, res): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const workerId = req.workerId;
    if (!id || !workerId) { res.status(400).json({ error: "Invalid" }); return; }
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
    if (!project || project.status !== "invited" || project.claimedBy !== workerId) {
      res.status(403).json({ error: "Not your invite or already accepted" }); return;
    }
    const [updated] = await db.update(projectsTable)
      .set({ status: "claimed", claimedAt: new Date() })
      .where(eq(projectsTable.id, id)).returning();
    res.json({ project: serializeProject(updated) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/projects/:id/mark-received — worker confirms they received payment
router.patch("/projects/:id/mark-received", requireWorker, async (req: any, res): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const workerId = req.workerId;
    if (!id || !workerId) { res.status(400).json({ error: "Invalid" }); return; }
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
    if (!project || project.claimedBy !== workerId) {
      res.status(403).json({ error: "Not your project" }); return;
    }
    if (!["approved", "complete"].includes(project.status)) {
      res.status(400).json({ error: "Project is not in approved state" }); return;
    }
    const [updated] = await db.update(projectsTable)
      .set({ status: "paid" })
      .where(eq(projectsTable.id, id)).returning();
    res.json({ project: serializeProject(updated) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/worker/payment — worker updates their payment method and handle
router.patch("/worker/payment", requireWorker, async (req: any, res): Promise<void> => {
  try {
    const workerId = req.workerId;
    if (!workerId) { res.status(401).json({ error: "Unauthorized" }); return; }
    const { paymentMethod, paymentHandle } = req.body as { paymentMethod: string; paymentHandle: string };
    if (!paymentMethod || !paymentHandle?.trim()) {
      res.status(400).json({ error: "paymentMethod and paymentHandle are required" }); return;
    }
    const [updated] = await db.update(workersTable)
      .set({ paymentMethod, paymentHandle: paymentHandle.trim() })
      .where(eq(workersTable.id, workerId)).returning({
        id: workersTable.id,
        paymentMethod: workersTable.paymentMethod,
        paymentHandle: workersTable.paymentHandle,
      });
    if (!updated) { res.status(404).json({ error: "Worker not found" }); return; }
    res.json({ ok: true, paymentMethod: updated.paymentMethod, paymentHandle: updated.paymentHandle });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/projects/:id/assign
router.patch("/admin/projects/:id/assign", requireAdmin, async (req, res): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (!id) { res.status(400).json({ error: "Invalid ID" }); return; }
    const { workerId, customName } = req.body as { workerId?: string; customName?: string };
    let assignedName = customName?.trim() || null;
    if (workerId) {
      const [worker] = await db.select({ name: workersTable.name })
        .from(workersTable).where(eq(workersTable.id, workerId));
      if (worker) assignedName = worker.name;
    }
    const [updated] = await db.update(projectsTable)
      .set({ claimedBy: workerId ?? null, claimedByName: assignedName, status: "claimed", claimedAt: new Date() })
      .where(eq(projectsTable.id, id)).returning();
    if (!updated) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ project: serializeProject(updated) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/projects/:id/complete-project
router.patch("/admin/projects/:id/complete-project", requireAdmin, async (req, res): Promise<void> => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db.update(projectsTable)
      .set({ status: "approved" })
      .where(eq(projectsTable.id, id)).returning();
    if (!updated) { res.status(404).json({ error: "Not found" }); return; }
    res.json({ project: serializeProject(updated) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/admin/reset-all-projects — delete all DB projects and bust the sheet cache
router.delete("/admin/reset-all-projects", requireAdmin, async (req: any, res): Promise<void> => {
  try {
    await db.delete(projectsTable);
    invalidateSheetsCache();
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/public/project/:id — no auth required
router.get("/public/project/:id", async (req, res): Promise<void> => {
  try {
    const id = Number(req.params.id);
    if (!id) { res.status(400).json({ error: "Invalid ID" }); return; }
    const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, id));
    if (!project) { res.status(404).json({ error: "Not found" }); return; }
    const key = TEMPLATE_KEY_PREFIX + project.title;
    const [settings] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, key));
    res.json({ project: serializeProject(project), templateData: settings?.value ?? null });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
