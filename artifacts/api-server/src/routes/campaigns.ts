import { Router, type IRouter } from "express";
import { eq, desc, sql, and, gte, lte } from "drizzle-orm";
import { db, campaignsTable, campaignRunsTable, jobsTable, applicationsTable, activitiesTable, autofillProfiles, resumesTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

// ── List campaigns ───────────────────────────────────────────────────────────
router.get("/campaigns", async (_req, res): Promise<void> => {
  const campaigns = await db.select().from(campaignsTable).orderBy(desc(campaignsTable.createdAt));
  res.json(campaigns);
});

// ── Create campaign ──────────────────────────────────────────────────────────
router.post("/campaigns", async (req, res): Promise<void> => {
  const {
    name, jobTitle, location, keywords, excludeKeywords, maxDaily,
    scheduleType, status, resumeText, alertEmail,
    minMatchScore, useAutofillProfile, runTime,
  } = req.body as {
    name?: string; jobTitle?: string; location?: string; keywords?: string;
    excludeKeywords?: string; maxDaily?: number; scheduleType?: string;
    status?: string; resumeText?: string; alertEmail?: string;
    minMatchScore?: number; useAutofillProfile?: boolean; runTime?: string;
  };

  if (!name || !jobTitle || !location) {
    res.status(400).json({ error: "name, jobTitle, and location are required" });
    return;
  }

  const rt = runTime ?? "09:00";
  const nextRunAt = computeNextRun(scheduleType ?? "daily", rt);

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
    minMatchScore: Math.min(Math.max(Number(minMatchScore) || 60, 0), 100),
    useAutofillProfile: useAutofillProfile !== false,
    runTime: rt,
    nextRunAt,
  }).returning();

  res.status(201).json(campaign);
});

// ── Stats ─────────────────────────────────────────────────────────────────────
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

// ── Get campaign ──────────────────────────────────────────────────────────────
router.get("/campaigns/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  const [campaign] = await db.select().from(campaignsTable).where(eq(campaignsTable.id, id));
  if (!campaign) { res.status(404).json({ error: "Campaign not found" }); return; }
  res.json(campaign);
});

// ── Update campaign ───────────────────────────────────────────────────────────
router.patch("/campaigns/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const {
    name, jobTitle, location, keywords, excludeKeywords, maxDaily,
    scheduleType, status, resumeText, alertEmail,
    minMatchScore, useAutofillProfile, runTime,
  } = req.body as Record<string, string | number | boolean>;

  const patch: Partial<typeof campaignsTable.$inferInsert> = {};
  if (name !== undefined)              patch.name = String(name);
  if (jobTitle !== undefined)          patch.jobTitle = String(jobTitle);
  if (location !== undefined)          patch.location = String(location);
  if (keywords !== undefined)          patch.keywords = String(keywords);
  if (excludeKeywords !== undefined)   patch.excludeKeywords = String(excludeKeywords);
  if (maxDaily !== undefined)          patch.maxDaily = Math.min(Number(maxDaily) || 5, 20);
  if (status !== undefined)            patch.status = String(status);
  if (resumeText !== undefined)        patch.resumeText = String(resumeText);
  if (alertEmail !== undefined)        patch.alertEmail = String(alertEmail);
  if (minMatchScore !== undefined)     patch.minMatchScore = Math.min(Math.max(Number(minMatchScore), 0), 100);
  if (useAutofillProfile !== undefined) patch.useAutofillProfile = Boolean(useAutofillProfile);
  if (runTime !== undefined)           patch.runTime = String(runTime);

  if (scheduleType !== undefined) {
    patch.scheduleType = String(scheduleType);
    patch.nextRunAt = computeNextRun(String(scheduleType), patch.runTime ?? "09:00");
  } else if (runTime !== undefined) {
    const [existing] = await db.select({ scheduleType: campaignsTable.scheduleType })
      .from(campaignsTable).where(eq(campaignsTable.id, id));
    if (existing) patch.nextRunAt = computeNextRun(existing.scheduleType, String(runTime));
  }

  const [updated] = await db.update(campaignsTable).set(patch).where(eq(campaignsTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Campaign not found" }); return; }
  res.json(updated);
});

// ── Delete campaign ───────────────────────────────────────────────────────────
router.delete("/campaigns/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  const [deleted] = await db.delete(campaignsTable).where(eq(campaignsTable.id, id)).returning();
  if (!deleted) { res.status(404).json({ error: "Campaign not found" }); return; }
  res.sendStatus(204);
});

