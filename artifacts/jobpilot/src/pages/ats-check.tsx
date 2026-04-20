import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp,
  Zap, FileText, Search, Award, TrendingUp, ShieldCheck,
  Tag, Lightbulb, Star, ArrowRight, Loader2, RotateCcw,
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

// ─── Main page ────────────────────────────────────────────
export default function ATSCheck() {
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ATSResult | null>(null);
  const [error, setError] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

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
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">
                    Paste your resume text (copy from Word/PDF)
                  </Label>
                  <Textarea
                    value={resumeText}
                    onChange={e => setResumeText(e.target.value)}
                    placeholder="John Smith&#10;john@email.com | (555) 000-0000 | San Francisco, CA&#10;&#10;PROFESSIONAL SUMMARY&#10;Results-driven Software Engineer with 5+ years...&#10;&#10;WORK EXPERIENCE&#10;Senior Engineer — Acme Corp (2021–Present)&#10;• Developed..."
                    className="min-h-[280px] font-mono text-sm resize-none"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {resumeText.length > 0 ? `${resumeText.split(/\s+/).filter(Boolean).length} words` : "Paste your complete resume for the best analysis"}
                  </p>
                </div>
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
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Search className="h-4 w-4 text-amber-500" /> Job Description
                  <Badge variant="outline" className="text-xs ml-auto">Optional</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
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
                    className="min-h-[180px] text-sm resize-none"
                  />
                </div>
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
