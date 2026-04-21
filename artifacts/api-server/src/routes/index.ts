import { Router, type IRouter } from "express";
import healthRouter from "./health";
import resumesRouter from "./resumes";
import jobsRouter from "./jobs";
import applicationsRouter from "./applications";
import contactsRouter from "./contacts";
import interviewsRouter from "./interviews";
import skillsRouter from "./skills";
import dashboardRouter from "./dashboard";
import aiRouter from "./ai";
import authRouter from "./auth";
import campaignsRouter from "./campaigns";
import autofillRouter from "./autofill";
import recruiterRouter from "./recruiter";
import webhooksRouter from "./webhooks";
import publishRouter from "./publish";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(resumesRouter);
router.use(jobsRouter);
router.use(applicationsRouter);
router.use(contactsRouter);
router.use(interviewsRouter);
router.use(skillsRouter);
router.use(dashboardRouter);
router.use(aiRouter);
router.use(campaignsRouter);
router.use("/api/autofill", autofillRouter);
router.use(recruiterRouter);
router.use(webhooksRouter);
router.use(publishRouter);

export default router;
