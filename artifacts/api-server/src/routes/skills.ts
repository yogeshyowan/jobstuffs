import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, resumesTable, jobsTable } from "@workspace/db";
import {
  AnalyzeSkillGapsBody,
  AnalyzeSkillGapsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/skills/analysis", async (req, res): Promise<void> => {
  const parsed = AnalyzeSkillGapsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [resume] = await db.select().from(resumesTable).where(eq(resumesTable.id, parsed.data.resumeId));
  if (!resume) {
    res.status(404).json({ error: "Resume not found" });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, parsed.data.jobId));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const currentSkills = resume.skills.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
  const requiredSkills = job.requirements.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);

  const currentLower = currentSkills.map(s => s.toLowerCase());
  const missingSkills = requiredSkills.filter(r => !currentLower.some(c => c.includes(r.toLowerCase()) || r.toLowerCase().includes(c)));
  const matchedSkills = requiredSkills.filter(r => currentLower.some(c => c.includes(r.toLowerCase()) || r.toLowerCase().includes(c)));

  const overallScore = requiredSkills.length > 0
    ? Math.round((matchedSkills.length / requiredSkills.length) * 100)
    : 0;

  const recommendations = missingSkills.map(s => `Learn "${s}" through online courses or projects to strengthen your application`);

  res.json(AnalyzeSkillGapsResponse.parse({
    resumeId: resume.id,
    jobId: job.id,
    currentSkills,
    requiredSkills,
    missingSkills,
    recommendations,
    overallScore,
  }));
});

export default router;
