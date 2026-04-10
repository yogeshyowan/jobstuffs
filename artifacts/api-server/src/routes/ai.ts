import { Router, type IRouter } from "express";
import multer from "multer";
import mammoth from "mammoth";
import { openai } from "@workspace/integrations-openai-ai-server";
import { openrouter } from "@workspace/integrations-openrouter-ai";
import { db, resumesTable, activitiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const FREE_MODEL = "meta-llama/llama-3.3-70b-instruct:free";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "text/plain",
    ];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only PDF, DOCX, DOC, and TXT files are supported"));
  },
});

const router: IRouter = Router();

router.post("/ai/upload-resume", upload.single("file"), async (req, res): Promise<void> => {
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  let text = "";
  try {
    if (file.mimetype === "application/pdf") {
      const pdfParse = (await import("pdf-parse/lib/pdf-parse.js" as string)).default as (buf: Buffer) => Promise<{ text: string }>;
      const parsed = await pdfParse(file.buffer);
      text = parsed.text;
    } else if (
      file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      file.mimetype === "application/msword"
    ) {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      text = result.value;
    } else {
      text = file.buffer.toString("utf-8");
    }
  } catch (err) {
    res.status(422).json({ error: "Could not extract text from file. Please paste the text manually." });
    return;
  }

  if (!text || text.trim().length < 20) {
    res.status(422).json({ error: "Could not extract readable text from file. Try pasting the text directly." });
    return;
  }

  res.json({ text: text.trim() });
});

router.post("/ai/parse-resume", async (req, res): Promise<void> => {
  const { text } = req.body as { text?: string };
  if (!text || text.trim().length < 20) {
    res.status(400).json({ error: "Resume text is required (min 20 characters)" });
    return;
  }

  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 4096,
    messages: [
      {
        role: "system",
        content: `You are an expert resume parser. Extract structured data from resume text and return valid JSON only. 
Return exactly this JSON structure (no markdown, no explanation):
{
  "fullName": "string",
  "email": "string or null",
  "phone": "string or null",
  "location": "string or null",
  "currentTitle": "string - their most recent job title or target role",
  "summary": "string - professional summary (2-3 sentences)",
  "skills": ["array", "of", "skill", "strings"],
  "primaryRole": "string - the main job role to search for (e.g. Software Engineer, Product Manager)",
  "yearsOfExperience": "number or null",
  "education": [{"degree": "string", "institution": "string", "year": "string or null"}],
  "experience": [{"title": "string", "company": "string", "duration": "string", "description": "string"}],
  "searchKeywords": ["array", "of", "3-5 job", "search keywords derived from skills and role"]
}`
      },
      {
        role: "user",
        content: `Parse this resume:\n\n${text}`
      }
    ]
  });

  const raw = completion.choices[0]?.message?.content ?? "{}";
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = { error: "Could not parse resume. Please check the text and try again.", raw };
  }

  res.json(parsed);
});

interface JSearchJob {
  job_id: string;
  employer_name: string;
  job_title: string;
  job_apply_link: string;
  job_description: string;
  job_city: string | null;
  job_state: string | null;
  job_country: string | null;
  job_posted_at_datetime_utc: string;
  job_employment_type: string | null;
  job_required_skills: string[] | null;
  job_min_salary: number | null;
  job_max_salary: number | null;
  job_salary_currency: string | null;
  job_salary_period: string | null;
  job_is_remote: boolean;
  job_publisher: string | null;
  employer_logo: string | null;
}

async function searchWithJSearch(query: string, location: string, limitNum: number, datePosted: "week" | "month") {
  const rapidApiKey = process.env.RAPIDAPI_KEY;
  if (!rapidApiKey) return null;

  const searchQ = location ? `${query} in ${location}` : query;
  const url = new URL("https://jsearch.p.rapidapi.com/search");
  url.searchParams.set("query", searchQ);
  url.searchParams.set("date_posted", datePosted);
  url.searchParams.set("num_pages", "3");
  url.searchParams.set("page", "1");

  const resp = await fetch(url.toString(), {
    headers: {
      "X-RapidAPI-Key": rapidApiKey,
      "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
    },
  });
  if (!resp.ok) return null;
  const data = await resp.json() as { status: string; data?: JSearchJob[] };
  if (data.status !== "OK" || !data.data) return null;

  return data.data.slice(0, limitNum).map((job) => {
    const loc = [job.job_city, job.job_state, job.job_country].filter(Boolean).join(", ");
    const salary = job.job_min_salary && job.job_max_salary
      ? `${job.job_salary_currency ?? ""}${job.job_min_salary}–${job.job_max_salary} ${job.job_salary_period ?? ""}`.trim()
      : null;
    return {
      id: job.job_id,
      title: job.job_title,
      company: job.employer_name,
      url: job.job_apply_link,
      location: loc || (job.job_is_remote ? "Remote" : "Not specified"),
      jobType: job.job_employment_type ?? null,
      tags: job.job_required_skills?.slice(0, 6) ?? [],
      salary,
      postedAt: job.job_posted_at_datetime_utc,
      description: job.job_description?.slice(0, 500) || "",
      source: job.job_publisher ?? "JSearch",
      logo: job.employer_logo ?? null,
    };
  });
}

