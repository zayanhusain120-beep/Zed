import { Router, type IRouter } from "express";
import healthRouter from "./health";
import projectsRouter from "./projects";
import messagesRouter from "./messages";
import usersRouter from "./users";
import uploadRouter from "./upload";
import submissionsRouter from "./submissions";
import workersRouter from "./workers";
import sheetsRouter from "./sheets";
import storageRouter from "./storage";
import screeningRouter from "./screening";
import emailOtpRouter from "./email-otp";
import gcodeRouter from "./gcode";

const router: IRouter = Router();

router.use(healthRouter);
router.use(projectsRouter);
router.use(messagesRouter);
router.use(usersRouter);
router.use(uploadRouter);
router.use(submissionsRouter);
router.use(workersRouter);
router.use(sheetsRouter);
router.use(storageRouter);
router.use(screeningRouter);
router.use(emailOtpRouter);
router.use(gcodeRouter);

export default router;
