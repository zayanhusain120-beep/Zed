import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, workersTable } from "@workspace/db";
import {
  ListWorkersResponse,
  RegisterWorkerBody,
  RegisterWorkerResponse,
  UpdateWorkerSuspendParams,
  UpdateWorkerSuspendBody,
  UpdateWorkerSuspendResponse,
  VerifyCodeBody,
  VerifyCodeResponse,
} from "@workspace/api-zod";

const ADMIN_CODE = "200611";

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
  return {
    ...w,
    accessCode: w.accessCode ?? null,
    suspended: w.suspended,
    createdAt: w.createdAt.toISOString(),
  };
}

async function generateUniqueCode(): Promise<string> {
  for (let attempts = 0; attempts < 20; attempts++) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    if (code === ADMIN_CODE) continue;
    const [existing] = await db.select().from(workersTable).where(eq(workersTable.accessCode, code));
    if (!existing) return code;
  }
  throw new Error("Could not generate a unique access code");
}

// Verify an access code — open (no auth required)
router.post("/verify-code", async (req: any, res): Promise<void> => {
  const parsed = VerifyCodeBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { code } = parsed.data;

  if (code === ADMIN_CODE) {
    res.json(VerifyCodeResponse.parse({ role: "admin", workerId: null }));
    return;
  }

  const [worker] = await db.select().from(workersTable).where(eq(workersTable.accessCode, code));

  if (!worker) {
    res.status(401).json({ error: "Invalid access code" });
    return;
  }

  if (worker.suspended) {
    res.status(401).json({ error: "Your account has been suspended. Please contact admin." });
    return;
  }

  res.json(VerifyCodeResponse.parse({
    role: "worker",
    workerId: worker.id,
    worker: serializeWorker(worker),
  }));
});

// List workers — admin only
router.get("/workers", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }
  const workers = await db.select().from(workersTable).orderBy(workersTable.createdAt);
  res.json(ListWorkersResponse.parse(workers.map(serializeWorker)));
});

// Register a new worker — open (no auth required, called before login)
router.post("/workers", async (req: any, res): Promise<void> => {
  const parsed = RegisterWorkerBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { id, name, email, paymentMethod, paymentHandle, source, screeningAnswers } = parsed.data as any;

  // If worker ID already exists, return their profile (idempotent)
  const [existing] = await db.select().from(workersTable).where(eq(workersTable.id, id));
  if (existing) {
    res.json(RegisterWorkerResponse.parse(serializeWorker(existing)));
    return;
  }

  const accessCode = await generateUniqueCode();

  const [worker] = await db
    .insert(workersTable)
    .values({ id, name, email, paymentMethod, paymentHandle, source, accessCode, screeningAnswers: screeningAnswers ?? null })
    .returning();

  res.json(RegisterWorkerResponse.parse(serializeWorker(worker)));
});

// Suspend / unsuspend a worker — admin only
router.patch("/workers/:id/suspend", requireRole, async (req: any, res): Promise<void> => {
  if (req.userRole !== "admin") { res.status(403).json({ error: "Forbidden" }); return; }

  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = UpdateWorkerSuspendParams.safeParse({ id: rawId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateWorkerSuspendBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [worker] = await db
    .update(workersTable)
    .set({ suspended: parsed.data.suspended })
    .where(eq(workersTable.id, params.data.id))
    .returning();

  if (!worker) { res.status(404).json({ error: "Worker not found" }); return; }

  res.json(UpdateWorkerSuspendResponse.parse(serializeWorker(worker)));
});

export default router;
