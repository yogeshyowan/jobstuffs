import { Router, type IRouter } from "express";
import multer from "multer";
import mammoth from "mammoth";
import { openai } from "@workspace/integrations-openai-ai-server";
import { openrouter } from "@workspace/integrations-openrouter-ai";
import { db, resumesTable, activitiesTable, jobsTable, applicationsTable } from "@workspace/db";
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

// ─── POST /api/ai/parse-profile-from-resume ─────────────────
// Extracts autofill profile fields from raw resume text
router.post("/ai/parse-profile-from-resume", async (req, res): Promise<void> => {
  const { resumeText } = req.body as { resumeText?: string };
  if (!resumeText || resumeText.trim().length < 30) {
    res.status(400).json({ error: "Resume text is required" });
    return;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a resume parser. Extract contact and career info from the resume text and return ONLY valid JSON.
Return exactly this structure (use empty string "" for missing fields, never null):
{
  "phone": "",
  "address": "",
  "city": "",
  "state": "",
  "zipCode": "",
  "country": "",
  "linkedinUrl": "",
  "githubUrl": "",
  "portfolioUrl": "",
  "currentTitle": "",
  "currentCompany": "",
  "yearsExperience": "",
  "desiredSalary": "",
  "noticePeriod": "",
  "workAuthorization": ""
}
Rules:
- phone: format as +1 XXX-XXX-XXXX if US, otherwise as-is
- currentTitle: most recent job title
- currentCompany: most recent company
- yearsExperience: estimate total years (e.g. "7") from work history dates
- linkedinUrl: extract from URL or text (e.g. linkedin.com/in/...)
- githubUrl: extract from URL or text
- portfolioUrl: any personal website that is not LinkedIn/GitHub
- workAuthorization: infer if mentioned, otherwise ""
- desiredSalary: only if explicitly stated, otherwise ""
- noticePeriod: only if stated, otherwise ""
`,
        },
        { role: "user", content: `Resume:\n${resumeText.slice(0, 6000)}` },
      ],
    });

    const parsed = JSON.parse(completion.choices[0].message.content!);
    res.json(parsed);
  } catch {
    res.status(500).json({ error: "Failed to parse profile from resume" });
  }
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

/** Remove purely-numeric tokens (ZIP / PIN codes) that break JSearch geocoding */
function cleanLocationForSearch(raw: string): string {
  return raw
    .split(/[\s,]+/)
    .filter(t => !/^\d+$/.test(t))   // drop tokens that are all digits
    .join(", ")
    .trim();
}

async function searchWithJSearch(query: string, location: string, limitNum: number, datePosted: "week" | "month") {
  const rapidApiKey = process.env.RAPIDAPI_KEY;
  if (!rapidApiKey) return null;

  const cleanLoc = cleanLocationForSearch(location);
  const searchQ = cleanLoc ? `${query} in ${cleanLoc}` : query;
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
  let resumeKeywords: string[] = []; // extracted skill tokens for programmatic matching

  // ─── Step 1: AI analyses full resume → search queries + location aliases + skills ───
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

1. "searchQueries": Array of 3 different JSearch query strings (4-6 words each) that surface jobs matching this person's SKILLS, DOMAIN, and EXPERIENCE LEVEL. Do NOT just use job title — base queries on their strongest skills and tech stack. Cover different angles.
2. "locationAliasWords": Array of INDIVIDUAL WORDS (not phrases) for every way this location might appear in a job listing — city name(s), alternate spellings, abbreviations, metro area, district, state, country, country code. Each element must be a SINGLE word.
3. "resumeKeywords": Array of 20-30 specific, lowercase skill/technology/domain keywords extracted from the resume. Include: programming languages, frameworks, tools, methodologies, domain terms, job function keywords. These will be used to programmatically match against job descriptions. Be specific — NOT generic words like "software" or "management".

Full resume:
${resumeText ? resumeText.slice(0, 3500) : "Not provided"}

Preferred role hint (optional): ${query || "None"}
Location input: ${location}

Return ONLY this JSON (no extra text, no markdown):
{"searchQueries":["...","...","..."],"locationAliasWords":["word1","word2"],"resumeKeywords":["python","react","aws","qa","selenium"]}`
      }]
    });

    const raw = aiQueryResp.choices[0]?.message?.content?.trim() ?? "";
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start !== -1 && end !== -1) {
      const parsed = JSON.parse(raw.slice(start, end + 1)) as {
        searchQueries?: string[];
        locationAliasWords?: string[];
        resumeKeywords?: string[];
      };
      if (Array.isArray(parsed.searchQueries) && parsed.searchQueries.length > 0) {
        searchQueries = parsed.searchQueries.filter(q => q.trim());
      }
      if (Array.isArray(parsed.locationAliasWords) && parsed.locationAliasWords.length > 0) {
        const aiWords = parsed.locationAliasWords
          .flatMap(w => w.toLowerCase().split(/[\s,]+/))
          .filter(w => w.length >= 3);
        locationAliasWords = [...new Set([...seedAliasWords, ...aiWords])];
      }
      if (Array.isArray(parsed.resumeKeywords) && parsed.resumeKeywords.length > 0) {
        resumeKeywords = parsed.resumeKeywords.map(k => k.toLowerCase().trim()).filter(k => k.length > 1);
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

  // ─── Step 3a: Programmatic keyword overlap (objective, inflation-proof) ───
  type ScoredJob = JobResult & { kwHits: string[]; kwScore: number };

  const computeKwScore = (job: JobResult): ScoredJob => {
    if (resumeKeywords.length === 0) return { ...job, kwHits: [], kwScore: 0 };
    const haystack = `${job.title} ${job.description}`.toLowerCase();
    const hits = resumeKeywords.filter(kw => haystack.includes(kw));
    const kwScore = Math.round((hits.length / resumeKeywords.length) * 100);
    return { ...job, kwHits: hits, kwScore };
  };

  const kwScored = rawJobs.map(computeKwScore)
    .sort((a, b) => b.kwScore - a.kwScore);

  // ─── Step 3b: AI scores every job — anchored by programmatic evidence ──────
  let jobs: JobResult[] = kwScored;

  if (rawJobs.length > 0 && resumeText.trim().length > 50) {
    try {
      const jobList = kwScored.map(j => ({
        id: j.id,
        title: j.title,
        company: j.company,
        description: j.description.slice(0, 600),
        // Tell the AI exactly which resume keywords already matched this job
        keywordsFound: j.kwHits,
        keywordOverlapPct: j.kwScore,
      }));

      const scoreResp = await openrouter.chat.completions.create({
        model: FREE_MODEL,
        max_tokens: 8192,
        messages: [{
          role: "system",
          content: "You are an extremely strict ATS (Applicant Tracking System) judge. Your job is to REJECT poor matches, not approve them. Return ONLY valid JSON — no markdown, no extra text."
        }, {
          role: "user",
          content: `You will score each job against this candidate's resume. You must be STRICT and ACCURATE.

CANDIDATE'S RESUME KEYWORDS (extracted): ${resumeKeywords.join(", ")}

FULL RESUME:
${resumeText.slice(0, 3000)}

SCORING RULES (follow exactly):
- Start from the programmatic keywordOverlapPct provided for each job as your base signal.
- Score 85-100: Job requires ≥5 of the candidate's exact skills AND the domain/function matches perfectly.
- Score 70-84: Job requires 3-4 of the candidate's skills AND domain is closely related.
- Score 50-69: Job requires 1-2 of the candidate's skills OR domain partially overlaps.
- Score 20-49: Job has little to do with the candidate's background — different domain or skill set.
- Score 0-19: Completely unrelated job — different industry, function, and skills.

CRITICAL RULES:
1. If keywordsFound is empty or keywordOverlapPct < 15, score MUST be below 50.
2. Do NOT score a job high just because the job title sounds senior — check actual skill alignment.
3. If the job requires skills NOT in the resume, penalise heavily.
4. Your scores must spread across the 0-100 range — do NOT cluster everything between 60-80.

JOBS TO SCORE:
${JSON.stringify(jobList, null, 2)}

Return ONLY a JSON array:
[{"id":"...","score":72,"reason":"Matches X, Y from resume; lacks Z"}]`
        }]
      });

      const raw = scoreResp.choices[0]?.message?.content?.trim() ?? "";
      const start = raw.indexOf("[");
      const end = raw.lastIndexOf("]");
      if (start !== -1 && end !== -1) {
        const scores = JSON.parse(raw.slice(start, end + 1)) as { id: string; score: number; reason: string }[];
        const scoreMap = new Map(scores.map(s => [s.id, s]));

        const scored = kwScored.map(j => {
          const aiScore = scoreMap.get(j.id)?.score ?? j.kwScore;
          // Blend: 60% AI score + 40% programmatic kw score — prevents pure AI inflation
          const blended = Math.round(aiScore * 0.6 + j.kwScore * 0.4);
          return {
            ...j,
            matchScore: blended,
            matchReason: scoreMap.get(j.id)?.reason ?? "",
          };
        });

        const sorted = scored.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
        // Show jobs scoring ≥ 55; if fewer than 5, show top 5 regardless
        const goodMatch = sorted.filter(j => (j.matchScore ?? 0) >= 55);
        jobs = (goodMatch.length >= 5 ? goodMatch : sorted.slice(0, 5)).slice(0, limitNum);
      }
    } catch {
      // Fallback: use programmatic scores only
      jobs = kwScored.slice(0, limitNum).map(j => ({
        ...j,
        matchScore: j.kwScore,
        matchReason: j.kwHits.length > 0 ? `Matched: ${j.kwHits.slice(0, 5).join(", ")}` : "No keyword overlap found",
      }));
    }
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

router.post("/ai/candidate-search", async (req, res): Promise<void> => {
  const { jdText = "", location = "" } = req.body as { jdText?: string; location?: string };

  if (!jdText.trim()) {
    res.status(400).json({ error: "Please paste a job description." });
    return;
  }

  try {
    const aiResp = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 2048,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: "You are a senior technical recruiter. Return ONLY valid JSON with no markdown fences or extra text."
      }, {
        role: "user",
        content: `Analyse this job description and extract structured hiring criteria for sourcing candidates.

JOB DESCRIPTION:
${jdText.slice(0, 4000)}

LOCATION CONTEXT: ${location || "Not specified"}

Return ONLY this JSON (no extra text):
{
  "role": "exact job title",
  "domain": "e.g. QA Automation, Full Stack Development, Data Science",
  "experienceYears": "e.g. 3-5 years",
  "requiredSkills": ["skill1", "skill2"],
  "preferredSkills": ["skill1", "skill2"],
  "keyQualifications": ["one-line key requirement 1", "one-line key requirement 2"],
  "linkedinBooleanQuery": "optimised Boolean string using AND/OR/NOT for LinkedIn People Search (max 512 chars)",
  "githubSearchQuery": "skills-based GitHub user search string",
  "naukriSearchQuery": "simple keyword string for Naukri resume search"
}`
      }]
    });

    const raw = aiResp.choices[0]?.message?.content?.trim() ?? "";
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end === -1) {
      res.status(500).json({ error: "AI could not parse the job description. Try again." });
      return;
    }
    const parsed = JSON.parse(raw.slice(start, end + 1)) as {
      role?: string; domain?: string; experienceYears?: string;
      requiredSkills?: string[]; preferredSkills?: string[];
      keyQualifications?: string[];
      linkedinBooleanQuery?: string; githubSearchQuery?: string; naukriSearchQuery?: string;
    };

    const linkedinQ = parsed.linkedinBooleanQuery ?? parsed.role ?? "";
    const githubQ = parsed.githubSearchQuery ?? (parsed.requiredSkills ?? []).slice(0, 3).join(" ");
    const naukriQ = parsed.naukriSearchQuery ?? parsed.role ?? "";
    const loc = location.trim();

    const searchLinks = {
      linkedin: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(linkedinQ)}${loc ? `&geoUrn=${encodeURIComponent(loc)}` : ""}&origin=GLOBAL_SEARCH_HEADER`,
      naukri: `https://www.naukri.com/rms/manpower/searchresume.do?searchText=${encodeURIComponent(naukriQ)}${loc ? `&location=${encodeURIComponent(loc)}` : ""}`,
      github: `https://github.com/search?type=users&q=${encodeURIComponent(githubQ)}`,
      indeed: `https://www.indeed.com/resumes?q=${encodeURIComponent(naukriQ)}&l=${encodeURIComponent(loc)}`,
      hirist: `https://www.hirist.tech/search/?q=${encodeURIComponent(naukriQ)}`,
      instahyre: `https://www.instahyre.com/search/candidates/?q=${encodeURIComponent(naukriQ)}`,
    };

    res.json({ ...parsed, searchLinks, linkedinBooleanQuery: linkedinQ });
  } catch {
    res.status(500).json({ error: "Failed to analyse job description. Please try again." });
  }
});

