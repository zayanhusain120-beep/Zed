import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import messagesRouter from "./messages";
import usersRouter from "./users";
import uploadRouter from "./upload";
import submissionsRouter from "./submissions";
import workersRouter from "./workers";
import sheetsRouter from "./sheets";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(messagesRouter);
router.use(usersRouter);
router.use(uploadRouter);
router.use(submissionsRouter);
router.use(workersRouter);
router.use(sheetsRouter);

export default router;
