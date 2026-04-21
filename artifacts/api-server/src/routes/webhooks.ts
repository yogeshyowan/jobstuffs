import { Router, type Request, type Response, type NextFunction } from "express";
import { db, autofillProfiles, resumesTable, usersTable, jobsTable, applicationsTable, activitiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";
import jwt from "jsonwebtoken";

const router = Router();
const JWT_SECRET = process.env["SESSION_SECRET"] ?? "jobstuffsai-secret-2024";

// ─── Auth helpers ────────────────────────────────────────────
function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Not authenticated." });
  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as { id: number };
    (req as any).user = decoded;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token." });
  }
}

function verifyWebhookToken(token: string): number | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET + "_webhook") as { id: number; webhook: true };
    if (!decoded.webhook) return null;
    return decoded.id;
  } catch {
    return null;
  }
}

async function loadUserContext(userId: number) {
  const [user] = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
    .from(usersTable).where(eq(usersTable.id, userId));
  const [profile] = await db.select().from(autofillProfiles).where(eq(autofillProfiles.userId, userId));
  const [resume] = await db.select().from(resumesTable).where(eq(resumesTable.isDefault, true)).limit(1);
  const [fallback] = resume ? [resume] : await db.select().from(resumesTable).limit(1);
  return { user, profile: profile ?? null, resume: fallback ?? null };
}