router.post("/ai/fetch-url-text", async (req, res): Promise<void> => {
  const { url } = req.body as { url?: string };
  if (!url?.trim()) { res.status(400).json({ error: "URL is required" }); return; }

  try {
    let fetchUrl = url.trim();
    const googleDocMatch = url.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (googleDocMatch) {
      fetchUrl = `https://docs.google.com/document/d/${googleDocMatch[1]}/export?format=txt`;
    }
    const response = await fetch(fetchUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; JobPilot/1.0)" },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    res.json({ text: text.replace(/<[^>]+>/g, " ").slice(0, 12000) });
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : "Failed to fetch URL" });
  }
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
    ? `You are an expert resume writer and career coach. Tailor the given resume to better match the job description.

CRITICAL FORMAT PRESERVATION RULES — you MUST follow these exactly:
1. NEVER change section names, order, or structure
2. NEVER add new sections or remove existing sections
3. NEVER change the number of bullet points per job entry — keep exactly the same count
4. NEVER change dates, company names, job titles, or educational institutions
5. NEVER fabricate skills, experience, or achievements
6. ONLY tweak the wording of existing bullets to naturally include relevant JD keywords
7. ONLY add missing skills to the existing Skills section (append to the same list format)
8. ONLY rewrite the Professional Summary/Objective to align with the role
9. Keep the same line structure and formatting patterns as the original
10. Treat the resume like a form template — only fill in better phrases, never reshape it

Return ONLY valid JSON (no markdown, no code fences) in this exact shape:
{
  "tailoredResume": "full tailored resume as plain text — same structure as input, only phrases and skills list updated",
  "proposedChanges": [
    {
      "id": 1,
      "section": "section name (e.g. Professional Summary, Skills, Work Experience)",
      "before": "exact original text snippet that was changed (keep short — 1–3 sentences or a bullet)",
      "after": "the new replacement text",
      "reason": "brief explanation of why this change helps"
    }
  ],
  "changes": ["concise list of 4-6 overall changes made as strings"]
}`
    : `You are an expert resume writer. Improve this resume based on the instructions while preserving its format.

CRITICAL FORMAT PRESERVATION RULES:
1. NEVER change section names, order, or number of bullet points
2. NEVER add or remove sections
3. NEVER change dates, company names, or job titles
4. NEVER fabricate anything
5. ONLY improve wording and add relevant keywords within the existing structure

Return ONLY valid JSON (no markdown) in this shape:
{
  "tailoredResume": "improved resume as plain text — same structure, only wording improved",
  "proposedChanges": [
    { "id": 1, "section": "section name", "before": "original snippet", "after": "new text", "reason": "why" }
  ],
  "changes": ["list of 3-5 changes made"]
}`;

  const userMessage = jobDescription
    ? `Job Title: ${jobTitle ?? "Not specified"}

Job Description:
${jobDescription}

Original Resume:
${baseResume}

${prompt ? `Additional instructions: ${prompt}` : ""}

Tailor this resume and return structured JSON with proposedChanges.`
    : `Resume:
${baseResume}

Instructions: ${prompt}

Improve this resume and return structured JSON with proposedChanges.`;

  let tailoredText = "";
  let proposedChanges: Array<{ id: number; section: string; before: string; after: string; reason: string }> = [];
  let changesList: string[] = [];

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 4096,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    });

    const raw = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as {
      tailoredResume?: string;
      proposedChanges?: typeof proposedChanges;
      changes?: string[];
    };
    tailoredText = raw.tailoredResume ?? "";
    proposedChanges = Array.isArray(raw.proposedChanges) ? raw.proposedChanges : [];
    changesList = Array.isArray(raw.changes) ? raw.changes : [];
  } catch {
    res.status(500).json({ error: "Failed to tailor resume. Please try again." });
    return;
  }

  res.json({
    tailoredText,
    originalText: baseResume,
    proposedChanges,
    changes: changesList,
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

// ── Interview FAQ generator ─────────────────────────────────────────────────
router.post("/ai/analyze-skill-gaps-raw", async (req, res): Promise<void> => {
  const { resumeText, jdText } = req.body as { resumeText?: string; jdText?: string };

  if (!resumeText || !jdText) {
    res.status(400).json({ error: "Both resumeText and jdText are required" });
    return;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 2048,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an expert career coach. Analyse a candidate's resume against a job description and return a skill gap analysis.

Return ONLY valid JSON in this exact shape:
{
  "jobTitle": "extracted job title from the JD",
  "company": "extracted company name from JD, or empty string if not found",
  "matchScore": <number 0-100 representing how well the resume matches the JD>,
  "currentSkills": ["skills the candidate has that are relevant to the JD"],
  "missingSkills": ["skills required by the JD but not found in the resume"],
  "requiredSkills": ["all skills explicitly required by the JD"],
  "recommendations": ["5-7 specific, actionable steps to close the skill gaps. For each major gap be explicit: name exact courses (e.g. 'Complete the AWS Solutions Architect Associate course on Coursera'), certifications (e.g. 'Earn CKA - Certified Kubernetes Administrator by CNCF'), official documentation to study (e.g. 'Study the Docker official docs at docs.docker.com'), industry standards or specifications (e.g. 'Read the OpenAPI 3.0 specification at spec.openapis.org'), and free e-learning platforms (e.g. 'Complete the Python track on freeCodeCamp.org or the Codecademy Python course'). Always mention the exact resource name and platform."]
}

Rules:
- matchScore should reflect true overlap; be honest and not overly generous
- currentSkills: only include skills that appear in both the resume and JD
- missingSkills: key gaps that would affect the candidate's application
- recommendations: each item must name a specific course, certification, documentation page, standard, or e-learning resource — not vague advice like "Learn Docker"`
        },
        {
          role: "user",
          content: `RESUME:\n${resumeText.slice(0, 4000)}\n\nJOB DESCRIPTION:\n${jdText.slice(0, 4000)}`
        }
      ]
    });

    const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(parsed);
  } catch (e) {
    res.status(500).json({ error: "Failed to analyse skill gaps" });
  }
});

router.post("/ai/interview-faq", async (req, res): Promise<void> => {
  const {
    missingSkills = [],
    currentSkills = [],
    requiredSkills = [],
    recommendations = [],
    jobTitle = "the role",
    company = "",
    resumeText = "",
    jdText = "",
  } = req.body as {
    missingSkills?: string[];
    currentSkills?: string[];
    requiredSkills?: string[];
    recommendations?: string[];
    jobTitle?: string;
    company?: string;
    resumeText?: string;
    jdText?: string;
  };

  const jobLabel = company ? `${jobTitle} at ${company}` : jobTitle;

  const completion = await openai.chat.completions.create({
    model: "gpt-4.1",
    max_completion_tokens: 3500,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are an expert interview coach. Generate two distinct sets of interview Q&As for a candidate applying for a role.

Return ONLY valid JSON in this exact shape:
{
  "generalFaqs": [
    {
      "category": "Strength" | "Behavioral" | "Situational" | "Role-Specific",
      "question": "...",
      "suggestedAnswer": "...",
      "tip": "..."
    }
  ],
  "skillGapFaqs": [
    {
      "category": "Skill Gap",
      "skill": "the specific missing skill this question targets",
      "question": "...",
      "suggestedAnswer": "...",
      "tip": "..."
    }
  ]
}

SET 1 — generalFaqs (8-10 questions): General interview prep based on the JD and the candidate's resume/skills.
- Role-specific technical questions drawn directly from the JD requirements
- Questions that let the candidate showcase their CURRENT strongest skills and experience
- 2-3 STAR-format behavioral questions based on their background
- 1-2 situational/scenario questions for this specific role
- Do NOT focus on gaps here — this set is about what they bring to the table
- suggestedAnswer: 3-5 sentences, confident, specific, grounded in their background

SET 2 — skillGapFaqs (one question per missing skill, max 8):
- Each question targets ONE specific missing/gap skill only
- Ask how they'd handle a task or situation requiring that exact skill
- suggestedAnswer: honest, acknowledge the gap, pivot to learning plan + transferable skills
- Include the exact skill name in the "skill" field
- tip: one actionable coaching tip (max 20 words)

Rules for both sets:
- Avoid generic openers like "Tell me about yourself"
- Questions must be role-specific and realistic — something an actual interviewer would ask
- suggestedAnswer must be practical, not waffle`
      },
      {
        role: "user",
        content: `Role: ${jobLabel}

Missing skills (GAPS — each needs its own Skill Gap FAQ question): ${missingSkills.join(", ") || "none identified"}
Candidate's current skills (use for General FAQ strengths): ${currentSkills.slice(0, 20).join(", ") || "various"}
Required skills for role: ${requiredSkills.slice(0, 15).join(", ") || "various"}
Recommendations: ${recommendations.slice(0, 5).join("; ") || "none"}
${resumeText ? `\nResume snippet:\n${resumeText.slice(0, 1500)}` : ""}
${jdText ? `\nJob Description snippet:\n${jdText.slice(0, 1500)}` : ""}

Generate both FAQ sets now.`
      }
    ]
  });

  let generalFaqs: unknown[] = [];
  let skillGapFaqs: unknown[] = [];
  try {
    const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    generalFaqs  = Array.isArray(parsed.generalFaqs)  ? parsed.generalFaqs  : [];
    skillGapFaqs = Array.isArray(parsed.skillGapFaqs) ? parsed.skillGapFaqs : [];
  } catch {
    generalFaqs = []; skillGapFaqs = [];
  }

  res.json({ generalFaqs, skillGapFaqs, faqs: generalFaqs });
});

