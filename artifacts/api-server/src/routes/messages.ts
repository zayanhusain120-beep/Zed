import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { eq, asc } from "drizzle-orm";
import { db, messagesTable, usersTable, projectsTable } from "@workspace/db";
import {
  ListMessagesParams,
  ListMessagesResponse,
  CreateMessageParams,
  CreateMessageBody,
  CreateMessageResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function requireAuth(req: any, res: any, next: any) {
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  req.userId = userId;
  next();
}

router.get("/projects/:id/messages", requireAuth, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = ListMessagesParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const messages = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.projectId, params.data.id))
    .orderBy(asc(messagesTable.createdAt));

  res.json(ListMessagesResponse.parse(
    messages.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    }))
  ));
});

router.post("/projects/:id/messages", requireAuth, async (req: any, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const params = CreateMessageParams.safeParse({ id: parseInt(rawId, 10) });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = CreateMessageBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const clerkId = req.userId as string;

  const [project] = await db
    .select()
    .from(projectsTable)
    .where(eq(projectsTable.id, params.data.id));

  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkId, clerkId));

  const senderRole = user?.role ?? "worker";
  const senderName = user?.name ?? null;

  const [message] = await db
    .insert(messagesTable)
    .values({
      projectId: params.data.id,
      senderId: clerkId,
      senderName,
      senderRole,
      content: parsed.data.content,
      type: parsed.data.type,
      fileUrl: parsed.data.fileUrl ?? null,
      fileName: parsed.data.fileName ?? null,
    })
    .returning();

  res.status(201).json(CreateMessageResponse.parse({
    ...message,
    createdAt: message.createdAt.toISOString(),
  }));
});

export default router;
