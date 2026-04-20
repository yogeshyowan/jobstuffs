import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResumeInput } from "@/components/resume-input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp,
  Zap, FileText, Search, Award, TrendingUp, ShieldCheck,
  Tag, Lightbulb, Star, ArrowRight, Loader2, RotateCcw,
  Sparkles, MapPin, Briefcase, RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

// ─── Types ────────────────────────────────────────────────
interface CheckItem {
  id: string; label: string; pass: boolean;
  category: string; fix?: string; impact: "high" | "medium" | "low";
}

interface Improvement {
  title: string; description: string; impact: "high" | "medium" | "low";
}

interface ATSResult {
  overallScore: number;
  categoryScores: { content: number; format: number; keywords: number; bestPractices: number };
  checklist: CheckItem[];
  keywordsFound: string[];
  keywordsMissing: string[];
  strengths: string[];
  improvements: Improvement[];
  summary: string;
}

// ─── Score ring component ─────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const radius = 54;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (score / 100) * circ;
  const color = score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";
  const label = score >= 80 ? "Excellent" : score >= 60 ? "Good" : score >= 40 ? "Needs Work" : "Poor";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-36 h-36">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
          <circle cx="64" cy="64" r={radius} fill="none" stroke="currentColor" strokeWidth="10" className="text-muted/20" />
          <circle
            cx="64" cy="64" r={radius} fill="none"
            stroke={color} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 1s ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-black" style={{ color }}>{score}</span>
          <span className="text-xs text-muted-foreground font-medium">/ 100</span>
        </div>
      </div>
      <Badge style={{ background: color, color: "#fff" }} className="text-sm px-3">{label}</Badge>
    </div>
  );
}

// ─── Category score bar ───────────────────────────────────
function CategoryBar({ label, score, max = 25, icon: Icon, color }: {
  label: string; score: number; max?: number; icon: any; color: string;
}) {
  const pct = (score / max) * 100;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-1.5 font-medium">
          <Icon className="h-3.5 w-3.5" style={{ color }} />
          {label}
        </div>
        <span className="font-bold" style={{ color }}>{score}<span className="text-muted-foreground font-normal text-xs">/{max}</span></span>
      </div>
      <Progress value={pct} className="h-2" style={{ "--progress-color": color } as any} />
    </div>
  );
}

// ─── Checklist item ───────────────────────────────────────
function CheckRow({ item }: { item: CheckItem }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn(
      "rounded-lg border px-3 py-2 transition-colors",
      item.pass ? "border-green-200 bg-green-50/50 dark:bg-green-950/20 dark:border-green-900"
               : "border-red-200 bg-red-50/50 dark:bg-red-950/20 dark:border-red-900"
    )}>
      <div className="flex items-start gap-2 cursor-pointer" onClick={() => !item.pass && item.fix && setOpen(o => !o)}>
        {item.pass
          ? <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
          : <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium">{item.label}</span>
            {!item.pass && (
              <Badge variant="outline" className={cn("text-xs px-1.5 py-0",
                item.impact === "high" ? "border-red-400 text-red-600"
                : item.impact === "medium" ? "border-yellow-400 text-yellow-600"
                : "border-gray-400 text-gray-600"
              )}>{item.impact} impact</Badge>
            )}
          </div>
        </div>
        {!item.pass && item.fix && (
          <button className="shrink-0 ml-1 text-muted-foreground hover:text-foreground">
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        )}
      </div>
      {open && item.fix && (
        <div className="mt-2 ml-6 text-sm text-muted-foreground bg-background rounded-md p-2 border">
          <span className="font-medium text-foreground">Fix: </span>{item.fix}
        </div>
      )}
    </div>
  );
}

interface CachedJob {
  id?: string | number;
  title: string;
  company: string;
  location?: string;
  description: string;
  source?: string;
  url?: string;
}

