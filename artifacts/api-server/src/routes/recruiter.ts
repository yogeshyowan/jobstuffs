import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

// ─── 1. VideoInterviewAI (HireVue) ────────────────────────
router.post("/ai/recruiter/video-interview", async (req, res): Promise<void> => {
  const { transcript, jobDescription, candidateName, jobTitle } = req.body as {
    transcript?: string; jobDescription?: string; candidateName?: string; jobTitle?: string;
  };
  if (!transcript || transcript.trim().length < 30) {
    res.status(400).json({ error: "Interview transcript is required" }); return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 2000,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You are an AI-powered interview analyst (like HireVue). Analyze interview transcripts and score candidates.
Return ONLY valid JSON:
{
  "scores": { "communication": 0-100, "confidence": 0-100, "relevance": 0-100, "leadership": 0-100, "overall": 0-100 },
  "recommendation": "Strong Hire" | "Hire" | "Consider" | "Pass",
  "recommendationReason": "1-2 sentence reason",
  "strengths": ["3-4 specific strengths observed in the transcript"],
  "concerns": ["2-3 areas of concern or gaps"],
  "highlights": ["3-4 best quotes or moments from the transcript"],
  "nextSteps": ["2-3 recommended follow-up actions"]
}`
      }, {
        role: "user",
        content: `Candidate: ${candidateName ?? "Unnamed"}
Job Title: ${jobTitle ?? "Not specified"}
Job Description: ${jobDescription ?? "Not provided"}

Interview Transcript:
${transcript.slice(0, 4000)}`
      }]
    });
    const result = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(result);
  } catch {
    res.status(500).json({ error: "Analysis failed. Please try again." });
  }
});

// ─── 2. CandidateAssessAI (Pymetrics) ─────────────────────
router.post("/ai/recruiter/candidate-assess", async (req, res): Promise<void> => {
  const { jobRole, responses, candidateName } = req.body as {
    jobRole?: string; responses?: string; candidateName?: string;
  };
  if (!responses || responses.trim().length < 20) {
    res.status(400).json({ error: "Candidate responses are required" }); return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 2000,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You are a neuroscience-based candidate assessment AI (like Pymetrics). Evaluate soft skills and cognitive traits from scenario responses. Flag potential bias risks.
Return ONLY valid JSON:
{
  "traits": {
    "leadership": 0-100,
    "collaboration": 0-100,
    "problemSolving": 0-100,
    "emotionalIntelligence": 0-100,
    "adaptability": 0-100,
    "decisionMaking": 0-100
  },
  "overallFit": 0-100,
  "biasRiskScore": 0-100,
  "biasFlags": ["any specific bias indicators detected, or empty array"],
  "topStrengths": ["3 standout strengths"],
  "developmentAreas": ["2-3 growth areas"],
  "recommendation": "Strong Fit" | "Good Fit" | "Moderate Fit" | "Poor Fit",
  "culturalFitNotes": "1-2 sentences on team culture fit",
  "summary": "2-3 sentence overall assessment"
}`
      }, {
        role: "user",
        content: `Candidate: ${candidateName ?? "Unnamed"}
Role: ${jobRole ?? "Not specified"}

Candidate Scenario Responses:
${responses.slice(0, 4000)}`
      }]
    });
    const result = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(result);
  } catch {
    res.status(500).json({ error: "Assessment failed. Please try again." });
  }
});

