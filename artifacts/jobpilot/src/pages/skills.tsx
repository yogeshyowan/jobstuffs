import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ResumeInput } from "@/components/resume-input";
import { toast } from "sonner";
import {
  Wand2, CheckCircle2, XCircle, AlertTriangle, ArrowRight,
  Copy, Check, Download, MessageSquareText, ChevronDown, ChevronUp,
  Lightbulb, Star, Brain, Layers, BookOpen, ExternalLink, Youtube,
  GraduationCap, FileCode, PlayCircle, Search, MapPin, Briefcase,
  Clock, Loader2, Sparkles, Database, RefreshCw, Award, FileText,
  Globe, Shield,
} from "lucide-react";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface LearningResource {
  title: string;
  url: string;
  platform: string;
  type: string;
  free: boolean;
  difficulty: string;
  duration: string;
}

interface SkillResources {
  skill: string;
  items: LearningResource[];
}

type FaqItem = {
  category: "Skill Gap" | "Strength" | "Behavioral" | "Situational" | "Role-Specific";
  question: string;
  suggestedAnswer: string;
  tip: string;
  skill?: string;
};

interface AnalysisResult {
  overallScore: number;
  currentSkills: string[];
  missingSkills: string[];
  requiredSkills: string[];
  recommendations: string[];
}

interface PickedJob {
  title: string;
  company: string;
  description: string;
  location?: string;
  source?: string;
  url?: string;
}

interface CachedJob {
  id: string | number;
  title: string;
  company: string;
  location: string;
  description: string;
  source: string;
  tags: string[];
  url?: string;
  matchScore?: number;
}

interface SavedJob {
  id: number;
  title: string;
  company: string;
  location?: string;
  description?: string;
  status?: string;
  source?: string;
}

type JobTab = "findjobs" | "saved" | "search";

