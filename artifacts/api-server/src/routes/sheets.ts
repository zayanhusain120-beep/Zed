import { Router, type IRouter } from "express";
import { eq, and, or } from "drizzle-orm";
import { db, projectsTable, workersTable, appSettingsTable } from "@workspace/db";

const router: IRouter = Router();

const SAMPLE_PROJECTS_KEY = "sample_projects";

// ── In-memory cache (regular feed only) ──────────────────────────────────────
let cache: { data: any[]; ts: number } | null = null;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function fetchSheets(): Promise<any[]> {
  const now = Date.now();
  if (cache && now - cache.ts < CACHE_TTL) return cache.data;

  const url = process.env["SHEETS_ENDPOINT"];
  if (!url) throw new Error("SHEETS_ENDPOINT environment variable is not set");

  const res = await fetch(`${url}?sheet=replit-feed`);
  if (!res.ok) throw new Error(`Sheets fetch failed: ${res.status}`);
  const json = await res.json() as { data: any[] };
  cache = { data: json.data, ts: now };
  return json.data;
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
  cache = null;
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

export default router;