router.post("/ai/generate-resume", async (req, res): Promise<void> => {
  const { personalInfo, experiences, education, skills, certifications, projects, options } = req.body as {
    personalInfo: { name: string; title?: string };
    experiences: Array<{ title: string; company: string; startDate: string; endDate: string; current: boolean; location: string; description: string }>;
    education: Array<{ institution: string; degree: string; field: string; startDate: string; endDate: string; gpa: string }>;
    skills: string[];
    certifications: Array<{ name: string; issuer: string; date: string }>;
    projects: Array<{ name: string; description: string; tech: string; url: string }>;
    options: { descriptionType: string; emphasisKeywords: string[] };
  };

  if (!personalInfo?.name) {
    res.status(400).json({ error: "Name is required" });
    return;
  }

  const descGuide: Record<string, string> = {
    concise:     "2–3 concise, punchy bullet points (1 line each)",
    detailed:    "4–5 comprehensive bullet points (2 lines each)",
    achievement: "3–4 achievement-focused bullet points with quantified metrics (%, $, time saved) wherever plausible",
  };
  const style = descGuide[options?.descriptionType ?? "concise"] ?? descGuide.concise;
  const keywords = options?.emphasisKeywords?.length ? `Naturally weave these keywords in where relevant: ${options.emphasisKeywords.join(", ")}.` : "";

  const expBlock = experiences?.length
    ? experiences.map((e, i) => `[${i}] ${e.title} at ${e.company} (${e.startDate} – ${e.current ? "Present" : e.endDate})\nLocation: ${e.location || "N/A"}\nNotes: ${e.description || "No notes provided"}`).join("\n\n")
    : "None";

  const prompt = `You are an elite resume writer. Create polished resume content for this candidate.

CANDIDATE: ${personalInfo.name}
TITLE: ${personalInfo.title || "Professional"}

WORK EXPERIENCE:
${expBlock}

EDUCATION: ${education?.map(e => `${e.degree} in ${e.field} at ${e.institution}`).join("; ") || "None"}
SKILLS: ${skills?.join(", ") || "Not provided"}
CERTIFICATIONS: ${certifications?.map(c => c.name).join(", ") || "None"}
PROJECTS: ${projects?.map(p => `${p.name}: ${p.description}`).join("; ") || "None"}

INSTRUCTIONS:
1. Write a compelling 3–4 sentence professional summary. Start with the candidate's role, highlight 2–3 core strengths, end with their value proposition.
2. For each work experience entry (referenced by its [index]), generate ${style}. Use strong action verbs (Led, Built, Delivered, Increased, Reduced, Launched, etc.). Be specific and concrete.
3. ${keywords}

Return ONLY valid JSON (no markdown fences):
{
  "summary": "professional summary paragraph",
  "enhancedExperiences": [
    { "id": "experience_index_0", "bullets": ["bullet 1", "bullet 2"] },
    { "id": "experience_index_1", "bullets": ["bullet 1", "bullet 2"] }
  ]
}`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 3000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You are an expert resume writer. Return only valid JSON as instructed." },
        { role: "user", content: prompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw) as { summary?: string; enhancedExperiences?: Array<{ id: string; bullets: string[] }> };

    res.json({
      summary: parsed.summary ?? "",
      enhancedExperiences: Array.isArray(parsed.enhancedExperiences) ? parsed.enhancedExperiences : [],
    });
  } catch (err) {
    console.error("generate-resume error:", err);
    res.status(500).json({ error: "Failed to generate resume content. Please try again." });
  }
});

