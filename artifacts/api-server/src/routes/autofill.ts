import { Router, type Request, type Response, type NextFunction } from "express";
import { db, autofillProfiles, autofillQuestions, resumesTable, usersTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";
import jwt from "jsonwebtoken";

const router = Router();

const JWT_SECRET = process.env["SESSION_SECRET"] ?? "jobstuffsai-secret-2024";

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const auth = req.headers["authorization"];
  if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Not authenticated." });
  try {
    const decoded = jwt.verify(auth.slice(7), JWT_SECRET) as { id: number; email: string; name: string; role: string };
    (req as any).user = decoded;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token." });
  }
}

// ─── GET /api/autofill/profile — full profile for extension ─
router.get("/profile", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;

    const [user] = await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
      .from(usersTable).where(eq(usersTable.id, userId));

    const [profile] = await db.select().from(autofillProfiles).where(eq(autofillProfiles.userId, userId));
    const [resume] = await db.select().from(resumesTable)
      .where(eq(resumesTable.isDefault, true))
      .limit(1);
    const [fallbackResume] = resume ? [resume] :
      await db.select().from(resumesTable).limit(1);

    res.json({ user, autofillProfile: profile || null, resume: fallbackResume || null });
  } catch (err) {
    res.status(500).json({ error: "Failed to load profile" });
  }
});

// ─── PUT /api/autofill/profile — save autofill profile ──────
router.put("/profile", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const {
      phone, address, city, state, zipCode, country,
      linkedinUrl, githubUrl, portfolioUrl,
      currentTitle, currentCompany, yearsExperience,
      desiredSalary, noticePeriod, workAuthorization,
      requireSponsorship, willingToRelocate,
    } = req.body;

    const data = {
      phone: phone || "", address: address || "", city: city || "",
      state: state || "", zipCode: zipCode || "", country: country || "United States",
      linkedinUrl: linkedinUrl || "", githubUrl: githubUrl || "", portfolioUrl: portfolioUrl || "",
      currentTitle: currentTitle || "", currentCompany: currentCompany || "",
      yearsExperience: yearsExperience || "", desiredSalary: desiredSalary || "",
      noticePeriod: noticePeriod || "2 weeks",
      workAuthorization: workAuthorization || "US Citizen / Permanent Resident",
      requireSponsorship: !!requireSponsorship,
      willingToRelocate: !!willingToRelocate,
    };

    const existing = await db.select({ id: autofillProfiles.id })
      .from(autofillProfiles).where(eq(autofillProfiles.userId, userId));

    let profile;
    if (existing.length > 0) {
      [profile] = await db.update(autofillProfiles)
        .set(data).where(eq(autofillProfiles.userId, userId)).returning();
    } else {
      [profile] = await db.insert(autofillProfiles)
        .values({ userId, ...data }).returning();
    }
    res.json(profile);
  } catch (err) {
    res.status(500).json({ error: "Failed to save profile" });
  }
});

// ─── GET /api/autofill/questions — Q&A bank ─────────────────
router.get("/questions", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const questions = await db.select().from(autofillQuestions)
      .where(eq(autofillQuestions.userId, userId))
      .orderBy(desc(autofillQuestions.timesUsed));
    res.json(questions);
  } catch (err) {
    res.status(500).json({ error: "Failed to load questions" });
  }
});

// ─── POST /api/autofill/questions — save Q&A ────────────────
router.post("/questions", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { question, answer, company, category } = req.body;
    if (!question || !answer) return res.status(400).json({ error: "question and answer required" });

    // Check for duplicate (case-insensitive)
    const existing = await db.select().from(autofillQuestions)
      .where(eq(autofillQuestions.userId, userId));
    const dup = existing.find(q =>
      q.question.toLowerCase().trim() === question.toLowerCase().trim()
    );

    if (dup) {
      const [updated] = await db.update(autofillQuestions)
        .set({ answer, company: company || dup.company, timesUsed: (dup.timesUsed || 0) + 1 })
        .where(eq(autofillQuestions.id, dup.id)).returning();
      return res.json(updated);
    }

    const [qa] = await db.insert(autofillQuestions)
      .values({ userId, question, answer, company: company || "", category: category || "custom" })
      .returning();
    res.json(qa);
  } catch (err) {
    res.status(500).json({ error: "Failed to save Q&A" });
  }
});

// ─── POST /api/autofill/questions/use — increment usage ─────
router.post("/questions/use", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { id } = req.body;
    const [cur] = await db.select({ t: autofillQuestions.timesUsed })
      .from(autofillQuestions)
      .where(and(eq(autofillQuestions.id, id), eq(autofillQuestions.userId, userId)));
    await db.update(autofillQuestions)
      .set({ timesUsed: (cur?.t || 0) + 1 })
      .where(and(eq(autofillQuestions.id, id), eq(autofillQuestions.userId, userId)));
    res.json({ ok: true });
  } catch {
    res.json({ ok: true }); // non-critical
  }
});

