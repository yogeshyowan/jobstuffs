import { Router, type IRouter } from "express";
import { eq, desc, sql, and, gte } from "drizzle-orm";
import { db, campaignsTable, campaignRunsTable, jobsTable, applicationsTable, activitiesTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

// ── List campaigns ───────────────────────────────────────────────────────────
router.get("/campaigns", async (_req, res): Promise<void> => {
  const campaigns = await db.select().from(campaignsTable).orderBy(desc(campaignsTable.createdAt));
  res.json(campaigns);
});

// ── Create campaign ──────────────────────────────────────────────────────────
router.post("/campaigns", async (req, res): Promise<void> => {
  const { name, jobTitle, location, keywords, excludeKeywords, maxDaily, scheduleType, status, resumeText, alertEmail } = req.body as {
    name?: string; jobTitle?: string; location?: string; keywords?: string;
    excludeKeywords?: string; maxDaily?: number; scheduleType?: string;
    status?: string; resumeText?: string; alertEmail?: string;
  };

  if (!name || !jobTitle || !location) {
    res.status(400).json({ error: "name, jobTitle, and location are required" });
    return;
  }

  const nextRunAt = computeNextRun(scheduleType ?? "daily");

  const [campaign] = await db.insert(campaignsTable).values({
    name: name.trim(),
    jobTitle: jobTitle.trim(),
    location: location.trim(),
    keywords: keywords?.trim() ?? "",
    excludeKeywords: excludeKeywords?.trim() ?? "",
    maxDaily: Math.min(Number(maxDaily) || 5, 20),
    scheduleType: scheduleType ?? "daily",
    status: status ?? "active",
    resumeText: resumeText?.trim() ?? "",
    alertEmail: alertEmail?.trim() ?? "",
    nextRunAt,
  }).returning();

  res.status(201).json(campaign);
});

// ── Get campaign ─────────────────────────────────────────────────────────────
router.get("/campaigns/stats", async (_req, res): Promise<void> => {
  const campaigns = await db.select().from(campaignsTable);
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const runsToday = await db.select().from(campaignRunsTable)
    .where(gte(campaignRunsTable.ranAt, todayStart));

  const totalAppliedToday = runsToday.reduce((s, r) => s + r.jobsApplied, 0);
  const totalAppliedAllTime = campaigns.reduce((s, c) => s + c.totalApplied, 0);
  const activeCampaigns = campaigns.filter(c => c.status === "active").length;
  const dueCampaigns = campaigns.filter(c =>
    c.status === "active" && c.nextRunAt && new Date(c.nextRunAt) <= new Date()
  );

  res.json({
    totalCampaigns: campaigns.length,
    activeCampaigns,
    totalAppliedAllTime,
    totalAppliedToday,
    dueCampaigns: dueCampaigns.map(c => c.id),
  });
});

router.get("/campaigns/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  const [campaign] = await db.select().from(campaignsTable).where(eq(campaignsTable.id, id));
  if (!campaign) { res.status(404).json({ error: "Campaign not found" }); return; }
  res.json(campaign);
});

// ── Update campaign ──────────────────────────────────────────────────────────
router.patch("/campaigns/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const { name, jobTitle, location, keywords, excludeKeywords, maxDaily, scheduleType, status, resumeText, alertEmail } = req.body as Record<string, string | number>;

  const patch: Partial<typeof campaignsTable.$inferInsert> = {};
  if (name !== undefined)           patch.name = String(name);
  if (jobTitle !== undefined)       patch.jobTitle = String(jobTitle);
  if (location !== undefined)       patch.location = String(location);
  if (keywords !== undefined)       patch.keywords = String(keywords);
  if (excludeKeywords !== undefined) patch.excludeKeywords = String(excludeKeywords);
  if (maxDaily !== undefined)       patch.maxDaily = Math.min(Number(maxDaily) || 5, 20);
  if (scheduleType !== undefined)   { patch.scheduleType = String(scheduleType); patch.nextRunAt = computeNextRun(String(scheduleType)); }
  if (status !== undefined)         patch.status = String(status);
  if (resumeText !== undefined)     patch.resumeText = String(resumeText);
  if (alertEmail !== undefined)     patch.alertEmail = String(alertEmail);

  const [updated] = await db.update(campaignsTable).set(patch).where(eq(campaignsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Campaign not found" }); return; }
  res.json(updated);
});

// ── Delete campaign ──────────────────────────────────────────────────────────
router.delete("/campaigns/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  const [deleted] = await db.delete(campaignsTable).where(eq(campaignsTable.id, id)).returning();
  if (!deleted) { res.status(404).json({ error: "Campaign not found" }); return; }
  res.sendStatus(204);
});

