import { Router, type IRouter } from "express";
import multer from "multer";
import mammoth from "mammoth";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db, resumesTable, activitiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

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

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category: string;
  tags: string[];
  job_type: string;
  publication_date: string;
  candidate_required_location: string;
  salary: string;
  description: string;
}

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
      location: job.job_is_remote ? "Remote" : (loc || "Not specified"),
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

async function searchWithRemotive(query: string, limitNum: number) {
  const apiUrl = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=100`;
  const response = await fetch(apiUrl, { headers: { "Accept": "application/json" } });
  const data = await response.json() as { jobs?: RemotiveJob[] };
  const jobs = data.jobs ?? [];

  const twoWeeksAgo = new Date(); twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
  const thirtyDaysAgo = new Date(); thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const mapJob = (job: RemotiveJob) => ({
    id: String(job.id),
    title: job.title,
    company: job.company_name,
    url: job.url,
    location: job.candidate_required_location || "Remote",
    jobType: job.job_type,
    tags: job.tags ?? [],
    salary: job.salary || null,
    postedAt: job.publication_date,
    description: job.description?.replace(/<[^>]*>/g, "").slice(0, 500) || "",
    source: "Remotive",
    logo: null,
  });

  const twoWeekJobs = jobs.filter(j => new Date(j.publication_date) >= twoWeeksAgo).slice(0, limitNum).map(mapJob);
  const usedFallback = twoWeekJobs.length === 0 && jobs.length > 0;
  const filtered = usedFallback
    ? jobs.filter(j => new Date(j.publication_date) >= thirtyDaysAgo).slice(0, limitNum).map(mapJob)
    : twoWeekJobs;

  return { jobs: filtered, usedFallback };
}

router.get("/ai/search-jobs", async (req, res): Promise<void> => {
  const { query = "", location = "", limit = "20" } = req.query as Record<string, string>;
  const limitNum = Math.min(parseInt(limit) || 20, 50);
  const hasRapidApiKey = !!process.env.RAPIDAPI_KEY;
  const hasLocation = location.trim().length > 0;

  const linkedInUrl = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(query)}&location=${encodeURIComponent(location)}&f_TPR=r1209600&sortBy=DD`;
  const naukriSlug = query.toLowerCase().replace(/\s+/g, "-");
  const naukriLocSlug = location.toLowerCase().replace(/\s+/g, "-");
  const naukriUrl = location
    ? `https://www.naukri.com/${naukriSlug}-jobs-in-${naukriLocSlug}?jobAge=14`
    : `https://www.naukri.com/${naukriSlug}-jobs?jobAge=14`;
  const indeedUrl = `https://www.indeed.com/jobs?q=${encodeURIComponent(query)}&l=${encodeURIComponent(location)}&fromage=14&sort=date`;

  let jobs: object[] = [];
  let usedFallback = false;
  let isRemoteOnly = false;

  if (hasRapidApiKey) {
    try {
      let result = await searchWithJSearch(query, location, limitNum, "week");
      if (!result || result.length === 0) {
        result = await searchWithJSearch(query, location, limitNum, "month");
        if (result && result.length > 0) usedFallback = true;
      }
      jobs = result ?? [];
    } catch { /* fall through to Remotive */ }
  }

  if (!hasRapidApiKey || jobs.length === 0) {
    try {
      const remotiveResult = await searchWithRemotive(query, limitNum);
      jobs = remotiveResult.jobs;
      usedFallback = remotiveResult.usedFallback;
      isRemoteOnly = true;
    } catch {
      res.status(502).json({ error: "Failed to fetch jobs. Please try again." });
      return;
    }
  }

  res.json({
    jobs,
    total: jobs.length,
    usedFallback,
    isRemoteOnly,
    hasLocation,
    hasRapidApiKey,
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