const CATEGORY_META: Record<FaqItem["category"], { color: string; icon: React.ReactNode }> = {
  "Skill Gap":     { color: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",        icon: <Brain className="h-3 w-3" /> },
  "Strength":      { color: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300", icon: <Star className="h-3 w-3" /> },
  "Behavioral":    { color: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",    icon: <Layers className="h-3 w-3" /> },
  "Situational":   { color: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300", icon: <Lightbulb className="h-3 w-3" /> },
  "Role-Specific": { color: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300", icon: <Briefcase className="h-3 w-3" /> },
};

function JobCard({ job, onSelect }: { job: PickedJob; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="w-full text-left p-3 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors"
    >
      <div className="font-medium text-sm">{job.title}</div>
      <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
        {job.company && <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" />{job.company}</span>}
        {job.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>}
        {job.source && <Badge variant="outline" className="text-[10px] h-4 px-1">{job.source}</Badge>}
      </div>
      {job.description && (
        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{job.description.slice(0, 120)}…</p>
      )}
    </button>
  );
}

function JobPicker({ resumeText, onSelect, selected }: {
  resumeText: string;
  onSelect: (job: PickedJob) => void;
  selected: PickedJob | null;
}) {
  const [jobTab, setJobTab] = useState<JobTab>("findjobs");
  const [cachedJobs, setCachedJobs] = useState<CachedJob[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<CachedJob[]>([]);
  const [autoSearching, setAutoSearching] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("findJobsAI_results");
      if (raw) setCachedJobs(JSON.parse(raw));
    } catch {}
  }, []);

  async function handleAutoSearch() {
    if (autoSearching || searching) return;
    setAutoSearching(true);
    try {
      const res = await fetch(`${API}/api/ai/search-jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "", location: "", resumeText, limit: 10 }),
      });
      const data = await res.json() as { jobs?: CachedJob[]; error?: string };
      if (res.ok && (data.jobs ?? []).length > 0) {
        setCachedJobs(data.jobs!);
        try { localStorage.setItem("findJobsAI_results", JSON.stringify(data.jobs!.slice(0, 30))); } catch {}
      } else {
        toast.info("No jobs found — try using Search Fresh instead.");
      }
    } catch {
      toast.error("Auto-search failed. Try the Search Fresh tab.");
    } finally {
      setAutoSearching(false);
    }
  }

  async function loadSaved() {
    if (savedLoaded) return;
    setSavedLoading(true);
    try {
      const res = await fetch(`${API}/api/jobs`);
      if (res.ok) {
        const data = await res.json() as SavedJob[];
        setSavedJobs(Array.isArray(data) ? data : []);
        setSavedLoaded(true);
      }
    } catch {}
    setSavedLoading(false);
  }

  async function handleSearch() {
    if (!searchQuery.trim() && !resumeText) return;
    setSearching(true);
    setSearchResults([]);
    try {
      const res = await fetch(`${API}/api/ai/search-jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: searchQuery.trim(), location: searchLocation.trim(), resumeText, limit: 10 }),
      });
      const data = await res.json() as { jobs?: CachedJob[]; error?: string };
      if (!res.ok) { toast.error(data.error ?? "Search failed"); return; }
      setSearchResults(data.jobs ?? []);
      try { localStorage.setItem("findJobsAI_results", JSON.stringify((data.jobs ?? []).slice(0, 30))); } catch {}
      if ((data.jobs ?? []).length === 0) toast.info("No jobs found. Try different keywords.");
    } catch {
      toast.error("Search failed. Please try again.");
    } finally {
      setSearching(false);
    }
  }

  const jobTabDefs: { id: JobTab; label: string; icon: React.ReactNode }[] = [
    { id: "findjobs", label: "FindJobsAI Results", icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: "saved",    label: "Saved Jobs",          icon: <Database className="h-3.5 w-3.5" /> },
    { id: "search",   label: "Search Fresh",        icon: <Search className="h-3.5 w-3.5" /> },
  ];

  if (selected) {
    return (
      <div className="border rounded-lg p-4 bg-primary/5 border-primary/30 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-sm">{selected.title}</p>
            <p className="text-xs text-muted-foreground">{selected.company}{selected.location ? ` · ${selected.location}` : ""}</p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => onSelect({ title: "", company: "", description: "" })} className="text-xs h-7">
            Change
          </Button>
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2">{selected.description.slice(0, 150)}…</p>
        <Badge className="bg-primary/10 text-primary border-0 text-xs">Target job selected</Badge>
      </div>
    );
  }

  return (
    <div className="border rounded-lg overflow-hidden bg-card">
      <div className="flex border-b bg-muted/40 overflow-x-auto">
        {jobTabDefs.map(t => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setJobTab(t.id);
              if (t.id === "saved") loadSaved();
              if (t.id === "findjobs" && cachedJobs.length === 0 && resumeText.trim()) handleAutoSearch();
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors flex-1 justify-center whitespace-nowrap
              ${jobTab === t.id ? "bg-background text-foreground border-b-2 border-primary" : "text-muted-foreground hover:text-foreground"}`}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      {jobTab === "findjobs" && (
        <div className="p-3 max-h-72 overflow-y-auto">
          {autoSearching ? (
            <div className="py-8 text-center text-muted-foreground">
              <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin text-primary opacity-60" />
              <p className="text-sm font-medium">Finding relevant jobs for your resume…</p>
              <p className="text-xs mt-1 opacity-70">This usually takes 10–20 seconds</p>
            </div>
          ) : cachedJobs.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground space-y-3">
              <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium">No FindJobsAI results yet.</p>
              <p className="text-xs">{resumeText.trim() ? "Paste your resume first, then switch to this tab to auto-find jobs." : "Add your resume above and come back here to auto-find relevant jobs."}</p>
              {resumeText.trim() && (
                <button type="button" onClick={handleAutoSearch}
                  className="mx-auto flex items-center gap-1.5 text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:bg-primary/90 transition-colors">
                  <Sparkles className="h-3.5 w-3.5" />Run FindJobsAI Now
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs text-muted-foreground">{cachedJobs.length} jobs from FindJobsAI</p>
                <button type="button" onClick={handleAutoSearch} disabled={autoSearching}
                  className="text-xs text-primary underline flex items-center gap-1 disabled:opacity-50">
                  <RefreshCw className="h-3 w-3" />Refresh
                </button>
              </div>
              {cachedJobs.map((job, i) => (
                <JobCard key={i} job={job} onSelect={() => onSelect({ title: job.title, company: job.company, description: job.description, location: job.location, source: job.source, url: job.url })} />
              ))}
            </div>
          )}
        </div>
      )}

      {jobTab === "saved" && (
        <div className="p-3 max-h-72 overflow-y-auto">
          {savedLoading ? (
            <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />Loading saved jobs…
            </div>
          ) : savedJobs.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <Database className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No saved jobs yet.</p>
              <p className="text-xs mt-1">Save jobs from FindJobsAI or AutoApplyAI.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {savedJobs.map(job => (
                <JobCard
                  key={job.id}
                  job={{ title: job.title, company: job.company, description: job.description ?? "", location: job.location, source: job.source }}
                  onSelect={() => onSelect({ title: job.title, company: job.company, description: job.description ?? "", location: job.location, source: job.source })}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {jobTab === "search" && (
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Job title or keywords…"
                className="pl-9 text-sm"
                onKeyDown={e => e.key === "Enter" && handleSearch()}
              />
            </div>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchLocation}
                onChange={e => setSearchLocation(e.target.value)}
                placeholder="Location (optional)"
                className="pl-9 text-sm"
                onKeyDown={e => e.key === "Enter" && handleSearch()}
              />
            </div>
          </div>
          <Button type="button" onClick={handleSearch} disabled={searching} className="w-full gap-2" size="sm">
            {searching ? <><Loader2 className="h-4 w-4 animate-spin" />Searching…</> : <><Sparkles className="h-4 w-4" />Find Jobs{resumeText ? " (using your resume)" : ""}</>}
          </Button>
          {searchResults.length > 0 && (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {searchResults.map((job, i) => (
                <JobCard key={i} job={job} onSelect={() => onSelect({ title: job.title, company: job.company, description: job.description, location: job.location, source: job.source, url: job.url })} />
              ))}
            </div>
          )}
          {!searching && searchResults.length === 0 && !searchQuery && (
            <p className="text-xs text-center text-muted-foreground">
              {resumeText ? "Click Search to find jobs matching your resume" : "Enter keywords to search for jobs"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function Skills() {
  const [resumeText, setResumeText]           = useState("");
  const [selectedJobObj, setSelectedJobObj]   = useState<PickedJob | null>(null);
  const [faqs, setFaqs]                       = useState<FaqItem[]>([]);
  const [skillGapFaqs, setSkillGapFaqs]       = useState<FaqItem[]>([]);
  const [faqTab, setFaqTab]                   = useState<"general" | "skillgap">("general");
  const [faqLoading, setFaqLoading]           = useState(false);
  const [faqError, setFaqError]               = useState("");
  const [expandedIdx, setExpandedIdx]         = useState<number | null>(null);
  const [copied, setCopied]                   = useState(false);
  const [copiedFaq, setCopiedFaq]             = useState(false);
  const [skillResources, setSkillResources]   = useState<SkillResources[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourcesError, setResourcesError]   = useState("");
  const [expandedSkill, setExpandedSkill]     = useState<string | null>(null);
  const [analysis, setAnalysis]               = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing]             = useState(false);

  function handleJobSelect(job: PickedJob) {
    if (!job.title) { setSelectedJobObj(null); return; }
    setSelectedJobObj(job);
  }

  async function handleAnalyze() {
    if (!resumeText.trim()) { toast.error("Please provide your resume text."); return; }
    if (!selectedJobObj?.title) { toast.error("Please select a target job."); return; }
    if (!selectedJobObj.description?.trim()) { toast.error("The selected job has no description. Please choose a different job."); return; }
    setFaqs([]);
    setFaqError("");
    setSkillResources([]);
    setResourcesError("");
    setAnalysis(null);
    setAnalyzing(true);
    try {
      const res = await fetch(`${API}/api/ai/analyze-skill-gaps-raw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jdText: selectedJobObj.description }),
      });
      const data = await res.json() as {
        matchScore?: number; overallScore?: number;
        currentSkills?: string[]; missingSkills?: string[];
        requiredSkills?: string[]; recommendations?: string[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Analysis failed");
      const missingSkills = data.missingSkills ?? [];
      setAnalysis({
        overallScore:    data.matchScore ?? data.overallScore ?? 0,
        currentSkills:   data.currentSkills ?? [],
        missingSkills,
        requiredSkills:  data.requiredSkills ?? [],
        recommendations: data.recommendations ?? [],
      });
      if (missingSkills.length > 0) {
        handleGetResources(missingSkills);
      }
    } catch (e: any) {
      toast.error(e.message ?? "Analysis failed");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGetResources(skillsOverride?: string[]) {
    const skills = skillsOverride ?? analysis?.missingSkills;
    if (!skills?.length) return;
    setResourcesLoading(true);
    setResourcesError("");
    try {
      const res = await fetch(`${API}/api/ai/skill-resources`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills }),
      });
      const data = await res.json() as { resources?: SkillResources[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed to get resources");
      setSkillResources(data.resources ?? []);
      setExpandedSkill(data.resources?.[0]?.skill ?? null);
    } catch (e: unknown) {
      setResourcesError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setResourcesLoading(false);
    }
  }

  async function handleGenerateFAQ() {
    if (!analysis) return;
    setFaqLoading(true);
    setFaqError("");
    setFaqs([]);
    setSkillGapFaqs([]);
    try {
      const res = await fetch(`${API}/api/ai/interview-faq`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missingSkills:   analysis.missingSkills,
          currentSkills:   analysis.currentSkills,
          requiredSkills:  analysis.requiredSkills,
          recommendations: analysis.recommendations,
          jobTitle:        selectedJobObj?.title ?? "the role",
          company:         selectedJobObj?.company ?? "",
          resumeText:      resumeText.slice(0, 1500),
          jdText:          (selectedJobObj?.description ?? "").slice(0, 1500),
        }),
      });
      const data = await res.json() as { generalFaqs?: FaqItem[]; skillGapFaqs?: FaqItem[]; faqs?: FaqItem[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Failed to generate FAQ");
      setFaqs(data.generalFaqs ?? data.faqs ?? []);
      setSkillGapFaqs(data.skillGapFaqs ?? []);
      setExpandedIdx(null);
      setFaqTab("general");
    } catch (e: unknown) {
      setFaqError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setFaqLoading(false);
    }
  }

  function formatAnalysisText(): string {
    if (!analysis) return "";
    const job = selectedJobObj ? `${selectedJobObj.title} — ${selectedJobObj.company}` : "Selected Job";
    const lines: string[] = [
      "SKILL GAP ANALYSIS REPORT",
      `Generated: ${new Date().toLocaleDateString()}`,
      `Role:      ${job}`,
      "",
      "─────────────────────────────────────────",
      `OVERALL MATCH SCORE: ${analysis.overallScore}%`,
      "─────────────────────────────────────────",
      "",
      `YOUR CURRENT SKILLS (${analysis.currentSkills.length}):`,
      ...analysis.currentSkills.map(s => `  • ${s}`),
      "",
      `REQUIRED SKILLS FOR ROLE (${analysis.requiredSkills.length}):`,
      ...analysis.requiredSkills.map(s => {
        const missing = analysis.missingSkills.some(m => m.toLowerCase() === s.toLowerCase());
        return `  ${missing ? "✗" : "✓"} ${s}${missing ? " [GAP]" : ""}`;
      }),
      "",
    ];
    if (analysis.missingSkills.length > 0) {
      lines.push(`MISSING SKILLS — GAPS TO ADDRESS (${analysis.missingSkills.length}):`,
        ...analysis.missingSkills.map(s => `  • ${s}`), "");
    }
    if (analysis.recommendations.length > 0) {
      lines.push("RECOMMENDATIONS:",
        ...analysis.recommendations.map((r, i) => `  ${i + 1}. ${r}`), "");
    }
    return lines.join("\n");
  }

  function formatFaqText(): string {
    const allFaqs = [...faqs, ...skillGapFaqs];
    if (!allFaqs.length) return "";
    const job = selectedJobObj ? `${selectedJobObj.title} — ${selectedJobObj.company}` : "Selected Job";
    const lines = [
      "INTERVIEW PREPARATION FAQ",
      `Role: ${job}`,
      `Generated: ${new Date().toLocaleDateString()}`,
      "",
    ];
    if (faqs.length) {
      lines.push("═════════════════════════════════════════", "SECTION 1 — GENERAL INTERVIEW FAQ", "═════════════════════════════════════════", "");
      faqs.forEach((f, i) => {
        lines.push(`Q${i + 1} [${f.category}]: ${f.question}`, "",
          "SUGGESTED ANSWER:", f.suggestedAnswer, "",
          `TIP: ${f.tip}`, "", "─────────────────────────────────────────", "");
      });
    }
    if (skillGapFaqs.length) {
      lines.push("═════════════════════════════════════════", "SECTION 2 — SKILL GAP FAQ", "═════════════════════════════════════════", "");
      skillGapFaqs.forEach((f, i) => {
        const skillLabel = f.skill ? ` [${f.skill}]` : "";
        lines.push(`Q${i + 1}${skillLabel}: ${f.question}`, "",
          "SUGGESTED ANSWER:", f.suggestedAnswer, "",
          `TIP: ${f.tip}`, "", "─────────────────────────────────────────", "");
      });
    }
    return lines.join("\n");
  }

  function copyText(text: string, setCopiedFn: (v: boolean) => void) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedFn(true);
      setTimeout(() => setCopiedFn(false), 2000);
    });
  }

  function downloadWord(content: string, filename: string) {
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${filename}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.6;white-space:pre-wrap}</style>
</head><body>${content.replace(/\n/g, "<br>")}</body></html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/msword" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `${filename.replace(/\s+/g, "_")}.doc`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function downloadPDF(content: string, title: string) {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.7;max-width:780px;margin:0 auto;padding:32px;white-space:pre-wrap;color:#111}
@media print{@page{margin:20mm}body{padding:0}}</style></head>
<body><h1>${title}</h1><p>Generated by JobstuffsAI · ${new Date().toLocaleDateString()}</p>
${content.replace(/\n/g, "<br>")}</body></html>`;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html); win.document.close(); win.focus();
    setTimeout(() => win.print(), 400);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Skill Gap Analysis</h1>
        <p className="text-muted-foreground">Compare your skills against job requirements and prep for the interview</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Analyze Your Fit</CardTitle>
          <CardDescription>
            Choose your resume and a target job — we'll show exactly how your skills match and what to work on
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <ResumeInput
              value={resumeText}
              onChange={setResumeText}
              label="Your Resume"
              required
              rows={8}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Target Job <span className="text-red-500">*</span></label>
            <p className="text-xs text-muted-foreground -mt-1">
              Pick from your last FindJobsAI search, your saved jobs, or search fresh now
            </p>
            <JobPicker resumeText={resumeText} onSelect={handleJobSelect} selected={selectedJobObj} />
          </div>

          <Button
            onClick={handleAnalyze}
            disabled={!resumeText.trim() || !selectedJobObj?.title || analyzing}
            className="w-full"
            data-testid="button-analyze"
          >
            {analyzing ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Analyzing Skills…</> : <><Wand2 className="h-4 w-4 mr-2" />Analyze Skills</>}
          </Button>
        </CardContent>
      </Card>

      {analysis && (
        <div className="space-y-6">
          {/* ── Score card ─────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <CardTitle className="flex items-center gap-3">
                  Overall Match Score
                  <span className={`text-3xl font-bold ${analysis.overallScore >= 70 ? "text-green-500" : analysis.overallScore >= 40 ? "text-yellow-500" : "text-red-500"}`}>
                    {analysis.overallScore}%
                  </span>
                </CardTitle>
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="ghost" size="sm" className="gap-1.5 h-8"
                    onClick={() => copyText(formatAnalysisText(), setCopied)}>
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied!" : "Copy Report"}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5 h-8"
                    onClick={() => downloadWord(formatAnalysisText(), "Skill_Gap_Report")}>
                    <Download className="h-3 w-3" />Word
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5 h-8"
                    onClick={() => downloadPDF(formatAnalysisText(), "Skill Gap Report")}>
                    <Download className="h-3 w-3" />PDF
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={analysis.overallScore} className="h-3" />
              <p className="text-sm text-muted-foreground mt-2">
                {analysis.overallScore >= 70
                  ? "Great match! You have most of the required skills."
                  : analysis.overallScore >= 40
                  ? "Decent match. There are some areas to improve."
                  : "There's a significant gap. Consider upskilling before applying."}
              </p>
            </CardContent>
          </Card>

          {/* ── Your skills vs required ─────────────────────────── */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  Your Skills ({analysis.currentSkills.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {analysis.currentSkills.map((skill, i) => {
                    const isMatched = analysis.requiredSkills.some(r =>
                      r.toLowerCase().includes(skill.toLowerCase()) || skill.toLowerCase().includes(r.toLowerCase())
                    );
                    return (
                      <Badge key={i} variant={isMatched ? "default" : "secondary"}
                        className={isMatched ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" : ""}>
                        {skill}
                      </Badge>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                  Required Skills ({analysis.requiredSkills.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {analysis.requiredSkills.map((skill, i) => {
                    const isMissing = analysis.missingSkills.some(m => m.toLowerCase() === skill.toLowerCase());
                    return (
                      <Badge key={i} variant="outline"
                        className={isMissing
                          ? "border-red-300 text-red-700 dark:border-red-800 dark:text-red-300"
                          : "border-green-300 text-green-700 dark:border-green-800 dark:text-green-300"}>
                        {isMissing ? <XCircle className="h-3 w-3 mr-1" /> : <CheckCircle2 className="h-3 w-3 mr-1" />}
                        {skill}
                      </Badge>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Missing skills ──────────────────────────────────── */}
          {analysis.missingSkills.length > 0 && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <XCircle className="h-5 w-5 text-red-500" />
                      Missing Skills ({analysis.missingSkills.length})
                    </CardTitle>
                    <CardDescription>Skills you need to develop for this role</CardDescription>
                  </div>
                  {resourcesLoading && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />Finding resources…
                    </span>
                  )}
                  {skillResources.length > 0 && !resourcesLoading && (
                    <Button onClick={() => handleGetResources()} disabled={resourcesLoading} variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                      <RefreshCw className="h-3.5 w-3.5" />Refresh
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {resourcesError && <p className="text-sm text-red-500">{resourcesError}</p>}

                {skillResources.length === 0 ? (
                  <div className="space-y-2">
                    {analysis.missingSkills.map((skill, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-md bg-red-50 dark:bg-red-950/20">
                        <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                        <span className="font-medium text-sm">{skill}</span>
                        {resourcesLoading && <span className="ml-auto text-xs text-muted-foreground animate-pulse">Finding resources…</span>}
                      </div>
                    ))}
                    {!resourcesLoading && resourcesError && (
                      <div className="flex items-center justify-center gap-2 pt-1">
                        <p className="text-xs text-muted-foreground">{resourcesError}</p>
                        <button type="button" onClick={() => handleGetResources()} className="text-xs text-primary underline">Retry</button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {skillResources.map((sr) => {
                      const isOpen = expandedSkill === sr.skill;
                      return (
                        <div key={sr.skill} className="border rounded-xl overflow-hidden">
                          <button
                            className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/40 transition-colors text-left"
                            onClick={() => setExpandedSkill(isOpen ? null : sr.skill)}
                          >
                            <div className="flex items-center gap-3">
                              <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                              <span className="font-semibold text-sm">{sr.skill}</span>
                              <Badge variant="secondary" className="text-[10px]">{sr.items.length} resources</Badge>
                            </div>
                            {isOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                          </button>

                          {isOpen && (
                            <div className="border-t bg-muted/10 px-4 py-3 space-y-2">
                              {sr.items.map((item, i) => {
                                const typeIcon =
                                  item.type === "video"         ? <Youtube className="h-3.5 w-3.5" /> :
                                  item.type === "course"        ? <GraduationCap className="h-3.5 w-3.5" /> :
                                  item.type === "certification" ? <Award className="h-3.5 w-3.5" /> :
                                  item.type === "e-learning"    ? <Globe className="h-3.5 w-3.5" /> :
                                  item.type === "documentation" ? <FileCode className="h-3.5 w-3.5" /> :
                                  item.type === "standard"      ? <Shield className="h-3.5 w-3.5" /> :
                                  item.type === "practice"      ? <PlayCircle className="h-3.5 w-3.5" /> :
                                  item.type === "tutorial"      ? <FileText className="h-3.5 w-3.5" /> :
                                  <BookOpen className="h-3.5 w-3.5" />;

                                const difficultyColor =
                                  item.difficulty === "Beginner" ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                                  item.difficulty === "Advanced" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" :
                                  "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";

                                return (
                                  <a key={i} href={item.url} target="_blank" rel="noopener noreferrer"
                                    className="flex items-start gap-3 p-3 rounded-lg bg-background border hover:border-primary/40 hover:bg-primary/5 transition-all group">
                                    <div className="text-muted-foreground mt-0.5 group-hover:text-primary transition-colors shrink-0">
                                      {typeIcon}
                                    </div>
                                    <div className="flex-1 min-w-0 space-y-1">
                                      <div className="font-medium text-sm group-hover:text-primary transition-colors truncate">{item.title}</div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[10px] text-muted-foreground">{item.platform}</span>
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${difficultyColor}`}>{item.difficulty}</span>
                                        {item.free
                                          ? <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">Free</span>
                                          : <span className="text-[10px] px-1.5 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">Paid</span>
                                        }
                                        {item.duration && <span className="text-[10px] text-muted-foreground">{item.duration}</span>}
                                      </div>
                                    </div>
                                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors shrink-0 mt-0.5" />
                                  </a>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* ── Recommendations ─────────────────────────────────── */}
          {analysis.recommendations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Recommendations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysis.recommendations.map((rec, i) => (
                    <div key={i} className="flex items-start gap-3 text-sm">
                      <ArrowRight className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── Interview FAQ section ────────────────────────────── */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <MessageSquareText className="h-5 w-5 text-primary" />
                    Interview Preparation FAQ
                  </CardTitle>
                  <CardDescription className="mt-1">
                    AI-generated Q&amp;As — general prep for the role plus targeted gap questions
                  </CardDescription>
                </div>
                {(faqs.length > 0 || skillGapFaqs.length > 0) && (
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="ghost" size="sm" className="gap-1.5 h-8"
                      onClick={() => copyText(formatFaqText(), setCopiedFaq)}>
                      {copiedFaq ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedFaq ? "Copied!" : "Copy All"}
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5 h-8"
                      onClick={() => downloadWord(formatFaqText(), "Interview_FAQ")}>
                      <Download className="h-3 w-3" />Word
                    </Button>
                    <Button variant="outline" size="sm" className="gap-1.5 h-8"
                      onClick={() => downloadPDF(formatFaqText(), "Interview FAQ")}>
                      <Download className="h-3 w-3" />PDF
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {faqs.length === 0 && skillGapFaqs.length === 0 && !faqLoading && (
                <div className="text-center py-6 space-y-3">
                  <MessageSquareText className="h-10 w-10 mx-auto text-muted-foreground opacity-30" />
                  <p className="text-sm text-muted-foreground">
                    Generate two sets of personalized Q&amp;As — general role prep and skill-gap focused questions
                  </p>
                  <Button onClick={handleGenerateFAQ} className="gap-2">
                    <Wand2 className="h-4 w-4" />
                    Generate Interview FAQ
                  </Button>
                  {faqError && <p className="text-sm text-red-500">{faqError}</p>}
                </div>
              )}

              {faqLoading && (
                <div className="text-center py-8 space-y-2">
                  <Wand2 className="h-8 w-8 mx-auto text-primary animate-spin" />
                  <p className="text-sm text-muted-foreground">Crafting two sets of interview Q&amp;As…</p>
                </div>
              )}

              {(faqs.length > 0 || skillGapFaqs.length > 0) && !faqLoading && (() => {
                const activeFaqs = faqTab === "general" ? faqs : skillGapFaqs;
                return (
                  <div className="space-y-3">
                    {/* Tab switcher */}
                    <div className="flex gap-0 border rounded-lg overflow-hidden w-fit">
                      <button
                        onClick={() => { setFaqTab("general"); setExpandedIdx(null); }}
                        className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 transition-colors ${
                          faqTab === "general"
                            ? "bg-primary text-primary-foreground"
                            : "bg-background hover:bg-muted text-muted-foreground"
                        }`}
                      >
                        <MessageSquareText className="h-3.5 w-3.5" />
                        General FAQ
                        {faqs.length > 0 && (
                          <span className={`ml-1 text-xs rounded-full px-1.5 py-0.5 font-semibold ${faqTab === "general" ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted-foreground/20"}`}>
                            {faqs.length}
                          </span>
                        )}
                      </button>
                      <button
                        onClick={() => { setFaqTab("skillgap"); setExpandedIdx(null); }}
                        className={`px-4 py-2 text-sm font-medium flex items-center gap-1.5 transition-colors border-l ${
                          faqTab === "skillgap"
                            ? "bg-primary text-primary-foreground"
                            : "bg-background hover:bg-muted text-muted-foreground"
                        }`}
                      >
                        <Brain className="h-3.5 w-3.5" />
                        Skill Gap FAQ
                        {skillGapFaqs.length > 0 && (
                          <span className={`ml-1 text-xs rounded-full px-1.5 py-0.5 font-semibold ${faqTab === "skillgap" ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted-foreground/20"}`}>
                            {skillGapFaqs.length}
                          </span>
                        )}
                      </button>
                    </div>

                    {/* Tab description */}
                    <p className="text-xs text-muted-foreground pb-1 border-b">
                      {faqTab === "general"
                        ? "General interview questions based on the job description and your resume — role fit, strengths, behavioral, and situational."
                        : "Targeted questions for each identified skill gap — how to address missing skills and turn gaps into learning opportunities."}
                    </p>

                    {/* FAQ items */}
                    {activeFaqs.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">No questions in this section.</p>
                    ) : activeFaqs.map((faq, i) => {
                      const meta = CATEGORY_META[faq.category] ?? CATEGORY_META["Behavioral"];
                      const isOpen = expandedIdx === i;
                      return (
                        <div key={i} className="border rounded-lg overflow-hidden">
                          <button
                            className="w-full text-left p-4 flex items-start gap-3 hover:bg-muted/40 transition-colors"
                            onClick={() => setExpandedIdx(isOpen ? null : i)}
                          >
                            <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full shrink-0 mt-0.5 ${meta.color}`}>
                              {meta.icon}
                              {faqTab === "skillgap" && faq.skill ? faq.skill : faq.category}
                            </span>
                            <span className="font-medium text-sm flex-1">{faq.question}</span>
                            {isOpen
                              ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                              : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />}
                          </button>
                          {isOpen && (
                            <div className="px-4 pb-4 space-y-3 border-t bg-muted/20">
                              <div className="pt-3">
                                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Suggested Answer</p>
                                <p className="text-sm leading-relaxed">{faq.suggestedAnswer}</p>
                              </div>
                              {faq.tip && (
                                <div className="flex items-start gap-2 text-xs text-primary bg-primary/5 border border-primary/10 rounded-md px-3 py-2">
                                  <Lightbulb className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                                  <span><strong>Tip:</strong> {faq.tip}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    <div className="pt-2 flex justify-end">
                      <Button variant="outline" size="sm" onClick={handleGenerateFAQ} className="gap-2">
                        <Wand2 className="h-4 w-4" />
                        Regenerate Both
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </div>
      )}

      {!analysis && !analyzing && (
        <Card className="p-12 text-center">
          <div className="text-muted-foreground space-y-2">
            <Wand2 className="h-12 w-12 mx-auto opacity-20" />
            <p className="text-lg font-medium">Choose your resume and a target job to analyze</p>
            <p className="text-sm">We'll show you how well your skills match the job requirements</p>
          </div>
        </Card>
      )}
    </div>
  );
}
