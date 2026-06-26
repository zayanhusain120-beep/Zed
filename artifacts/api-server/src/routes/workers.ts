import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, workersTable } from "@workspace/db";
import { ListWorkersResponse, RegisterWorkerBody, RegisterWorkerResponse } from "@workspace/api-zod";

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

function serializeWorker(w: typeof workersTable.$inferSelect) {
  return { ...w, createdAt: w.createdAt.toISOString() };
}

router.get("/workers", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }
  const workers = await db.select().from(workersTable).orderBy(workersTable.createdAt);
  res.json(ListWorkersResponse.parse(workers.map(serializeWorker)));
});

router.post("/workers", async (req: any, res): Promise<void> => {
  const parsed = RegisterWorkerBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { id, name, email, handle, paymentMethod, source } = parsed.data;

  // Upsert: if a worker with this ID already exists, return it; otherwise create
  const [existing] = await db.select().from(workersTable).where(eq(workersTable.id, id));
  if (existing) {
    res.json(RegisterWorkerResponse.parse(serializeWorker(existing)));
    return;
  }

  // Also check by handle — update ID if re-registering with same handle
  const [byHandle] = await db.select().from(workersTable).where(eq(workersTable.handle, handle));
  if (byHandle) {
    res.json(RegisterWorkerResponse.parse(serializeWorker(byHandle)));
    return;
  }

  const [worker] = await db
    .insert(workersTable)
    .values({ id, name, email, handle, paymentMethod, source })
    .returning();

  res.json(RegisterWorkerResponse.parse(serializeWorker(worker)));
});

export default router;