// ── Get run history ──────────────────────────────────────────────────────────
router.get("/campaigns/:id/runs", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  const runs = await db.select().from(campaignRunsTable)
    .where(eq(campaignRunsTable.campaignId, id))
    .orderBy(desc(campaignRunsTable.ranAt))
    .limit(30);
  res.json(runs);
});

// ── Run campaign ─────────────────────────────────────────────────────────────
router.post("/campaigns/:id/run", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const [campaign] = await db.select().from(campaignsTable).where(eq(campaignsTable.id, id));
  if (!campaign) { res.status(404).json({ error: "Campaign not found" }); return; }
  if (campaign.status !== "active") { res.status(400).json({ error: "Campaign is paused" }); return; }
  if (!campaign.resumeText) { res.status(400).json({ error: "No resume text — edit the campaign and add your resume first" }); return; }

  const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
  if (!RAPIDAPI_KEY) { res.status(503).json({ error: "RAPIDAPI_KEY not configured" }); return; }

  const maxToApply = campaign.maxDaily;
  const appliedJobsResult: Array<{ title: string; company: string; location: string; url: string; applicationId?: number }> = [];
  let jobsFound = 0;
  let jobsApplied = 0;
  let jobsSkipped = 0;

  try {
    // ── Step 1: Search jobs via JSearch API ────────────────────────────────
    const searchQuery = [campaign.jobTitle, campaign.keywords].filter(Boolean).join(" ");
    const jSearchUrl = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(`${searchQuery} in ${campaign.location}`)}&num_pages=2&date_posted=month`;

    const searchRes = await fetch(jSearchUrl, {
      headers: { "x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "jsearch.p.rapidapi.com" },
    });

    if (!searchRes.ok) throw new Error("Job search API failed");

    const searchData = await searchRes.json() as { data?: Array<{
      job_id: string; job_title: string; employer_name: string; job_city?: string; job_country?: string;
      job_description?: string; job_apply_link?: string; job_employment_type?: string;
    }> };

    const rawJobs = (searchData.data ?? []).filter(j => {
      const titleLower = j.job_title.toLowerCase();
      const campTitle = campaign.jobTitle.toLowerCase();
      // Basic filtering: title must be somewhat related
      if (!titleLower.includes(campTitle.split(" ")[0].toLowerCase())) return false;
      // Exclude keyword filtering
      if (campaign.excludeKeywords) {
        const excludes = campaign.excludeKeywords.split(",").map(k => k.trim().toLowerCase()).filter(Boolean);
        if (excludes.some(ex => titleLower.includes(ex) || (j.job_description ?? "").toLowerCase().includes(ex))) return false;
      }
      return true;
    });

    jobsFound = rawJobs.length;
    const toApply = rawJobs.slice(0, maxToApply);

    // ── Step 2: For each job, generate cover letter + save application ─────
    for (const rawJob of toApply) {
      const jobTitle = rawJob.job_title;
      const company = rawJob.employer_name;
      const location = [rawJob.job_city, rawJob.job_country].filter(Boolean).join(", ");
      const description = rawJob.job_description ?? "";
      const url = rawJob.job_apply_link ?? "";

      try {
        // Quick AI cover letter (shorter prompt for batch speed)
        const completion = await openai.chat.completions.create({
          model: "gpt-4.1",
          max_completion_tokens: 600,
          messages: [
            {
              role: "system",
              content: "You are a professional cover letter writer. Write a concise, compelling 2–3 paragraph cover letter tailored to the job. Start with a strong hook. Be specific. Under 250 words. Plain text only.",
            },
            {
              role: "user",
              content: `Job: ${jobTitle} at ${company}\nDescription: ${description.slice(0, 1500)}\n\nResume:\n${campaign.resumeText.slice(0, 2000)}\n\nWrite the cover letter.`,
            },
          ],
        });

        const coverLetter = completion.choices[0]?.message?.content ?? "";

        // Save job
        const [savedJob] = await db.insert(jobsTable).values({
          title: jobTitle,
          company,
          location,
          description,
          source: "loop-apply",
          sourceUrl: url,
          status: "applied",
        }).returning();

        // Save application
        const [savedApp] = await db.insert(applicationsTable).values({
          jobId: savedJob.id,
          status: "submitted",
          appliedAt: new Date(),
          coverLetter,
          jobTitle,
          company,
          notes: `Auto-applied via LoopApplyAI campaign: "${campaign.name}"`,
        }).returning();

        appliedJobsResult.push({ title: jobTitle, company, location, url, applicationId: savedApp.id });
        jobsApplied++;
      } catch {
        jobsSkipped++;
      }
    }

    jobsSkipped += Math.max(0, rawJobs.length - toApply.length);

    // ── Step 3: Save run record ────────────────────────────────────────────
    await db.insert(campaignRunsTable).values({
      campaignId: id,
      ranAt: new Date(),
      jobsFound,
      jobsApplied,
      jobsSkipped,
      runStatus: "completed",
      appliedJobs: appliedJobsResult,
    });

    // ── Step 4: Update campaign stats ──────────────────────────────────────
    const nextRunAt = computeNextRun(campaign.scheduleType);
    await db.update(campaignsTable).set({
      totalApplied: campaign.totalApplied + jobsApplied,
      appliedToday: campaign.appliedToday + jobsApplied,
      lastRunAt: new Date(),
      nextRunAt,
    }).where(eq(campaignsTable.id, id));

    // Activity log
    if (jobsApplied > 0) {
      await db.insert(activitiesTable).values({
        type: "application_submitted",
        title: "LoopApplyAI Campaign Ran",
        description: `Campaign "${campaign.name}" applied to ${jobsApplied} job${jobsApplied !== 1 ? "s" : ""}`,
        entityId: id,
      });
    }

    res.json({ jobsFound, jobsApplied, jobsSkipped, appliedJobs: appliedJobsResult, nextRunAt });
  } catch (err) {
    console.error("campaign run error:", err);

    // Save failed run
    await db.insert(campaignRunsTable).values({
      campaignId: id,
      ranAt: new Date(),
      jobsFound,
      jobsApplied,
      jobsSkipped,
      runStatus: "failed",
      appliedJobs: appliedJobsResult,
    }).catch(() => {});

    res.status(500).json({ error: err instanceof Error ? err.message : "Campaign run failed" });
  }
});

// ── Helper ───────────────────────────────────────────────────────────────────
function computeNextRun(scheduleType: string): Date {
  const now = new Date();
  switch (scheduleType) {
    case "twice_daily": {
      const next = new Date(now);
      next.setHours(now.getHours() + 12, 0, 0, 0);
      return next;
    }
    case "weekly": {
      const next = new Date(now);
      next.setDate(now.getDate() + 7);
      next.setHours(9, 0, 0, 0);
      return next;
    }
    case "manual":
      return new Date(now.getTime() + 1000 * 60 * 60 * 24 * 365); // far future
    default: {
      // daily — next 9am
      const next = new Date(now);
      next.setDate(now.getDate() + 1);
      next.setHours(9, 0, 0, 0);
      return next;
    }
  }
}

export default router;