// ─── Main page ────────────────────────────────────────────
export default function ATSCheck() {
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ATSResult | null>(null);
  const [error, setError] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const [jdTab, setJdTab] = useState<"paste" | "findjobs" | "search">("paste");
  const [cachedJobs, setCachedJobs] = useState<CachedJob[]>([]);
  const [jdSearchQuery, setJdSearchQuery] = useState("");
  const [jdSearchLocation, setJdSearchLocation] = useState("");
  const [jdSearching, setJdSearching] = useState(false);
  const [jdSearchResults, setJdSearchResults] = useState<CachedJob[]>([]);
  const [jdAutoSearching, setJdAutoSearching] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("findJobsAI_results");
      if (raw) setCachedJobs(JSON.parse(raw));
    } catch {}
  }, []);

  function switchJdTab(tab: "paste" | "findjobs" | "search") {
    setJdTab(tab);
    if (tab === "findjobs" && cachedJobs.length === 0 && resumeText.trim()) {
      handleAutoJdSearch();
    }
  }

  function applyJob(job: CachedJob) {
    setJobDescription(job.description ?? "");
    setTargetRole(job.title);
    setJdTab("paste");
  }

  async function handleAutoJdSearch() {
    if (jdAutoSearching || jdSearching) return;
    setJdAutoSearching(true);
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
      }
    } catch {}
    setJdAutoSearching(false);
  }

  async function handleJdSearch() {
    if (!jdSearchQuery.trim() && !resumeText) return;
    setJdSearching(true);
    setJdSearchResults([]);
    try {
      const res = await fetch(`${API}/api/ai/search-jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: jdSearchQuery.trim(), location: jdSearchLocation.trim(), resumeText, limit: 10 }),
      });
      const data = await res.json() as { jobs?: CachedJob[]; error?: string };
      if (!res.ok) { setError(data.error ?? "Search failed"); return; }
      setJdSearchResults(data.jobs ?? []);
      try { localStorage.setItem("findJobsAI_results", JSON.stringify((data.jobs ?? []).slice(0, 30))); } catch {}
    } catch {
      setError("Job search failed. Try again.");
    } finally {
      setJdSearching(false);
    }
  }

  async function analyze() {
    if (!resumeText.trim()) { setError("Please paste your resume text."); return; }
    setError(""); setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/ats-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription, targetRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setResult(data);
    } catch (e: any) {
      setError(e.message || "Something went wrong. Please try again.");
    }
    setLoading(false);
  }

  function reset() {
    setResult(null); setResumeText(""); setJobDescription(""); setTargetRole(""); setError("");
    setJdTab("paste"); setJdSearchQuery(""); setJdSearchResults([]);
  }

  const CATEGORIES = [
    { key: "all",          label: "All Checks",     icon: ShieldCheck, color: "#6366f1" },
    { key: "content",      label: "Content",         icon: FileText,    color: "#3b82f6" },
    { key: "format",       label: "Format",          icon: Zap,         color: "#a855f7" },
    { key: "keywords",     label: "Keywords",        icon: Search,      color: "#f59e0b" },
    { key: "bestPractices",label: "Best Practices",  icon: Award,       color: "#22c55e" },
  ];

  const filteredChecklist = result?.checklist.filter(
    item => activeCategory === "all" || item.category === activeCategory
  ) ?? [];

  const passCount = filteredChecklist.filter(i => i.pass).length;
  const failCount = filteredChecklist.filter(i => !i.pass).length;

  return (
    <div className="max-w-5xl mx-auto space-y-6 p-4 pb-16">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-950">
          <ShieldCheck className="h-7 w-7 text-indigo-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            ATSCheckAI
            <Badge className="bg-indigo-600 text-white text-xs">AI</Badge>
          </h1>
          <p className="text-muted-foreground text-sm">
            Score your resume against ATS systems — get a match score, keyword analysis, and specific fixes to land more interviews.
          </p>
        </div>
      </div>

      {!result ? (
        /* ── INPUT FORM ── */
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3 space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-500" /> Your Resume
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResumeInput
                  value={resumeText}
                  onChange={setResumeText}
                  rows={14}
                  required
                />
              </CardContent>
            </Card>

            {error && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                <AlertCircle className="h-4 w-4 shrink-0" /> {error}
              </div>
            )}

            <Button
              onClick={analyze}
              disabled={loading || !resumeText.trim()}
              className="w-full gap-2 bg-indigo-600 hover:bg-indigo-700 h-11 text-base"
            >
              {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Analyzing your resume…</> : <><ShieldCheck className="h-4 w-4" /> Check My ATS Score</>}
            </Button>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Search className="h-4 w-4 text-amber-500" /> Job Description
                  <Badge variant="outline" className="text-xs ml-auto">Optional</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {/* JD source tabs */}
                <div className="flex border-b bg-muted/40 overflow-x-auto">
                  {([
                    { id: "paste",    label: "Paste JD",         icon: <FileText className="h-3.5 w-3.5" /> },
                    { id: "findjobs", label: "FindJobsAI Results", icon: <Sparkles className="h-3.5 w-3.5" /> },
                    { id: "search",   label: "Find Fresh Jobs",   icon: <Search className="h-3.5 w-3.5" /> },
                  ] as const).map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => switchJdTab(t.id)}
                      className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors flex-1 justify-center whitespace-nowrap
                        ${jdTab === t.id ? "bg-background text-foreground border-b-2 border-amber-500" : "text-muted-foreground hover:text-foreground"}`}
                    >
                      {t.icon}{t.label}
                    </button>
                  ))}
                </div>

                {jdTab === "paste" && (
                  <div className="p-4 space-y-3">
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Target Role</Label>
                      <Input
                        value={targetRole}
                        onChange={e => setTargetRole(e.target.value)}
                        placeholder="e.g. Senior Software Engineer"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground mb-1 block">Paste job description for keyword match</Label>
                      <Textarea
                        value={jobDescription}
                        onChange={e => setJobDescription(e.target.value)}
                        placeholder="Paste the full job description here to get a keyword match score and see exactly which skills are missing…"
                        className="min-h-[160px] text-sm resize-none"
                      />
                    </div>
                  </div>
                )}

                {jdTab === "findjobs" && (
                  <div className="p-3">
                    {jdAutoSearching ? (
                      <div className="py-8 text-center text-muted-foreground">
                        <Loader2 className="h-8 w-8 mx-auto mb-2 animate-spin text-amber-500 opacity-70" />
                        <p className="text-sm font-medium">Finding relevant jobs for your resume…</p>
                        <p className="text-xs mt-1 opacity-70">This usually takes 10–20 seconds</p>
                      </div>
                    ) : cachedJobs.length === 0 ? (
                      <div className="py-8 text-center text-muted-foreground space-y-3">
                        <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-30" />
                        <p className="text-sm font-medium">No FindJobsAI results yet</p>
                        <p className="text-xs">{resumeText.trim() ? "Click below to auto-find relevant jobs using your resume." : "Add your resume on the left first, then come back here."}</p>
                        {resumeText.trim() && (
                          <button type="button" onClick={handleAutoJdSearch}
                            className="mx-auto flex items-center gap-1.5 text-xs bg-amber-500 text-white px-3 py-1.5 rounded-md hover:bg-amber-600 transition-colors">
                            <Sparkles className="h-3.5 w-3.5" />Run FindJobsAI Now
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-72 overflow-y-auto">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs text-muted-foreground">{cachedJobs.length} jobs — click one to use as JD</p>
                          <button type="button" onClick={handleAutoJdSearch} disabled={jdAutoSearching}
                            className="text-xs text-primary underline flex items-center gap-1 disabled:opacity-50">
                            <RefreshCw className="h-3 w-3" />Refresh
                          </button>
                        </div>
                        {cachedJobs.map((job, i) => (
                          <button key={i} type="button" onClick={() => applyJob(job)}
                            className="w-full text-left p-3 rounded-lg border border-border hover:border-amber-400 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 transition-colors">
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
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {jdTab === "search" && (
                  <div className="p-4 space-y-3">
                    <p className="text-xs text-muted-foreground">
                      Search for fresh jobs{resumeText ? " — your resume will help refine results" : ""}. Click a job to use it as the JD.
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input value={jdSearchQuery} onChange={e => setJdSearchQuery(e.target.value)}
                          placeholder="Job title or keywords…" className="pl-9 text-sm"
                          onKeyDown={e => e.key === "Enter" && handleJdSearch()} />
                      </div>
                      <div className="relative">
                        <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input value={jdSearchLocation} onChange={e => setJdSearchLocation(e.target.value)}
                          placeholder="Location (optional)" className="pl-9 text-sm"
                          onKeyDown={e => e.key === "Enter" && handleJdSearch()} />
                      </div>
                    </div>
                    <Button type="button" onClick={handleJdSearch} disabled={jdSearching} size="sm" className="w-full gap-2 bg-amber-500 hover:bg-amber-600 text-white">
                      {jdSearching ? <><Loader2 className="h-4 w-4 animate-spin" />Searching…</> : <><Sparkles className="h-4 w-4" />Find Jobs</>}
                    </Button>
                    {jdSearchResults.length > 0 && (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {jdSearchResults.map((job, i) => (
                          <button key={i} type="button" onClick={() => applyJob(job)}
                            className="w-full text-left p-3 rounded-lg border border-border hover:border-amber-400 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 transition-colors">
                            <div className="font-medium text-sm">{job.title}</div>
                            <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                              {job.company && <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" />{job.company}</span>}
                              {job.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>}
                            </div>
                            {job.description && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{job.description.slice(0, 120)}…</p>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {jobDescription && (
                  <div className="px-4 pb-3 flex items-center gap-2 border-t pt-2 bg-amber-50/50 dark:bg-amber-950/20">
                    <CheckCircle2 className="h-4 w-4 text-amber-600 shrink-0" />
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      JD loaded{targetRole ? ` for "${targetRole}"` : ""} — {jobDescription.split(/\s+/).filter(Boolean).length} words
                    </p>
                    <button type="button" onClick={() => { setJobDescription(""); setTargetRole(""); }}
                      className="ml-auto text-xs text-muted-foreground underline">Clear</button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* What we check */}
            <Card className="border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/20 dark:border-indigo-900">
              <CardContent className="pt-4 pb-4 space-y-2">
                <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 uppercase tracking-wide">What we analyze</p>
                {[
                  "Contact info & professional summary",
                  "Action verbs & quantified achievements",
                  "ATS-friendly formatting",
                  "Keyword match vs job description",
                  "20+ ATS compatibility checks",
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-indigo-800 dark:text-indigo-200">
                    <CheckCircle2 className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                    {item}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        /* ── RESULTS ── */
        <div className="space-y-5">
          {/* Top bar */}
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Your ATS Report</h2>
            <Button variant="outline" size="sm" onClick={reset} className="gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" /> Check another resume
            </Button>
          </div>

          {/* Score overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Score ring */}
            <Card className="md:col-span-1 flex items-center justify-center py-6">
              <ScoreRing score={result.overallScore} />
            </Card>

            {/* Category scores */}
            <Card className="md:col-span-2">
              <CardContent className="pt-5 space-y-4">
                <CategoryBar label="Content"       score={result.categoryScores.content}      icon={FileText}  color="#3b82f6" />
                <CategoryBar label="Format"        score={result.categoryScores.format}       icon={Zap}       color="#a855f7" />
                <CategoryBar label="Keywords"      score={result.categoryScores.keywords}     icon={Search}    color="#f59e0b" />
                <CategoryBar label="Best Practices" score={result.categoryScores.bestPractices} icon={Award}  color="#22c55e" />
              </CardContent>
            </Card>
          </div>

          {/* Summary */}
          {result.summary && (
            <Card className="border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/20 dark:border-indigo-900">
              <CardContent className="pt-4 pb-4 flex items-start gap-3">
                <Lightbulb className="h-5 w-5 text-indigo-500 shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed">{result.summary}</p>
              </CardContent>
            </Card>
          )}

          <Tabs defaultValue="checklist">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="checklist" className="text-xs sm:text-sm">Checklist</TabsTrigger>
              <TabsTrigger value="keywords" className="text-xs sm:text-sm">Keywords</TabsTrigger>
              <TabsTrigger value="improvements" className="text-xs sm:text-sm">Fixes</TabsTrigger>
              <TabsTrigger value="strengths" className="text-xs sm:text-sm">Strengths</TabsTrigger>
            </TabsList>

            {/* ── CHECKLIST TAB ── */}
            <TabsContent value="checklist" className="mt-4 space-y-3">
              {/* Category filter pills */}
              <div className="flex gap-2 flex-wrap">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.key}
                    onClick={() => setActiveCategory(cat.key)}
                    className={cn(
                      "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all",
                      activeCategory === cat.key
                        ? "text-white border-transparent"
                        : "border-border text-muted-foreground hover:border-current"
                    )}
                    style={activeCategory === cat.key ? { background: cat.color } : {}}
                  >
                    <cat.icon className="h-3 w-3" />
                    {cat.label}
                    <span className={cn(
                      "ml-1 rounded-full px-1 text-xs",
                      activeCategory === cat.key ? "bg-white/20" : "bg-muted"
                    )}>
                      {(result.checklist.filter(i =>
                        (cat.key === "all" || i.category === cat.key) && !i.pass
                      ).length) || "✓"}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-green-500" /> {passCount} passed</span>
                <span className="flex items-center gap-1"><XCircle className="h-3.5 w-3.5 text-red-500" /> {failCount} failed</span>
              </div>

              {/* Failed first, then passed */}
              <div className="space-y-2">
                {filteredChecklist
                  .sort((a, b) => {
                    if (a.pass !== b.pass) return a.pass ? 1 : -1;
                    const imp = { high: 0, medium: 1, low: 2 };
                    return imp[a.impact] - imp[b.impact];
                  })
                  .map(item => <CheckRow key={item.id} item={item} />)}
              </div>
            </TabsContent>

            {/* ── KEYWORDS TAB ── */}
            <TabsContent value="keywords" className="mt-4 space-y-4">
              {result.keywordsMissing.length === 0 && result.keywordsFound.length === 0 ? (
                <Card>
                  <CardContent className="pt-6 pb-6 text-center">
                    <Tag className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-medium">No keyword data</p>
                    <p className="text-xs text-muted-foreground mt-1">Re-run with a job description for keyword match analysis.</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2 text-green-600">
                        <CheckCircle2 className="h-4 w-4" /> Keywords Found ({result.keywordsFound.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {result.keywordsFound.map(kw => (
                          <Badge key={kw} className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 border-0">
                            {kw}
                          </Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2 text-red-600">
                        <XCircle className="h-4 w-4" /> Keywords Missing ({result.keywordsMissing.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-2">
                        {result.keywordsMissing.map(kw => (
                          <Badge key={kw} className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200 border-0">
                            {kw}
                          </Badge>
                        ))}
                      </div>
                      {result.keywordsMissing.length > 0 && (
                        <p className="text-xs text-muted-foreground mt-3">
                          Add these to your skills section and naturally weave them into experience bullet points.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Keyword match score visual */}
              {result.keywordsFound.length + result.keywordsMissing.length > 0 && (
                <Card>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">Keyword Match Rate</span>
                      <span className="text-sm font-bold">
                        {Math.round((result.keywordsFound.length / (result.keywordsFound.length + result.keywordsMissing.length)) * 100)}%
                      </span>
                    </div>
                    <Progress
                      value={Math.round((result.keywordsFound.length / (result.keywordsFound.length + result.keywordsMissing.length)) * 100)}
                      className="h-3"
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Target 70%+ for most ATS systems. Adding missing keywords can significantly improve your score.
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* ── IMPROVEMENTS TAB ── */}
            <TabsContent value="improvements" className="mt-4 space-y-3">
              {result.improvements.map((imp, i) => (
                <Card key={i} className={cn(
                  "border-l-4",
                  imp.impact === "high" ? "border-l-red-500" :
                  imp.impact === "medium" ? "border-l-yellow-500" : "border-l-blue-500"
                )}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start gap-3">
                      <div className={cn(
                        "p-1.5 rounded-full shrink-0",
                        imp.impact === "high" ? "bg-red-100 dark:bg-red-950" :
                        imp.impact === "medium" ? "bg-yellow-100 dark:bg-yellow-950" : "bg-blue-100 dark:bg-blue-950"
                      )}>
                        <ArrowRight className={cn("h-3.5 w-3.5",
                          imp.impact === "high" ? "text-red-600" :
                          imp.impact === "medium" ? "text-yellow-600" : "text-blue-600"
                        )} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold text-sm">{imp.title}</p>
                          <Badge variant="outline" className={cn("text-xs",
                            imp.impact === "high" ? "border-red-400 text-red-600" :
                            imp.impact === "medium" ? "border-yellow-400 text-yellow-600" : "border-blue-400 text-blue-600"
                          )}>{imp.impact}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{imp.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </TabsContent>

            {/* ── STRENGTHS TAB ── */}
            <TabsContent value="strengths" className="mt-4 space-y-3">
              {result.strengths.length === 0 ? (
                <Card>
                  <CardContent className="pt-6 pb-6 text-center text-muted-foreground text-sm">
                    No strengths data available.
                  </CardContent>
                </Card>
              ) : (
                result.strengths.map((str, i) => (
                  <Card key={i} className="border-green-200 bg-green-50/50 dark:bg-green-950/20 dark:border-green-900">
                    <CardContent className="pt-3 pb-3 flex items-start gap-3">
                      <Star className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                      <p className="text-sm">{str}</p>
                    </CardContent>
                  </Card>
                ))
              )}

              {result.strengths.length > 0 && (
                <Card className="border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/20 dark:border-indigo-900">
                  <CardContent className="pt-4 pb-4 flex items-start gap-3">
                    <TrendingUp className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium">Want a better score?</p>
                      <p className="text-muted-foreground mt-0.5">
                        Use <strong>ResumeAdjustAI</strong> to automatically apply the fixes above while preserving your resume's format and content.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