// ─── 3. CandidateSourceAI (Fetcher) ───────────────────────
router.post("/ai/recruiter/source-outreach", async (req, res): Promise<void> => {
  const { jobTitle, skills, company, valueProp, senderName } = req.body as {
    jobTitle?: string; skills?: string; company?: string; valueProp?: string; senderName?: string;
  };
  if (!jobTitle) {
    res.status(400).json({ error: "Job title is required" }); return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 2000,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You are a talent sourcing AI (like Fetcher). Generate personalized, high-converting outreach messages for passive candidate engagement.
Return ONLY valid JSON:
{
  "linkedinInMail": { "subject": "...", "body": "150-200 word personalized message" },
  "coldEmail": { "subject": "...", "body": "200-250 word email with clear value proposition" },
  "followUpEmail": { "subject": "...", "body": "100-150 word follow-up for non-responders" },
  "booleanQuery": "LinkedIn Boolean search string for sourcing this role",
  "sourcingTips": ["3-4 tips for finding candidates for this role"],
  "targetPlatforms": ["list of best platforms to source this role"]
}`
      }, {
        role: "user",
        content: `Job Title: ${jobTitle}
Required Skills: ${skills ?? "Not specified"}
Company: ${company ?? "Our company"}
Value Proposition: ${valueProp ?? "Competitive compensation and growth opportunities"}
Sender: ${senderName ?? "Recruiter"}`
      }]
    });
    const result = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(result);
  } catch {
    res.status(500).json({ error: "Outreach generation failed. Please try again." });
  }
});

// ─── 4. BooleanSearchAI (HireEZ) ──────────────────────────
router.post("/ai/recruiter/boolean-search", async (req, res): Promise<void> => {
  const { jobTitle, mustHaveSkills, niceToHaveSkills, location, excludeKeywords } = req.body as {
    jobTitle?: string; mustHaveSkills?: string; niceToHaveSkills?: string;
    location?: string; excludeKeywords?: string;
  };
  if (!jobTitle || !mustHaveSkills) {
    res.status(400).json({ error: "Job title and required skills are needed" }); return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 2000,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You are a Boolean search expert AI (like HireEZ). Generate precise Boolean search strings for talent sourcing.
Return ONLY valid JSON:
{
  "linkedin": { "query": "full LinkedIn Boolean search string", "explanation": "what each part does" },
  "google": { "query": "Google X-Ray search string (site:linkedin.com/in ...)", "explanation": "breakdown" },
  "github": { "query": "GitHub people search string", "explanation": "breakdown" },
  "stackoverflow": { "query": "Stack Overflow careers search", "explanation": "breakdown" },
  "semanticVariants": ["4-5 alternative role titles to also search"],
  "keywordAliases": [{ "skill": "original skill", "aliases": ["3-4 equivalent terms"] }],
  "tips": ["3 pro tips for using these queries effectively"]
}`
      }, {
        role: "user",
        content: `Job Title: ${jobTitle}
Must-Have Skills: ${mustHaveSkills}
Nice-to-Have Skills: ${niceToHaveSkills ?? "None"}
Location: ${location ?? "Any"}
Exclude: ${excludeKeywords ?? "None"}`
      }]
    });
    const result = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(result);
  } catch {
    res.status(500).json({ error: "Boolean search generation failed. Please try again." });
  }
});