// ─── PUT /api/autofill/questions/:id — edit Q&A ─────────────
router.put("/questions/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { answer, question } = req.body;
    const [updated] = await db.update(autofillQuestions)
      .set({ answer, question })
      .where(and(eq(autofillQuestions.id, parseInt(req.params.id)), eq(autofillQuestions.userId, userId)))
      .returning();
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update" });
  }
});

// ─── DELETE /api/autofill/questions/:id ─────────────────────
router.delete("/questions/:id", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    await db.delete(autofillQuestions)
      .where(and(eq(autofillQuestions.id, parseInt(req.params.id)), eq(autofillQuestions.userId, userId)));
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete" });
  }
});

// ─── POST /api/autofill/generate-answer — AI answers Q ──────
router.post("/generate-answer", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { question, company, jobTitle, resumeText, profile } = req.body;
    if (!question) return res.status(400).json({ error: "question required" });

    const [resume] = await db.select().from(resumesTable)
      .where(eq(resumesTable.isDefault, true)).limit(1);

    const ctx = resumeText || (resume ? `${resume.summary}\n${resume.experience}` : "");
    const profileCtx = profile ? JSON.stringify(profile) : "";

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You answer job application questions concisely and professionally based on the applicant's resume and profile.
Return JSON: { "answer": "string" }
Rules:
- Keep answers under 200 words unless a cover letter is requested
- Be specific, confident, and honest
- For yes/no questions return "Yes" or "No" only
- For salary: return the number/range from profile
- For availability/start date: use notice period from profile`,
        },
        {
          role: "user",
          content: `Question: "${question}"
Company: ${company || "Unknown"}
Job Title: ${jobTitle || "Unknown"}

My Resume/Profile:
${ctx}
${profileCtx}

Answer the question above as if I am filling the application form.`,
        },
      ],
    });

    const parsed = JSON.parse(completion.choices[0].message.content!);
    res.json({ answer: parsed.answer || "" });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate answer" });
  }
});

// ─── POST /api/autofill/cover-letter — generate cover letter ─
router.post("/cover-letter", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { jobTitle, company, resumeText, name } = req.body;

    const [resume] = await db.select().from(resumesTable)
      .where(eq(resumesTable.isDefault, true)).limit(1);

    const ctx = resumeText || (resume ? `${resume.summary}\n${resume.experience}\nSkills: ${resume.skills}` : "");
    const applicantName = name || resume?.fullName || "Applicant";

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You write compelling, personalized cover letters. Return JSON: { "coverLetter": "string" }
Rules:
- 3 paragraphs max, conversational yet professional
- Opening: genuine interest in the specific role + company
- Middle: 2-3 specific skills/achievements from the resume that match the role
- Close: call to action
- DO NOT use generic phrases like "I am excited to apply"`,
        },
        {
          role: "user",
          content: `Write a cover letter for:
Job Title: ${jobTitle || "Software Engineer"}
Company: ${company || "this company"}
Applicant: ${applicantName}

Resume / Background:
${ctx}`,
        },
      ],
    });

    const parsed = JSON.parse(completion.choices[0].message.content!);
    res.json({ coverLetter: parsed.coverLetter || "" });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate cover letter" });
  }
});

// ─── POST /api/autofill/tailor-resume — preserve format ─────
router.post("/tailor-resume", requireAuth, async (req, res) => {
  try {
    const userId = (req as any).user.id;
    const { resumeId, jobTitle, company, jobDescription } = req.body;

    const resumeList = resumeId
      ? await db.select().from(resumesTable).where(eq(resumesTable.id, parseInt(resumeId)))
      : await db.select().from(resumesTable).where(eq(resumesTable.isDefault, true)).limit(1);

    if (!resumeList.length) return res.status(404).json({ error: "Resume not found" });
    const resume = resumeList[0];

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You tailor resumes by making TARGETED, MINIMAL changes only. Preserve all formatting, structure, and sections exactly.
Return JSON with these exact fields (preserve original text for unchanged sections):
{
  "summary": "updated summary text",
  "skills": "updated skills (comma-separated, same format)",
  "experience": "updated experience (same format as input, only reword bullet points that are relevant)",
  "changes": ["list of what you changed and why"]
}
Rules:
- DO NOT add new jobs/positions that don't exist
- DO NOT remove skills the person has
- ONLY reorder/highlight skills relevant to the job
- Update summary to mention the target role/company
- Reword at most 2-3 experience bullets to better match the job keywords
- Keep the same number of bullet points`,
        },
        {
          role: "user",
          content: `Tailor this resume for: ${jobTitle} at ${company}

Job Description:
${jobDescription || "Not provided"}

Original Resume:
SUMMARY: ${resume.summary}
SKILLS: ${resume.skills}
EXPERIENCE: ${resume.experience}
EDUCATION: ${resume.education}

Return the tailored version preserving all structure and format.`,
        },
      ],
    });

    const parsed = JSON.parse(completion.choices[0].message.content!);
    res.json({
      original: { summary: resume.summary, skills: resume.skills, experience: resume.experience },
      tailored: parsed,
      resumeId: resume.id,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to tailor resume" });
  }
});

export default router;