// ── Auto Apply Prep ─────────────────────────────────────────────────────────
router.post("/ai/auto-apply-prep", async (req, res): Promise<void> => {
  const { resumeText, jobTitle, company, jobDescription, jobLocation, autofillProfile = {} } = req.body as {
    resumeText?: string;
    jobTitle?: string;
    company?: string;
    jobDescription?: string;
    jobLocation?: string;
    autofillProfile?: Record<string, string>;
  };

  if (!resumeText || !jobDescription) {
    res.status(400).json({ error: "resumeText and jobDescription are required" });
    return;
  }

  const profileContext = Object.keys(autofillProfile).length > 0
    ? `\nCandidate profile details (use these exact values in commonQA answers):\n${
        Object.entries(autofillProfile)
          .map(([k, v]) => `- ${k}: ${v}`)
          .join("\n")
      }`
    : "";

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 3000,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an expert career coach and job application writer. Generate a complete application packet for the given job.

Return ONLY valid JSON in this exact shape:
{
  "coverLetter": "a compelling 3–4 paragraph cover letter (under 400 words). Open with a strong hook, highlight 2-3 relevant achievements, show enthusiasm, end with a call to action. Do NOT start with 'I am writing to apply'",
  "whyFit": "A 2–3 sentence answer to 'Why are you a good fit for this role?' that references specific skills from the resume and JD",
  "whyInterested": "A 2-sentence answer to 'Why are you interested in this company/role?'",
  "topHighlights": ["3 bullet points from the resume that are most relevant to this specific job — keep concise, lead with impact numbers"],
  "commonQA": [
    { "question": "Tell me about yourself", "answer": "..." },
    { "question": "What is your greatest strength relevant to this role?", "answer": "..." },
    { "question": "Describe a challenge you overcame", "answer": "A brief STAR-format answer based on the resume" },
    { "question": "What is your desired salary?", "answer": "Use the candidate's desiredSalary if provided, otherwise give a market-appropriate range" },
    { "question": "What is your notice period / when can you start?", "answer": "Use the candidate's noticePeriod if provided" },
    { "question": "Are you authorised to work in this location?", "answer": "Use workAuthorization and requireSponsorship if provided" },
    { "question": "Are you open to relocation?", "answer": "Use willingToRelocate if provided" },
    { "question": "What is your LinkedIn / GitHub / portfolio?", "answer": "Use linkedinUrl, githubUrl, portfolioUrl if provided, otherwise say 'available on request'" }
  ]
}

Rules:
- For commonQA: use the exact values from the candidate profile details when they exist — do not invent or guess values
- If a profile field is missing, give a reasonable placeholder answer
- Keep answers concise and professional`
        },
        {
          role: "user",
          content: `Generate an application packet for:

Job Title: ${jobTitle ?? "Not specified"}
Company: ${company ?? "Not specified"}
Location: ${jobLocation ?? "Not specified"}
${profileContext}

Job Description:
${jobDescription.slice(0, 3000)}

My Resume:
${resumeText.slice(0, 3000)}`
        }
      ]
    });

    const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as {
      coverLetter?: string;
      whyFit?: string;
      whyInterested?: string;
      topHighlights?: string[];
      commonQA?: Array<{ question: string; answer: string }>;
    };

    res.json({
      coverLetter: parsed.coverLetter ?? "",
      whyFit: parsed.whyFit ?? "",
      whyInterested: parsed.whyInterested ?? "",
      topHighlights: Array.isArray(parsed.topHighlights) ? parsed.topHighlights : [],
      commonQA: Array.isArray(parsed.commonQA) ? parsed.commonQA : [],
    });
  } catch (err) {
    console.error("auto-apply-prep error:", err);
    res.status(500).json({ error: "Failed to generate application packet. Please try again." });
  }
});

// ── Auto Save Application ────────────────────────────────────────────────────
router.post("/ai/auto-save-application", async (req, res): Promise<void> => {
  const { title, company, location, description, url, matchScore, source, coverLetter, resumeId, notes } = req.body as {
    title?: string;
    company?: string;
    location?: string;
    description?: string;
    url?: string;
    matchScore?: number;
    source?: string;
    coverLetter?: string;
    resumeId?: number;
    notes?: string;
  };

  if (!title || !company) {
    res.status(400).json({ error: "title and company are required" });
    return;
  }

  try {
    const [job] = await db.insert(jobsTable).values({
      title: title.trim(),
      company: company.trim(),
      location: location?.trim() ?? "Not specified",
      description: description?.trim() ?? "",
      source: source?.trim() ?? "auto-apply",
      sourceUrl: url?.trim() ?? "",
      matchScore: matchScore ? Math.round(matchScore) : null,
      status: "applied",
    }).returning();

    const [application] = await db.insert(applicationsTable).values({
      jobId: job.id,
      resumeId: resumeId ?? null,
      status: "submitted",
      appliedAt: new Date(),
      coverLetter: coverLetter?.trim() ?? "",
      jobTitle: job.title,
      company: job.company,
      notes: notes?.trim() ?? "",
    }).returning();

    await db.insert(activitiesTable).values({
      type: "application_submitted",
      title: "Auto-Applied",
      description: `Auto-applied to "${job.title}" at ${job.company}`,
      entityId: application.id,
    });

    res.status(201).json({ job, application });
  } catch (err) {
    console.error("auto-save-application error:", err);
    res.status(500).json({ error: "Failed to save application. Please try again." });
  }
});

// ── Skill learning resources ────────────────────────────────────────────────
router.post("/ai/skill-resources", async (req, res): Promise<void> => {
  const { skills } = req.body as { skills?: string[] };
  if (!skills || skills.length === 0) {
    res.status(400).json({ error: "skills array is required" });
    return;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 4000,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a career learning advisor. For each skill provided, return 6 curated learning resources covering all resource types.

Return ONLY valid JSON in this shape:
{
  "resources": [
    {
      "skill": "skill name",
      "items": [
        {
          "title": "resource title",
          "url": "real URL to the resource",
          "platform": "YouTube | Coursera | Udemy | freeCodeCamp | Official Docs | GitHub | LinkedIn Learning | W3Schools | MDN | Pluralsight | Codecademy | edX | CNCF | AWS | Google Cloud | Microsoft Learn | IEEE | ISO | OWASP | W3C",
          "type": "video | course | certification | e-learning | documentation | tutorial | practice | standard",
          "free": true or false,
          "difficulty": "Beginner | Intermediate | Advanced",
          "duration": "e.g. 2 hours, 4 weeks, Self-paced, Exam-based"
        }
      ]
    }
  ]
}

For EACH skill, include AT LEAST one of each type where applicable:
1. Official documentation (type: "documentation") — always include if it exists
2. Free YouTube/freeCodeCamp/Codecademy resource (type: "video" or "e-learning")
3. Paid or free structured course on Coursera, Udemy, edX, or LinkedIn Learning (type: "course")
4. A recognised certification (type: "certification") — e.g. AWS Certified, CKA, Google Professional, PMP, CISSP, Scrum certifications
5. An industry standard or specification document (type: "standard") — e.g. OpenAPI spec, ISO/IEC standards, OWASP guidelines, W3C specs, IEEE standards
6. A hands-on practice resource on GitHub, Exercism, LeetCode, HackerRank, or Katacoda (type: "practice")

Use REAL URLs that exist. Examples of REAL URLs:
- Python: https://docs.python.org/3/, https://www.youtube.com/watch?v=rfscVS0vtbw, https://www.coursera.org/specializations/python, https://www.freecodecamp.org/learn/scientific-computing-with-python/
- AWS: https://aws.amazon.com/training/, https://www.coursera.org/learn/aws-fundamentals, https://aws.amazon.com/certification/certified-solutions-architect-associate/
- Docker: https://docs.docker.com/get-started/, https://www.youtube.com/watch?v=3c-iBn73dDE, https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/
- React: https://react.dev/, https://www.youtube.com/watch?v=bMknfKXIFA8, https://www.udemy.com/course/react-the-complete-guide-incl-redux/
- SQL: https://www.w3schools.com/sql/, https://www.coursera.org/learn/sql-for-data-science, https://leetcode.com/studyplan/top-sql-50/`
        },
        {
          role: "user",
          content: `Provide learning resources for these skills: ${skills.join(", ")}`
        }
      ]
    });

    const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as {
      resources?: Array<{
        skill: string;
        items: Array<{ title: string; url: string; platform: string; type: string; free: boolean; difficulty: string; duration: string }>;
      }>;
    };

    res.json({ resources: parsed.resources ?? [] });
  } catch (err) {
    console.error("skill-resources error:", err);
    res.status(500).json({ error: "Failed to get learning resources. Please try again." });
  }
});

