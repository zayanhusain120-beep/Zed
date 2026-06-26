import { Router, type IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import { db, messagesTable, projectsTable, workersTable } from "@workspace/db";
import {
  ListMessagesParams,
  ListMessagesResponse,
  CreateMessageParams,
  CreateMessageBody,
  CreateMessageResponse,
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

router.get("/projects/:id/messages", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ListMessagesParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  // Only return chat messages (filter out legacy submission/revision_request types)
  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.projectId, params.data.id))
    .orderBy(asc(messagesTable.createdAt));

  const chatMessages = messages.filter((m) =>
    m.type === "text" || m.type === "file"
  );

  res.json(
    ListMessagesResponse.parse(
      chatMessages.map((m) => ({
        ...m,
        type: m.type === "file" ? "file" : "text",
        createdAt: m.createdAt.toISOString(),
      })),
    ),
  );
});

router.post("/projects/:id/messages", requireRole, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = CreateMessageParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = CreateMessageBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project) { res.status(404).json({ error: "Project not found" }); return; }

  const senderRole = req.userRole as "worker" | "admin";
  let senderId: string = senderRole;
  let senderName = senderRole === "admin" ? "Admin" : "Worker";

  if (senderRole === "worker") {
    const workerId = req.headers["x-worker-id"];
    if (workerId && typeof workerId === "string") {
      const [w] = await db.select().from(workersTable).where(eq(workersTable.id, workerId));
      if (w) {
        senderId = w.id;
        senderName = w.name.split(" ")[0]; // first name only
      }
    }
  }

  const [message] = await db
    .insert(messagesTable)
    .values({
      projectId: params.data.id,
      senderId,
      senderName,
      senderRole,
      content: parsed.data.content,
      type: parsed.data.fileUrl ? "file" : "text",
      fileUrl: parsed.data.fileUrl ?? null,
      fileName: parsed.data.fileName ?? null,
    })
    .returning();

  res.status(201).json(
    CreateMessageResponse.parse({
      ...message,
      createdAt: message.createdAt.toISOString(),
    }),
  );
});

export default router;
