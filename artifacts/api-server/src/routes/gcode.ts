import { Router, type IRouter } from "express";
import { eq, inArray, desc } from "drizzle-orm";
import { db, gcodeFilesTable, gcodeRevisionsTable, workersTable, projectsTable } from "@workspace/db";
import { fetchSheetVariants, fetchDemandBySku } from "../lib/sheetsFeed";

const router: IRouter = Router();

const VALID_STATUSES = new Set(["needs_gcode", "ready_to_test", "needs_revision", "verified"]);

function requireAdmin(req: any, res: any, next: any) {
  if (req.headers["x-role"] !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

// Row for a SKU that has never been touched (no assignment, no file yet).
function needsGcodeStub(v: any) {
  return {
    sku: v.sku,
    productName: v.product_name,
    variantName: v.variant_name,
    status: "needs_gcode" as const,
    driveLink: null,
    fileName: null,
    currentVersion: 0,
    revisionPurpose: null,
    assignedWorkerId: null,
    assignedWorkerName: null,
    assignedExternalName: null,
  };
}

// GET /api/admin/gcode-files — every SKU from the sheet, merged with its
// gcode/assignment status, demand, and the linked project's status (if any).
router.get("/admin/gcode-files", requireAdmin, async (_req, res): Promise<void> => {
  try {
    const [variants, files, demand, workers, projects] = await Promise.all([
      fetchSheetVariants(),
      db.select().from(gcodeFilesTable),
      fetchDemandBySku().catch(() => new Map<string, number>()),
      db.select({ id: workersTable.id, name: workersTable.name })
        .from(workersTable).where(eq(workersTable.suspended, false)),
      db.select({ title: projectsTable.title, status: projectsTable.status }).from(projectsTable),
    ]);
    const bySku = new Map(files.map((f) => [f.sku, f]));
    const projectStatusByProduct = new Map(projects.map((p) => [p.title, p.status]));

    const items = variants
      .filter((v: any) => v.sku)
      .map((v: any) => {
        const file = bySku.get(v.sku);
        const base = file
          ? {
              sku: file.sku,
              productName: file.productName,
              variantName: file.variantName,
              status: file.status,
              driveLink: file.driveLink,
              fileName: file.fileName,
              currentVersion: file.currentVersion,
              revisionPurpose: file.revisionPurpose,
              assignedWorkerId: file.assignedWorkerId,
              assignedWorkerName: file.assignedWorkerName,
              assignedExternalName: file.assignedExternalName,
            }
          : needsGcodeStub(v);
        return {
          ...base,
          demand: demand.get(v.sku) ?? 0,
          projectStatus: projectStatusByProduct.get(v.product_name) ?? null,
        };
      });

    res.json({ items, workers });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/gcode-files/:sku/status — set the status directly, in
// either direction (needs_gcode <-> ready_to_test <-> needs_revision <-> verified).
// Lazily creates the row if this SKU hasn't been touched yet.
router.patch("/admin/gcode-files/:sku/status", requireAdmin, async (req, res): Promise<void> => {
  try {
    const { sku } = req.params;
    const { status, purpose, productName, variantName } = req.body as {
      status?: string; purpose?: string; productName?: string; variantName?: string;
    };
    if (!status || !VALID_STATUSES.has(status)) {
      res.status(400).json({ error: "Valid status is required" });
      return;
    }

    const [existing] = await db.select().from(gcodeFilesTable).where(eq(gcodeFilesTable.sku, sku));
    const revisionPurpose = status === "needs_revision" ? (purpose?.trim() || null) : null;

    let file;
    if (existing) {
      [file] = await db.update(gcodeFilesTable)
        .set({ status, revisionPurpose })
        .where(eq(gcodeFilesTable.sku, sku))
        .returning();
    } else {
      if (!productName || !variantName) {
        res.status(400).json({ error: "productName and variantName are required for a new SKU" });
        return;
      }
      [file] = await db.insert(gcodeFilesTable).values({ sku, productName, variantName, status, revisionPurpose }).returning();
    }

    res.json({ file });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/gcode-files/:sku/link — set/replace the Drive link, bumping
// the version and logging history. Works regardless of current status — the
// link and the status are independent of each other. Lazily creates the row
// if this SKU hasn't been touched yet.
router.patch("/admin/gcode-files/:sku/link", requireAdmin, async (req, res): Promise<void> => {
  try {
    const { sku } = req.params;
    const { driveLink, note, productName, variantName } = req.body as {
      driveLink?: string; note?: string; productName?: string; variantName?: string;
    };
    if (!driveLink?.trim()) { res.status(400).json({ error: "driveLink is required" }); return; }

    const [existing] = await db.select().from(gcodeFilesTable).where(eq(gcodeFilesTable.sku, sku));
    const nextVersion = (existing?.currentVersion ?? 0) + 1;

    let file;
    if (existing) {
      [file] = await db.update(gcodeFilesTable)
        .set({ driveLink: driveLink.trim(), currentVersion: nextVersion })
        .where(eq(gcodeFilesTable.sku, sku))
        .returning();
    } else {
      if (!productName || !variantName) {
        res.status(400).json({ error: "productName and variantName are required for a new SKU" });
        return;
      }
      [file] = await db.insert(gcodeFilesTable).values({
        sku, productName, variantName,
        driveLink: driveLink.trim(),
        currentVersion: nextVersion,
      }).returning();
    }

    await db.insert(gcodeRevisionsTable).values({
      gcodeFileId: file.id,
      versionNumber: nextVersion,
      driveLink: driveLink.trim(),
      purpose: note?.trim() || (nextVersion === 1 ? "Initial upload" : "Updated file"),
    });

    res.json({ file });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/gcode-files/:sku/history — version history, newest first
router.get("/admin/gcode-files/:sku/history", requireAdmin, async (req, res): Promise<void> => {
  try {
    const { sku } = req.params;
    const [existing] = await db.select().from(gcodeFilesTable).where(eq(gcodeFilesTable.sku, sku));
    if (!existing) { res.json({ history: [] }); return; }

    const history = await db.select().from(gcodeRevisionsTable)
      .where(eq(gcodeRevisionsTable.gcodeFileId, existing.id))
      .orderBy(desc(gcodeRevisionsTable.versionNumber));
    res.json({ history });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/gcode-files/product/:productName/assign — platform worker
// or 3rd-party name. One person does every variant of a product, so this
// writes the same assignee to every SKU belonging to it, lazily creating rows
// (status needs_gcode) for any variant that hasn't been touched yet.
router.patch("/admin/gcode-files/product/:productName/assign", requireAdmin, async (req, res): Promise<void> => {
  try {
    const productName = decodeURIComponent(req.params.productName);
    const { workerId, externalName } = req.body as { workerId?: string; externalName?: string };
    if (!workerId && !externalName?.trim()) {
      res.status(400).json({ error: "workerId or externalName is required" });
      return;
    }

    let assignedWorkerName: string | null = null;
    if (workerId) {
      const [worker] = await db.select({ name: workersTable.name }).from(workersTable).where(eq(workersTable.id, workerId));
      if (!worker) { res.status(404).json({ error: "Worker not found" }); return; }
      assignedWorkerName = worker.name;
    }
    const patch = {
      assignedWorkerId: workerId ?? null,
      assignedWorkerName: workerId ? assignedWorkerName : null,
      assignedExternalName: workerId ? null : externalName!.trim(),
    };

    const variants = (await fetchSheetVariants()).filter((v: any) => v.product_name === productName && v.sku);
    if (variants.length === 0) { res.status(404).json({ error: "Product not found" }); return; }

    const existingRows = await db.select().from(gcodeFilesTable)
      .where(inArray(gcodeFilesTable.sku, variants.map((v: any) => v.sku)));
    const existingSkus = new Set(existingRows.map((r) => r.sku));

    if (existingSkus.size > 0) {
      await db.update(gcodeFilesTable).set(patch).where(inArray(gcodeFilesTable.sku, [...existingSkus]));
    }
    const missing = variants.filter((v: any) => !existingSkus.has(v.sku));
    if (missing.length > 0) {
      await db.insert(gcodeFilesTable).values(
        missing.map((v: any) => ({ sku: v.sku, productName: v.product_name, variantName: v.variant_name, ...patch }))
      );
    }

    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/gcode-files/product/:productName/unassign
router.patch("/admin/gcode-files/product/:productName/unassign", requireAdmin, async (req, res): Promise<void> => {
  try {
    const productName = decodeURIComponent(req.params.productName);
    await db.update(gcodeFilesTable)
      .set({ assignedWorkerId: null, assignedWorkerName: null, assignedExternalName: null })
      .where(eq(gcodeFilesTable.productName, productName));
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