async function runAutoApplyForJob(userId: number, job: {
  jobTitle: string; company: string; jobDescription: string;
  jobUrl?: string; jobLocation?: string; notes?: string;
}) {
  const { profile, resume } = await loadUserContext(userId);
  const resumeText = resume?.content ?? [resume?.summary, resume?.experience, resume?.skills].filter(Boolean).join("\n\n") ?? "";

  const profileContext = profile ? `
- Desired Salary: ${profile.desiredSalary || "Not specified"}
- Notice Period: ${profile.noticePeriod || "Not specified"}
- Work Authorization: ${profile.workAuthorization || "Not specified"}
- Requires Sponsorship: ${profile.requireSponsorship ? "Yes" : "No"}
- Willing to Relocate: ${profile.willingToRelocate ? "Yes" : "No"}
- LinkedIn: ${profile.linkedinUrl || "Not provided"}
- GitHub: ${profile.githubUrl || "Not provided"}
- Portfolio: ${profile.portfolioUrl || "Not provided"}` : "";

  const completion = await openai.chat.completions.create({
    model: "gpt-4.1",
    max_completion_tokens: 2000,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are a professional career coach. Generate a cover letter and application summary for the job. Return ONLY valid JSON:
{
  "coverLetter": "3-paragraph cover letter under 300 words. Hook opening, 2 relevant achievements, call to action",
  "matchScore": 75,
  "notes": "One sentence summary of fit"
}`,
      },
      {
        role: "user",
        content: `Job Title: ${job.jobTitle}\nCompany: ${job.company}\nLocation: ${job.jobLocation ?? "Not specified"}${profileContext}\n\nJob Description:\n${job.jobDescription.slice(0, 2500)}\n\nResume:\n${resumeText.slice(0, 2000)}`,
      },
    ],
  });

  const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as {
    coverLetter?: string; matchScore?: number; notes?: string;
  };

  const [dbJob] = await db.insert(jobsTable).values({
    title: job.jobTitle,
    company: job.company,
    location: job.jobLocation ?? "Not specified",
    description: job.jobDescription.slice(0, 5000),
    source: "zapier",
    sourceUrl: job.jobUrl ?? "",
    matchScore: parsed.matchScore ?? null,
    status: "applied",
  }).returning();

  const [application] = await db.insert(applicationsTable).values({
    jobId: dbJob.id,
    resumeId: resume?.id ?? null,
    status: "submitted",
    appliedAt: new Date(),
    coverLetter: parsed.coverLetter ?? "",
    jobTitle: dbJob.title,
    company: dbJob.company,
    notes: job.notes ?? parsed.notes ?? "Applied via Zapier automation",
  }).returning();

  await db.insert(activitiesTable).values({
    type: "application_submitted",
    title: "Zapier Auto-Applied",
    description: `Zapier auto-applied to "${dbJob.title}" at ${dbJob.company}`,
    entityId: application.id,
  });

  return { applicationId: application.id, jobId: dbJob.id, coverLetter: parsed.coverLetter ?? "", matchScore: parsed.matchScore ?? null };
}

// ─── GET /api/webhooks/token — get user's webhook token ─────
router.get("/webhooks/token", requireAuth, (req, res) => {
  const userId = (req as any).user.id;
  const webhookToken = jwt.sign({ id: userId, webhook: true }, JWT_SECRET + "_webhook");
  res.json({ webhookToken });
});

// ─── POST /api/webhooks/auto-apply ──────────────────────────
// Zapier calls this with one job's details → generates cover letter + saves application
router.post("/webhooks/auto-apply", async (req, res): Promise<void> => {
  const token = (req.headers["x-webhook-token"] as string) ?? req.body.webhookToken;
  if (!token) { res.status(401).json({ error: "Missing x-webhook-token header" }); return; }

  const userId = verifyWebhookToken(token);
  if (!userId) { res.status(401).json({ error: "Invalid webhook token" }); return; }

  const { jobTitle, company, jobDescription, jobUrl, jobLocation, notes } = req.body as {
    jobTitle?: string; company?: string; jobDescription?: string;
    jobUrl?: string; jobLocation?: string; notes?: string;
  };

  if (!jobTitle || !company || !jobDescription) {
    res.status(400).json({ error: "jobTitle, company, and jobDescription are required" });
    return;
  }

  try {
    const result = await runAutoApplyForJob(userId, { jobTitle, company, jobDescription, jobUrl, jobLocation, notes });
    res.status(201).json({ success: true, ...result });
  } catch (err) {
    console.error("webhook auto-apply error:", err);
    res.status(500).json({ error: "Failed to process auto-apply" });
  }
});

// ─── POST /api/webhooks/loop-apply ──────────────────────────
// Accepts EITHER a flat single job payload OR a { jobs: [...] } array.
// Both are valid — single jobs are wrapped into an array automatically.
router.post("/webhooks/loop-apply", async (req, res): Promise<void> => {
  const token = (req.headers["x-webhook-token"] as string) ?? req.body.webhookToken;
  if (!token) { res.status(401).json({ error: "Missing x-webhook-token header" }); return; }

  const userId = verifyWebhookToken(token);
  if (!userId) { res.status(401).json({ error: "Invalid webhook token" }); return; }

  const body = req.body as {
    jobs?: Array<{ jobTitle: string; company: string; jobDescription: string; jobUrl?: string; jobLocation?: string }>;
    jobTitle?: string; company?: string; jobDescription?: string;
    jobUrl?: string; jobLocation?: string; notes?: string;
  };

  // Accept flat single-job payload (same shape as /auto-apply)
  let jobs: Array<{ jobTitle: string; company: string; jobDescription: string; jobUrl?: string; jobLocation?: string; notes?: string }>;
  if (Array.isArray(body.jobs) && body.jobs.length > 0) {
    jobs = body.jobs;
  } else if (body.jobTitle && body.company && body.jobDescription) {
    jobs = [{ jobTitle: body.jobTitle, company: body.company, jobDescription: body.jobDescription, jobUrl: body.jobUrl, jobLocation: body.jobLocation, notes: body.notes }];
  } else {
    res.status(400).json({
      error: "Send either a 'jobs' array OR flat fields: jobTitle, company, jobDescription (required), jobUrl, jobLocation (optional)",
      example_single: { jobTitle: "Software Engineer", company: "Acme Corp", jobDescription: "...", jobUrl: "https://...", jobLocation: "New York, NY" },
      example_batch: { jobs: [{ jobTitle: "Software Engineer", company: "Acme Corp", jobDescription: "..." }] },
    });
    return;
  }

  const batch = jobs.slice(0, 10);
  const results: Array<{ jobTitle: string; company: string; status: string; applicationId?: number; error?: string }> = [];

  for (const job of batch) {
    if (!job.jobTitle || !job.company || !job.jobDescription) {
      results.push({ jobTitle: job.jobTitle ?? "?", company: job.company ?? "?", status: "skipped", error: "Missing required fields" });
      continue;
    }
    try {
      const r = await runAutoApplyForJob(userId, job);
      results.push({ jobTitle: job.jobTitle, company: job.company, status: "applied", applicationId: r.applicationId });
    } catch (err) {
      results.push({ jobTitle: job.jobTitle, company: job.company, status: "failed", error: String(err) });
    }
  }

  const applied = results.filter(r => r.status === "applied").length;
  res.status(201).json({ success: true, total: batch.length, applied, skipped: batch.length - applied, results });
});

export default router;
