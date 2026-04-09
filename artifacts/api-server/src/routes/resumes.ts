import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, resumesTable, activitiesTable } from "@workspace/db";
import {
  CreateResumeBody,
  GetResumeParams,
  GetResumeResponse,
  UpdateResumeParams,
  UpdateResumeBody,
  UpdateResumeResponse,
  DeleteResumeParams,
  TailorResumeParams,
  TailorResumeBody,
  ListResumesResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/resumes", async (_req, res): Promise<void> => {
  const resumes = await db.select().from(resumesTable).orderBy(resumesTable.createdAt);
  res.json(ListResumesResponse.parse(resumes));
});

router.post("/resumes", async (req, res): Promise<void> => {
  const parsed = CreateResumeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [resume] = await db.insert(resumesTable).values(parsed.data).returning();

  await db.insert(activitiesTable).values({
    type: "resume_created",
    title: "Resume Created",
    description: `Created resume "${resume.title}"`,
    entityId: resume.id,
  });

  res.status(201).json(GetResumeResponse.parse(resume));
});

router.get("/resumes/:id", async (req, res): Promise<void> => {
  const params = GetResumeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [resume] = await db.select().from(resumesTable).where(eq(resumesTable.id, params.data.id));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }

  res.json(GetResumeResponse.parse(resume));
});

router.patch("/resumes/:id", async (req, res): Promise<void> => {
  const params = UpdateResumeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateResumeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [resume] = await db.update(resumesTable).set(parsed.data).where(eq(resumesTable.id, params.data.id)).returning();
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }

  res.json(UpdateResumeResponse.parse(resume));
});

router.delete("/resumes/:id", async (req, res): Promise<void> => {
  const params = DeleteResumeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [resume] = await db.delete(resumesTable).where(eq(resumesTable.id, params.data.id)).returning();
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }

  res.sendStatus(204);
});

router.post("/resumes/:id/tailor", async (req, res): Promise<void> => {
  const params = TailorResumeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = TailorResumeBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [original] = await db.select().from(resumesTable).where(eq(resumesTable.id, params.data.id));
  if (!original) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }

  const [tailored] = await db.insert(resumesTable).values({
    title: `${original.title} (Tailored)`,
    fullName: original.fullName,
    email: original.email,
    phone: original.phone,
    location: original.location,
    summary: original.summary,
    experience: original.experience,
    education: original.education,
    skills: original.skills,
    certifications: original.certifications,
    isDefault: false,
    tailoredForJobId: body.data.jobId,
  }).returning();

  await db.insert(activitiesTable).values({
    type: "resume_created",
    title: "Resume Tailored",
    description: `Tailored resume "${tailored.title}" for job #${body.data.jobId}`,
    entityId: tailored.id,
  });

  res.status(201).json(GetResumeResponse.parse(tailored));
});

export default router;