router.post("/ai/search-jobs", async (req, res): Promise<void> => {
  const { query = "", location = "", resumeText = "", limit = 20 } = req.body as {
    query?: string; location?: string; resumeText?: string; limit?: number;
  };
  const limitNum = Math.min(Number(limit) || 20, 50);

  if (!location.trim()) {
    res.status(400).json({ error: "Please enter a location to search for jobs." });
    return;
  }
  if (!process.env.RAPIDAPI_KEY) {
    res.status(503).json({ error: "Job search is not configured. Please add a RAPIDAPI_KEY secret." });
    return;
  }

  // ─── Seed location aliases from user's raw input ───────────────────────────
  // Split the typed location into individual meaningful words (min 3 chars),
  // so "bangalore, karnataka 560100" → ["bangalore", "karnataka", "560100"]
  const seedAliasWords = location
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(w => w.length >= 3);

  let searchQueries: string[] = [query.trim() || "software engineer"];
  let locationAliasWords: string[] = [...new Set(seedAliasWords)];

  // ─── Step 1: AI analyses full resume → search queries + location aliases ───
  try {
    const aiQueryResp = await openrouter.chat.completions.create({
      model: FREE_MODEL,
      max_tokens: 8192,
      messages: [{
        role: "system",
        content: "You are a senior recruiter and job search expert. Return ONLY valid JSON with no markdown fences or extra text."
      }, {
        role: "user",
        content: `Analyse this resume deeply and return a JSON object with exactly these fields:

1. "searchQueries": Array of 3 different JSearch query strings (4-6 words each) that will surface jobs matching this person's SKILLS, DOMAIN, and EXPERIENCE LEVEL. Do NOT just use job title — base queries on their strongest skills and tech stack. Cover different angles (e.g. primary skill set, domain, seniority).
2. "locationAliasWords": Array of INDIVIDUAL WORDS (not phrases) for every possible way this location might appear in a job listing — include: city name(s), alternate spellings, abbreviations, metro area, district, state, country, country code, and any nearby city names. Each element must be a SINGLE word (no spaces, no commas).

Full resume:
${resumeText ? resumeText.slice(0, 3500) : "Not provided"}

Preferred role hint (optional): ${query || "None"}
Location input: ${location}

Return ONLY this JSON (no extra text, no markdown):
{"searchQueries":["...","...","..."],"locationAliasWords":["word1","word2","word3"]}`
      }]
    });

    const raw = aiQueryResp.choices[0]?.message?.content?.trim() ?? "";
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start !== -1 && end !== -1) {
      const parsed = JSON.parse(raw.slice(start, end + 1)) as {
        searchQueries?: string[];
        locationAliasWords?: string[];
      };
      if (Array.isArray(parsed.searchQueries) && parsed.searchQueries.length > 0) {
        searchQueries = parsed.searchQueries.filter(q => q.trim());
      }
      if (Array.isArray(parsed.locationAliasWords) && parsed.locationAliasWords.length > 0) {
        // Merge AI aliases with seed words; keep unique single-word tokens only
        const aiWords = parsed.locationAliasWords
          .flatMap(w => w.toLowerCase().split(/[\s,]+/))
          .filter(w => w.length >= 3);
        locationAliasWords = [...new Set([...seedAliasWords, ...aiWords])];
      }
    }
  } catch { /* use fallbacks */ }

  // ─── Location word-level matcher ────────────────────────────────────────────
  type JobResult = {
    id: string; title: string; company: string; url: string; location: string;
    jobType: string | null; tags: string[]; salary: string | null;
    postedAt: string; description: string; source: string; logo: string | null;
    matchScore?: number; matchReason?: string;
  };

  const jobLocMatchesUserLoc = (job: JobResult): boolean => {
    const jobLocWords = job.location.toLowerCase().split(/[\s,/|()\-]+/).filter(w => w.length >= 3);
    return jobLocWords.some(jw => locationAliasWords.some(aw => jw.includes(aw) || aw.includes(jw)));
  };

  // Build deep links
  const displayQuery = query.trim() || searchQueries[0];
  const linkedInUrl = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(displayQuery)}&location=${encodeURIComponent(location)}&f_TPR=r1209600&sortBy=DD`;
  const naukriSlug = displayQuery.toLowerCase().replace(/\s+/g, "-");
  const naukriLocSlug = location.toLowerCase().replace(/\s+/g, "-");
  const naukriUrl = `https://www.naukri.com/${naukriSlug}-jobs-in-${naukriLocSlug}?jobAge=14`;
  const indeedUrl = `https://www.indeed.com/jobs?q=${encodeURIComponent(displayQuery)}&l=${encodeURIComponent(location)}&fromage=14&sort=date`;

  // ─── Step 2: Fetch from JSearch — run up to 3 queries, deduplicate ────────
  let rawJobs: JobResult[] = [];
  let usedFallback = false;

  const dedupe = (jobs: JobResult[]): JobResult[] => {
    const seen = new Set<string>();
    return jobs.filter(j => {
      const key = `${j.title.toLowerCase()}|${j.company.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  try {
    // Run all search queries in parallel for "week"
    const weekResults = await Promise.allSettled(
      searchQueries.map(q => searchWithJSearch(q, location, 30, "week"))
    );
    const weekJobs = dedupe(
      weekResults.flatMap(r => r.status === "fulfilled" && r.value ? r.value as JobResult[] : [])
    );

    const locFiltered = weekJobs.filter(jobLocMatchesUserLoc);
    rawJobs = (locFiltered.length > 0 ? locFiltered : weekJobs).slice(0, limitNum * 2);

    if (rawJobs.length === 0) {
      // Fallback: run all queries for "month"
      const monthResults = await Promise.allSettled(
        searchQueries.map(q => searchWithJSearch(q, location, 30, "month"))
      );
      const monthJobs = dedupe(
        monthResults.flatMap(r => r.status === "fulfilled" && r.value ? r.value as JobResult[] : [])
      );
      const locFilteredMonth = monthJobs.filter(jobLocMatchesUserLoc);
      rawJobs = (locFilteredMonth.length > 0 ? locFilteredMonth : monthJobs).slice(0, limitNum * 2);
      usedFallback = true;
    }
  } catch {
    res.status(502).json({ error: "Failed to fetch jobs. Please try again." });
    return;
  }

  // ─── Step 3: AI scores every job against the FULL resume ──────────────────
  let jobs: JobResult[] = rawJobs;

  if (rawJobs.length > 0 && resumeText.trim().length > 50) {
    try {
      const jobList = rawJobs.map(j => ({
        id: j.id,
        title: j.title,
        company: j.company,
        description: j.description.slice(0, 400),
      }));

      const scoreResp = await openrouter.chat.completions.create({
        model: FREE_MODEL,
        max_tokens: 8192,
        messages: [{
          role: "system",
          content: "You are a strict career advisor. Return ONLY valid JSON with no markdown fences or extra text."
        }, {
          role: "user",
          content: `Score how well each job matches this candidate's resume. Base your score STRICTLY on:
- Skills overlap (programming languages, frameworks, tools mentioned in resume vs job)
- Domain/industry alignment
- Experience level fit (years of experience, seniority)
- NOT on job title alone

Score 0-100 where:
- 80-100: Excellent match (≥80% of key resume skills align)
- 65-79: Good match (60-79% alignment)
- 40-64: Partial match
- 0-39: Poor match

Full resume (use ALL of it for scoring):
${resumeText.slice(0, 3500)}

Jobs to score:
${JSON.stringify(jobList, null, 2)}

Return ONLY a JSON array:
[{"id":"...","score":85,"reason":"Concise 1-sentence reason referencing specific skills from the resume"}]`
        }]
      });

      const raw = scoreResp.choices[0]?.message?.content?.trim() ?? "";
      const start = raw.indexOf("[");
      const end = raw.lastIndexOf("]");
      if (start !== -1 && end !== -1) {
        const scores = JSON.parse(raw.slice(start, end + 1)) as { id: string; score: number; reason: string }[];
        const scoreMap = new Map(scores.map(s => [s.id, s]));
        const scored = rawJobs.map(j => ({
          ...j,
          matchScore: scoreMap.get(j.id)?.score ?? 50,
          matchReason: scoreMap.get(j.id)?.reason ?? "",
        }));

        // Sort by score desc, surface at least 10 jobs (lower threshold if needed)
        const sorted = scored.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
        const highMatch = sorted.filter(j => (j.matchScore ?? 0) >= 65);
        jobs = (highMatch.length >= 5 ? highMatch : sorted).slice(0, limitNum);
      }
    } catch { /* return unscored jobs */ }
  }

  res.json({
    jobs,
    total: jobs.length,
    usedFallback,
    isRemoteOnly: false,
    hasLocation: true,
    hasRapidApiKey: true,
    aiSearchQuery: searchQueries[0],
    searchLinks: { linkedin: linkedInUrl, naukri: naukriUrl, indeed: indeedUrl },
  });
});

router.post("/ai/tailor-resume", async (req, res): Promise<void> => {
  const { resumeText, jobTitle, jobDescription, prompt, resumeId } = req.body as {
    resumeText?: string;
    jobTitle?: string;
    jobDescription?: string;
    prompt?: string;
    resumeId?: number;
  };

  let baseResume = resumeText ?? "";

  if (resumeId && !baseResume) {
    const [resume] = await db.select().from(resumesTable).where(eq(resumesTable.id, resumeId));
    if (resume) {
      baseResume = `
Name: ${resume.fullName}
Email: ${resume.email ?? ""}
Phone: ${resume.phone ?? ""}
Location: ${resume.location ?? ""}
Summary: ${resume.summary ?? ""}
Skills: ${(resume.skills as string[] ?? []).join(", ")}
Experience: ${JSON.stringify(resume.experience ?? [])}
Education: ${JSON.stringify(resume.education ?? [])}
      `.trim();
    }
  }

  if (!baseResume) {
    res.status(400).json({ error: "Resume text or resumeId is required" });
    return;
  }

  const systemPrompt = jobDescription
    ? `You are an expert resume writer and career coach. Your task is to tailor a resume to perfectly match a specific job description.

Rules:
- Keep all real experience and facts — do NOT fabricate anything
- Rewrite the summary to directly address the job requirements
- Reorder and emphasize skills that match the job description
- Adjust experience bullet points to highlight relevant achievements
- Add relevant keywords from the job description naturally
- Return the complete tailored resume in plain text format, properly structured
- Make it ATS-friendly`
    : `You are an expert resume writer. Improve this resume based on the user's instructions. Keep all facts accurate.`;

  const userMessage = jobDescription
    ? `Job Title: ${jobTitle ?? "Not specified"}

Job Description:
${jobDescription}

Original Resume:
${baseResume}

${prompt ? `Additional instructions: ${prompt}` : ""}

Please tailor this resume to perfectly match the job description above.`
    : `Resume:
${baseResume}

Instructions: ${prompt}

Please update the resume based on the instructions above.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 4096,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage }
    ]
  });

  const tailoredText = completion.choices[0]?.message?.content ?? "";

  const parsedCompletion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 2048,
    messages: [
      {
        role: "system",
        content: `Extract structured resume data from this resume text and return valid JSON only (no markdown):
{
  "summary": "string",
  "skills": ["array", "of", "skills"],
  "experience": [{"title": "string", "company": "string", "duration": "string", "description": "string"}],
  "education": [{"degree": "string", "institution": "string", "year": "string or null"}],
  "changes": ["list of 3-5 key changes made to tailor the resume"]
}`
      },
      { role: "user", content: tailoredText }
    ]
  });

  let structured: Record<string, unknown> = {};
  try {
    structured = JSON.parse(parsedCompletion.choices[0]?.message?.content ?? "{}");
  } catch {
    structured = {};
  }

  res.json({
    tailoredText,
    structured,
    changes: (structured.changes as string[]) ?? [],
  });
});

router.post("/ai/generate-cover-letter", async (req, res): Promise<void> => {
  const { resumeText, jobTitle, company, jobDescription } = req.body as {
    resumeText?: string;
    jobTitle?: string;
    company?: string;
    jobDescription?: string;
  };

  if (!resumeText || !jobDescription) {
    res.status(400).json({ error: "resumeText and jobDescription are required" });
    return;
  }

  const completion = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 2048,
    messages: [
      {
        role: "system",
        content: `You are an expert cover letter writer. Write a compelling, personalized cover letter that:
- Opens with a strong hook (not "I am applying for...")
- Highlights 2-3 most relevant achievements that match the job
- Shows genuine enthusiasm for the company/role
- Closes with a confident call to action
- Is 3-4 paragraphs, professional but warm in tone
- Under 400 words`
      },
      {
        role: "user",
        content: `Write a cover letter for:
Job: ${jobTitle ?? "the position"} at ${company ?? "the company"}

Job Description:
${jobDescription}

My Resume:
${resumeText}

Write a tailored cover letter.`
      }
    ]
  });

  res.json({ coverLetter: completion.choices[0]?.message?.content ?? "" });
});

export default router;
