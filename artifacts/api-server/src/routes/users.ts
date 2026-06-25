import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import {
  GetMeResponse,
  UpdateMyRoleBody,
  UpdateMyRoleResponse,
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

router.get("/users/me", requireAuth, async (req: any, res): Promise<void> => {
  const clerkId = req.userId as string;

  let [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkId, clerkId));

  if (!user) {
    const auth = getAuth(req);
    const clerkUser = auth?.sessionClaims;
    const name = (clerkUser?.name as string) || null;
    const email = (clerkUser?.email as string) || null;

    [user] = await db
      .insert(usersTable)
      .values({ clerkId, name, email, role: "worker" })
      .returning();
  }

  res.json(GetMeResponse.parse({
    ...user,
    createdAt: user.createdAt.toISOString(),
  }));
});

router.patch("/users/me/role", requireAuth, async (req: any, res): Promise<void> => {
  const parsed = UpdateMyRoleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const clerkId = req.userId as string;
  const [user] = await db
    .update(usersTable)
    .set({ role: parsed.data.role })
    .where(eq(usersTable.clerkId, clerkId))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json(UpdateMyRoleResponse.parse({
    ...user,
    createdAt: user.createdAt.toISOString(),
  }));
});

export default router;
