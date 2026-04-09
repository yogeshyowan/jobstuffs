import { Router, type IRouter } from "express";
import { eq, ilike, and, sql } from "drizzle-orm";
import { db, jobsTable, resumesTable, activitiesTable } from "@workspace/db";
import {
  CreateJobBody,
  GetJobParams,
  GetJobResponse,
  UpdateJobParams,
  UpdateJobBody,
  UpdateJobResponse,
  DeleteJobParams,
  ListJobsQueryParams,
  ListJobsResponse,
  GetJobMatchScoreParams,
  GetJobMatchScoreResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/jobs", async (req, res): Promise<void> => {
  const query = ListJobsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.status) {
    conditions.push(eq(jobsTable.status, query.data.status));
  }
  if (query.data.source) {
    conditions.push(eq(jobsTable.source, query.data.source));
  }
  if (query.data.search) {
    conditions.push(
      sql`(${jobsTable.title} ILIKE ${"%" + query.data.search + "%"} OR ${jobsTable.company} ILIKE ${"%" + query.data.search + "%"})`
    );
  }

  const jobs = await db
    .select()
    .from(jobsTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(jobsTable.createdAt);

  res.json(ListJobsResponse.parse(jobs));
});

router.post("/jobs", async (req, res): Promise<void> => {
  const parsed = CreateJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [job] = await db.insert(jobsTable).values(parsed.data).returning();

  await db.insert(activitiesTable).values({
    type: "job_saved",
    title: "Job Saved",
    description: `Saved "${job.title}" at ${job.company}`,
    entityId: job.id,
  });

  res.status(201).json(GetJobResponse.parse(job));
});

router.get("/jobs/:id", async (req, res): Promise<void> => {
  const params = GetJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(GetJobResponse.parse(job));
});

router.patch("/jobs/:id", async (req, res): Promise<void> => {
  const params = UpdateJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [job] = await db.update(jobsTable).set(parsed.data).where(eq(jobsTable.id, params.data.id)).returning();
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(UpdateJobResponse.parse(job));
});

router.delete("/jobs/:id", async (req, res): Promise<void> => {
  const params = DeleteJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.delete(jobsTable).where(eq(jobsTable.id, params.data.id)).returning();
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.sendStatus(204);
});

router.get("/jobs/:id/match-score", async (req, res): Promise<void> => {
  const params = GetJobMatchScoreParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const [defaultResume] = await db.select().from(resumesTable).where(eq(resumesTable.isDefault, true));

  const jobRequirements = job.requirements.toLowerCase().split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  const resumeSkills = defaultResume
    ? defaultResume.skills.toLowerCase().split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)
    : [];

  const matchedSkills = resumeSkills.filter(s => jobRequirements.some(r => r.includes(s) || s.includes(r)));
  const missingSkills = jobRequirements.filter(r => !resumeSkills.some(s => r.includes(s) || s.includes(r)));

  const score = jobRequirements.length > 0
    ? Math.round((matchedSkills.length / jobRequirements.length) * 100)
    : 0;

  const suggestions = missingSkills.slice(0, 3).map(s => `Consider learning or highlighting "${s}" on your resume`);

  res.json(GetJobMatchScoreResponse.parse({
    jobId: job.id,
    score,
    matchedSkills,
    missingSkills,
    suggestions,
  }));
});

export default router;