// ─── 5. RecruitChatAI (XOR) ───────────────────────────────
router.post("/ai/recruiter/recruit-chat", async (req, res): Promise<void> => {
  const { jobTitle, company, requirements, culture } = req.body as {
    jobTitle?: string; company?: string; requirements?: string; culture?: string;
  };
  if (!jobTitle) {
    res.status(400).json({ error: "Job title is required" }); return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 3000,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You are a recruitment chatbot builder (like XOR). Generate complete chatbot scripts for high-volume recruiting.
Return ONLY valid JSON:
{
  "welcomeMessage": "friendly opening message to candidates applying for the role",
  "screeningQuestions": [
    { "question": "...", "purpose": "what this reveals", "goodAnswer": "what a good answer looks like", "dealbreaker": true/false }
  ],
  "schedulingMessage": "message to send when inviting candidate to interview, include placeholder for [DATE] and [LINK]",
  "rejectionMessage": "kind rejection message",
  "advanceMessage": "message advancing candidate to next stage",
  "faqBank": [{ "question": "common candidate question", "answer": "chatbot response" }],
  "automationTips": ["3-4 tips for automating this recruitment flow"]
}
Include 6-7 screening questions and 6-8 FAQ items.`
      }, {
        role: "user",
        content: `Job Title: ${jobTitle}
Company: ${company ?? "Our company"}
Requirements: ${requirements ?? "Standard qualifications"}
Culture: ${culture ?? "Professional, collaborative"}`
      }]
    });
    const result = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(result);
  } catch {
    res.status(500).json({ error: "Chatbot generation failed. Please try again." });
  }
});

// ─── 6. TalentAnalyticsAI (SeekOut) ───────────────────────
router.post("/ai/recruiter/talent-analytics", async (req, res): Promise<void> => {
  const { currentSkills, targetSkills, teamSize, diversityGoals, industry } = req.body as {
    currentSkills?: string; targetSkills?: string; teamSize?: string;
    diversityGoals?: string; industry?: string;
  };
  if (!currentSkills || !targetSkills) {
    res.status(400).json({ error: "Current and target skills are required" }); return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 2500,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You are a talent analytics AI (like SeekOut). Analyze workforce data and provide hiring intelligence.
Return ONLY valid JSON:
{
  "skillGapScore": 0-100,
  "criticalGaps": [{ "skill": "...", "urgency": "Critical"|"High"|"Medium", "talentAvailability": "Scarce"|"Moderate"|"Abundant", "avgSalary": "$X–$Y" }],
  "diversityInsights": {
    "currentScore": 0-100,
    "benchmarkScore": 0-100,
    "recommendations": ["3-4 actionable diversity hiring recommendations"]
  },
  "hiringPriorities": [{ "role": "...", "rationale": "...", "timeToHire": "X weeks", "suggestedCount": 1 }],
  "marketInsights": ["4-5 real talent market observations for this skill set"],
  "retentionRisks": ["2-3 skills where employees might be poached"],
  "quickWins": ["3 immediate actions to close the most critical gaps"]
}`
      }, {
        role: "user",
        content: `Team Size: ${teamSize ?? "Unknown"}
Industry: ${industry ?? "Tech"}
Current Team Skills: ${currentSkills}
Target Skills Needed: ${targetSkills}
Diversity Goals: ${diversityGoals ?? "Improve overall diversity"}`
      }]
    });
    const result = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(result);
  } catch {
    res.status(500).json({ error: "Analytics failed. Please try again." });
  }
});

// ─── 7. WorkforcePlanAI (Eightfold) ───────────────────────
router.post("/ai/recruiter/workforce-plan", async (req, res): Promise<void> => {
  const { teamComposition, businessGoals, headcount, timeframe, budget } = req.body as {
    teamComposition?: string; businessGoals?: string; headcount?: string;
    timeframe?: string; budget?: string;
  };
  if (!teamComposition || !businessGoals) {
    res.status(400).json({ error: "Team composition and business goals are required" }); return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 3000,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: `You are a predictive workforce planning AI (like Eightfold AI). Generate strategic talent intelligence and career pathing.
Return ONLY valid JSON:
{
  "workforceReadinessScore": 0-100,
  "careerPaths": [{ "currentRole": "...", "nextRole": "...", "skills": ["skills needed"], "timeline": "X months", "successProbability": 0-100 }],
  "criticalHires": [{ "role": "...", "priority": "Immediate"|"Q1"|"Q2"|"Q3", "rationale": "...", "impact": "..." }],
  "successionRisks": [{ "role": "...", "riskLevel": "High"|"Medium", "recommendation": "..." }],
  "skillBuildingPlan": [{ "skill": "...", "approach": "Hire"|"Train"|"Partner", "timeline": "X months", "cost": "Low"|"Medium"|"High" }],
  "strategicRecommendations": ["4-5 high-level workforce strategy recommendations"],
  "milestones": [{ "month": 1, "action": "...", "expectedOutcome": "..." }],
  "riskAlerts": ["2-3 urgent workforce risks to address now"]
}
Include 3-4 career paths, 3-4 critical hires, 4-6 milestones.`
      }, {
        role: "user",
        content: `Team Composition: ${teamComposition}
Business Goals (${timeframe ?? "12 months"}): ${businessGoals}
Headcount Budget: ${headcount ?? "Flexible"}
Budget Level: ${budget ?? "Not specified"}`
      }]
    });
    const result = JSON.parse(completion.choices[0]?.message?.content ?? "{}");
    res.json(result);
  } catch {
    res.status(500).json({ error: "Workforce plan generation failed. Please try again." });
  }
});

export default router;