// ── Run history ───────────────────────────────────────────────────────────────
router.get("/campaigns/:id/runs", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  const runs = await db.select().from(campaignRunsTable)
    .where(eq(campaignRunsTable.campaignId, id))
    .orderBy(desc(campaignRunsTable.ranAt))
    .limit(30);
  res.json(runs);
});

// ── Run campaign ──────────────────────────────────────────────────────────────
router.post("/campaigns/:id/run", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }
  try {
    const result = await executeCampaignRun(id);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Campaign run failed";
    if (msg === "Campaign not found") res.status(404).json({ error: msg });
    else if (msg.startsWith("Campaign is")) res.status(400).json({ error: msg });
    else res.status(500).json({ error: msg });
  }
});

// ── Exported runner (used by scheduler) ──────────────────────────────────────
export async function executeCampaignRun(id: number) {
  const [campaign] = await db.select().from(campaignsTable).where(eq(campaignsTable.id, id));
  if (!campaign) throw new Error("Campaign not found");
  if (campaign.status !== "active") throw new Error("Campaign is paused");

  const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
  if (!RAPIDAPI_KEY) throw new Error("RAPIDAPI_KEY not configured");

  // ── Load autofill profile + resume if enabled ─────────────────────────────
  let profileContext = "";
  let resolvedResumeText = campaign.resumeText;

  if (campaign.useAutofillProfile) {
    try {
      const [profile] = await db.select().from(autofillProfiles).limit(1);
      const [defaultResume] = await db.select().from(resumesTable).where(eq(resumesTable.isDefault, true)).limit(1);
      const [anyResume] = defaultResume ? [defaultResume] : await db.select().from(resumesTable).limit(1);

      if (anyResume) {
        const rText = anyResume.content ?? [anyResume.summary, anyResume.experience, anyResume.skills].filter(Boolean).join("\n\n");
        if (rText) resolvedResumeText = rText;
      }

      if (profile) {
        profileContext = `\nCandidate profile:
- Desired Salary: ${profile.desiredSalary || "Not specified"}
- Notice Period: ${profile.noticePeriod || "2 weeks"}
- Work Authorization: ${profile.workAuthorization || "Not specified"}
- Requires Sponsorship: ${profile.requireSponsorship ? "Yes" : "No"}
- Willing to Relocate: ${profile.willingToRelocate ? "Yes" : "No"}
- LinkedIn: ${profile.linkedinUrl || "Not provided"}
- GitHub: ${profile.githubUrl || "Not provided"}`;
      }
    } catch { /* non-fatal */ }
  }

  const minScore = campaign.minMatchScore ?? 60;
  const maxToApply = campaign.maxDaily;
  const appliedJobsResult: Array<{ title: string; company: string; location: string; url: string; matchScore?: number; applicationId?: number }> = [];
  let jobsFound = 0;
  let jobsApplied = 0;
  let jobsSkipped = 0;

  try {
    // ── Step 1: Search jobs via JSearch ──────────────────────────────────────
    const searchQuery = [campaign.jobTitle, campaign.keywords].filter(Boolean).join(" ");
    const jSearchUrl = `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(`${searchQuery} in ${campaign.location}`)}&num_pages=2&date_posted=month`;

    const searchRes = await fetch(jSearchUrl, {
      headers: { "x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "jsearch.p.rapidapi.com" },
    });
    if (!searchRes.ok) throw new Error("Job search API failed");

    const searchData = await searchRes.json() as { data?: Array<{
      job_id: string; job_title: string; employer_name: string; job_city?: string; job_country?: string;
      job_description?: string; job_apply_link?: string;
    }> };

    const rawJobs = (searchData.data ?? []).filter(j => {
      const titleLower = j.job_title.toLowerCase();
      const campTitle = campaign.jobTitle.toLowerCase();
      if (!titleLower.includes(campTitle.split(" ")[0].toLowerCase())) return false;
      if (campaign.excludeKeywords) {
        const excludes = campaign.excludeKeywords.split(",").map(k => k.trim().toLowerCase()).filter(Boolean);
        if (excludes.some(ex => titleLower.includes(ex) || (j.job_description ?? "").toLowerCase().includes(ex))) return false;
      }
      return true;
    });

    jobsFound = rawJobs.length;

    // ── Step 2: Score + apply each job ───────────────────────────────────────
    for (const rawJob of rawJobs) {
      if (jobsApplied >= maxToApply) { jobsSkipped++; continue; }

      const jobTitle = rawJob.job_title;
      const company = rawJob.employer_name;
      const location = [rawJob.job_city, rawJob.job_country].filter(Boolean).join(", ");
      const description = rawJob.job_description ?? "";
      const url = rawJob.job_apply_link ?? "";

      try {
        // ── Score this job vs resume ────────────────────────────────────────
        const scoreCompletion = await openai.chat.completions.create({
          model: "gpt-4.1",
          max_completion_tokens: 100,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: `Score how well the candidate's resume matches this job. Return ONLY JSON: {"score": <0-100>, "reason": "<one sentence>"}`,
            },
            {
              role: "user",
              content: `Job: ${jobTitle} at ${company}\nJD: ${description.slice(0, 1000)}\n\nResume: ${resolvedResumeText.slice(0, 1500)}`,
            },
          ],
        });

        const scoreData = JSON.parse(scoreCompletion.choices[0]?.message?.content ?? "{}") as { score?: number; reason?: string };
        const matchScore = Math.min(100, Math.max(0, Number(scoreData.score ?? 0)));

        if (matchScore < minScore) {
          jobsSkipped++;
          continue;
        }

        // ── Generate cover letter ───────────────────────────────────────────
        const coverCompletion = await openai.chat.completions.create({
          model: "gpt-4.1",
          max_completion_tokens: 600,
          messages: [
            {
              role: "system",
              content: "You are a professional cover letter writer. Write a concise, compelling 2–3 paragraph cover letter tailored to the job. Start with a strong hook. Be specific. Under 250 words. Plain text only.",
            },
            {
              role: "user",
              content: `Job: ${jobTitle} at ${company}\nLocation: ${location}${profileContext}\nDescription: ${description.slice(0, 1200)}\n\nResume:\n${resolvedResumeText.slice(0, 1800)}\n\nWrite the cover letter.`,
            },
          ],
        });

        const coverLetter = coverCompletion.choices[0]?.message?.content ?? "";

        // ── Save job + application ──────────────────────────────────────────
        const [savedJob] = await db.insert(jobsTable).values({
          title: jobTitle, company, location, description,
          source: "loop-apply", sourceUrl: url, matchScore, status: "applied",
        }).returning();

        const [savedApp] = await db.insert(applicationsTable).values({
          jobId: savedJob.id, status: "submitted", appliedAt: new Date(),
          coverLetter, jobTitle, company,
          notes: `Auto-applied via LoopApplyAI · Campaign: "${campaign.name}" · Match: ${matchScore}%`,
        }).returning();

        appliedJobsResult.push({ title: jobTitle, company, location, url, matchScore, applicationId: savedApp.id });
        jobsApplied++;
      } catch {
        jobsSkipped++;
      }
    }

    // ── Step 3: Save run record ───────────────────────────────────────────────
    await db.insert(campaignRunsTable).values({
      campaignId: id, ranAt: new Date(),
      jobsFound, jobsApplied, jobsSkipped,
      runStatus: "completed",
      appliedJobs: appliedJobsResult,
    });

    // ── Step 4: Update campaign stats ─────────────────────────────────────────
    const nextRunAt = computeNextRun(campaign.scheduleType, campaign.runTime ?? "09:00");
    await db.update(campaignsTable).set({
      totalApplied: campaign.totalApplied + jobsApplied,
      appliedToday: campaign.appliedToday + jobsApplied,
      lastRunAt: new Date(),
      nextRunAt,
    }).where(eq(campaignsTable.id, id));

    if (jobsApplied > 0) {
      await db.insert(activitiesTable).values({
        type: "application_submitted",
        title: "LoopApplyAI Campaign Ran",
        description: `Campaign "${campaign.name}" applied to ${jobsApplied} job${jobsApplied !== 1 ? "s" : ""} (min match: ${minScore}%)`,
        entityId: id,
      });
    }

    return { jobsFound, jobsApplied, jobsSkipped, appliedJobs: appliedJobsResult, nextRunAt };
  } catch (err) {
    await db.insert(campaignRunsTable).values({
      campaignId: id, ranAt: new Date(),
      jobsFound, jobsApplied, jobsSkipped,
      runStatus: "failed", appliedJobs: appliedJobsResult,
    }).catch(() => {});
    throw err;
  }
}

// ── Helper: compute next run timestamp ───────────────────────────────────────
export function computeNextRun(scheduleType: string, runTime = "09:00"): Date {
  const [hStr, mStr] = runTime.split(":");
  const h = Math.min(23, Math.max(0, Number(hStr) || 9));
  const m = Math.min(59, Math.max(0, Number(mStr) || 0));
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
      next.setHours(h, m, 0, 0);
      return next;
    }
    case "manual":
      return new Date(now.getTime() + 1000 * 60 * 60 * 24 * 365);
    default: {
      // daily — next occurrence of runTime
      const next = new Date(now);
      next.setHours(h, m, 0, 0);
      if (next <= now) next.setDate(next.getDate() + 1);
      return next;
    }
  }
}

export default router;
