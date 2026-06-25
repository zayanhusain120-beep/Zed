import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import messagesRouter from "./messages";
import usersRouter from "./users";
import uploadRouter from "./upload";
import submissionsRouter from "./submissions";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(messagesRouter);
router.use(usersRouter);
router.use(uploadRouter);
router.use(submissionsRouter);

export default router;