// ─── ATS Resume Checker ───────────────────────────────────────────────────────
router.post("/ai/ats-check", async (req, res): Promise<void> => {
  const { resumeText, jobDescription, targetRole } = req.body;
  if (!resumeText || resumeText.trim().length < 50) {
    res.status(400).json({ error: "Please provide a resume with at least 50 characters." });
    return;
  }

  try {
    const hasJD = !!(jobDescription && jobDescription.trim().length > 30);

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an expert ATS (Applicant Tracking System) analyst and resume coach. Analyze the provided resume and return a comprehensive ATS compatibility report.

Return ONLY valid JSON with this exact structure:
{
  "overallScore": number (0-100),
  "categoryScores": {
    "content": number (0-25),
    "format": number (0-25),
    "keywords": number (0-25),
    "bestPractices": number (0-25)
  },
  "checklist": [
    {
      "id": "unique_id",
      "label": "Human-readable check name",
      "pass": boolean,
      "category": "content" | "format" | "keywords" | "bestPractices",
      "fix": "string - only if pass is false, specific actionable fix instruction",
      "impact": "high" | "medium" | "low"
    }
  ],
  "keywordsFound": ["keyword1", "keyword2"],
  "keywordsMissing": ["keyword1", "keyword2"],
  "strengths": ["strength1", "strength2", "strength3"],
  "improvements": [
    { "title": "Short action title", "description": "Detailed explanation of what to fix and how", "impact": "high" | "medium" | "low" }
  ],
  "summary": "2-3 sentence overall assessment of the resume's ATS readiness"
}

SCORING RUBRIC:

**Content (0-25):**
- Has email contact: 2pts
- Has phone number: 2pts
- Has location: 1pt
- Professional summary present: 3pts
- Work experience section present: 4pts
- Education section present: 2pts
- Skills section present: 2pts
- Uses action verbs (led, developed, built, increased, managed): 3pts
- Has quantified achievements (%, numbers, $, metrics): 4pts
- No personal pronouns (I, me, my, we): 2pts

**Format (0-25):**
- Standard section headers used (not creative/unusual names): 3pts
- Consistent date format throughout: 2pts
- Reverse chronological order: 3pts
- Bullet points used for experience/achievements: 3pts
- Appropriate resume length (not too sparse, not 5+ pages): 4pts
- No obvious tables or multi-column layout indicators: 3pts
- Clear visual hierarchy (contact → summary → experience → education → skills): 4pts
- No excessive symbols or decorative elements: 3pts

**Keywords (0-25):**
${hasJD
  ? `- You have a job description. Calculate keyword match: count how many important keywords/skills from the JD appear in the resume. Score = (matched/total) * 25. Be generous — partial matches count (e.g. "React.js" matches "React").\n- keywordsFound = skills/keywords from JD found in resume\n- keywordsMissing = important skills/keywords from JD NOT in resume`
  : `- No job description provided. Score based on resume having a solid skills section, industry keywords, and technical/domain-specific terms. Max 18/25 without a JD.\n- keywordsFound = skills/keywords you found in the resume\n- keywordsMissing = common keywords that seem missing given the apparent industry/role`}

**Best Practices (0-25):**
- Professional email address: 2pts
- LinkedIn URL included: 2pts
- GitHub/Portfolio URL (if tech/creative): 2pts  
- Each job has start/end dates: 3pts
- Certifications or awards mentioned (if applicable): 2pts
- No first-person pronouns used: 2pts
- Achievements focused over generic duties: 4pts
- No obvious spelling/grammar issues: 4pts
- Resume targeted to a specific role/industry: 4pts

overallScore = sum of all four category scores.
Include 20-25 checklist items covering all categories.
keywordsFound and keywordsMissing should be arrays of 5-15 items each.
improvements: provide 5-8 specific, actionable improvement items ordered by impact.
strengths: provide 3-6 specific things the resume does well.`,
        },
        {
          role: "user",
          content: `Analyze this resume for ATS compatibility:

RESUME:
${resumeText}

${hasJD ? `JOB DESCRIPTION:\n${jobDescription}` : ""}
${targetRole ? `TARGET ROLE: ${targetRole}` : ""}

Provide the complete ATS analysis JSON.`,
        },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw);

    res.json({
      overallScore: parsed.overallScore ?? 0,
      categoryScores: parsed.categoryScores ?? { content: 0, format: 0, keywords: 0, bestPractices: 0 },
      checklist: parsed.checklist ?? [],
      keywordsFound: parsed.keywordsFound ?? [],
      keywordsMissing: parsed.keywordsMissing ?? [],
      strengths: parsed.strengths ?? [],
      improvements: parsed.improvements ?? [],
      summary: parsed.summary ?? "",
    });
  } catch (err) {
    console.error("ats-check error:", err);
    res.status(500).json({ error: "Failed to analyze resume. Please try again." });
  }
});

router.post("/ai/fetch-profile-text", async (req, res): Promise<void> => {
  const { url } = req.body as { url?: string };
  if (!url || !url.startsWith("http")) {
    res.status(400).json({ success: false, error: "A valid URL is required" });
    return;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
      },
    });
    clearTimeout(timer);
    if (!response.ok) {
      res.json({ success: false, error: `Page returned ${response.status} — it may require login` });
      return;
    }
    const html = await response.text();
    const text = html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (text.length < 200) {
      res.json({ success: false, error: "Not enough text found — page may require login or be blocked" });
      return;
    }
    res.json({ success: true, text: text.slice(0, 8000) });
  } catch (e: any) {
    res.json({ success: false, error: e.name === "AbortError" ? "Request timed out" : "Could not fetch the page" });
  }
});

export default router;
