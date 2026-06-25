import { Router, type IRouter } from "express";
import { GetMeResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/users/me", (req: any, res): void => {
  const role = req.headers["x-role"];
  if (role !== "worker" && role !== "admin") {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  res.json(
    GetMeResponse.parse({
      id: 1,
      clerkId: role,
      name: role === "admin" ? "Admin" : "Worker",
      email: null,
      role,
      createdAt: new Date().toISOString(),
    }),
  );
});

export default router;
