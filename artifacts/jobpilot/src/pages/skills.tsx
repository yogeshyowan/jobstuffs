import { useState } from "react";
import { useListResumes, useListJobs, useAnalyzeSkillGaps } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Wand2, CheckCircle2, XCircle, AlertTriangle, ArrowRight,
  Copy, Check, Download, MessageSquareText, ChevronDown, ChevronUp,
  Lightbulb, Star, Brain, Layers, BookOpen, ExternalLink, Youtube,
  GraduationCap, FileCode, PlayCircle,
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
  category: "Skill Gap" | "Strength" | "Behavioral" | "Situational";
  question: string;
  suggestedAnswer: string;
  tip: string;
};

const CATEGORY_META: Record<FaqItem["category"], { color: string; icon: React.ReactNode }> = {
  "Skill Gap":  { color: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",      icon: <Brain className="h-3 w-3" /> },
  "Strength":   { color: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300", icon: <Star className="h-3 w-3" /> },
  "Behavioral": { color: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",   icon: <Layers className="h-3 w-3" /> },
  "Situational":{ color: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300", icon: <Lightbulb className="h-3 w-3" /> },
};

export default function Skills() {
  const [selectedResume, setSelectedResume] = useState<string>("");
  const [selectedJob, setSelectedJob]       = useState<string>("");
  const [faqs, setFaqs]                     = useState<FaqItem[]>([]);
  const [faqLoading, setFaqLoading]         = useState(false);
  const [faqError, setFaqError]             = useState("");
  const [expandedIdx, setExpandedIdx]       = useState<number | null>(null);
  const [copied, setCopied]                 = useState(false);
  const [copiedFaq, setCopiedFaq]           = useState(false);

  const [skillResources, setSkillResources]   = useState<SkillResources[]>([]);
  const [resourcesLoading, setResourcesLoading] = useState(false);
  const [resourcesError, setResourcesError]   = useState("");
  const [expandedSkill, setExpandedSkill]     = useState<string | null>(null);

  const { data: resumes } = useListResumes();
  const { data: jobs }    = useListJobs();
  const analyzeGaps       = useAnalyzeSkillGaps();
  const analysis          = analyzeGaps.data;

  const selectedJobObj = jobs?.find(j => j.id === Number(selectedJob));

  function handleAnalyze() {
    if (selectedResume && selectedJob) {
      setFaqs([]);
      setFaqError("");
      setSkillResources([]);
      setResourcesError("");
      analyzeGaps.mutate({ data: { resumeId: Number(selectedResume), jobId: Number(selectedJob) } });
    }
  }

  async function handleGetResources() {
    if (!analysis?.missingSkills?.length) return;
    setResourcesLoading(true);
    setResourcesError("");
    try {
      const res = await fetch(`${API}/api/ai/skill-resources`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ skills: analysis.missingSkills }),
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
    try {
      const res = await fetch("/api/ai/interview-faq", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missingSkills:   analysis.missingSkills,
          currentSkills:   analysis.currentSkills,
          requiredSkills:  analysis.requiredSkills,
          recommendations: analysis.recommendations,
          jobTitle:        selectedJobObj?.title ?? "the role",
          company:         selectedJobObj?.company ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate FAQ");
      setFaqs(data.faqs ?? []);
      setExpandedIdx(null);
    } catch (e: unknown) {
      setFaqError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setFaqLoading(false);
    }
  }

  function formatAnalysisText(): string {
    if (!analysis) return "";
    const job  = selectedJobObj ? `${selectedJobObj.title} — ${selectedJobObj.company}` : "Selected Job";
    const resume = resumes?.find(r => r.id === Number(selectedResume))?.title ?? "Selected Resume";
    const lines: string[] = [
      "SKILL GAP ANALYSIS REPORT",
      `Generated: ${new Date().toLocaleDateString()}`,
      `Resume:    ${resume}`,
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
    if (!faqs.length) return "";
    const job = selectedJobObj ? `${selectedJobObj.title} — ${selectedJobObj.company}` : "Selected Job";
    const lines = [
      "INTERVIEW PREPARATION FAQ",
      `Role: ${job}`,
      `Generated: ${new Date().toLocaleDateString()}`,
      "",
      "─────────────────────────────────────────",
      "",
    ];
    faqs.forEach((f, i) => {
      lines.push(`Q${i + 1} [${f.category}]: ${f.question}`, "",
        "SUGGESTED ANSWER:", f.suggestedAnswer, "",
        `TIP: ${f.tip}`, "",
        "─────────────────────────────────────────", "");
    });
    return lines.join("\n");
  }

  function copyText(text: string, setCopiedFn: (v: boolean) => void) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedFn(true);
      setTimeout(() => setCopiedFn(false), 2000);
    });
  }

  function downloadWord(content: string, filename: string) {
    const title = filename;
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${title}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.6;white-space:pre-wrap}</style>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
</head><body>${content.replace(/\n/g, "<br>")}</body></html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/msword" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `${filename.replace(/\s+/g, "_")}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function downloadPDF(content: string, title: string) {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
  body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.7;max-width:780px;margin:0 auto;padding:32px;white-space:pre-wrap;color:#111}
  h1{font-size:14pt;margin-bottom:2px}p.sub{color:#555;font-size:9pt;margin:0 0 20px}
  @media print{@page{margin:20mm}body{padding:0}}
</style></head>
<body><h1>${title}</h1><p class="sub">Generated by JobstuffsAI · ${new Date().toLocaleDateString()}</p>
${content.replace(/\n/g, "<br>")}</body></html>`;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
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
          <CardDescription>Select a resume and a target job to see how well your skills match</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="grid gap-2">
              <Label>Resume</Label>
              <Select value={selectedResume} onValueChange={setSelectedResume}>
                <SelectTrigger data-testid="select-resume"><SelectValue placeholder="Choose a resume" /></SelectTrigger>
                <SelectContent>
                  {resumes?.map(r => <SelectItem key={r.id} value={String(r.id)}>{r.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Target Job</Label>
              <Select value={selectedJob} onValueChange={setSelectedJob}>
                <SelectTrigger data-testid="select-job"><SelectValue placeholder="Choose a job" /></SelectTrigger>
                <SelectContent>
                  {jobs?.map(j => <SelectItem key={j.id} value={String(j.id)}>{j.title} — {j.company}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button
                onClick={handleAnalyze}
                disabled={!selectedResume || !selectedJob || analyzeGaps.isPending}
                className="w-full"
                data-testid="button-analyze"
              >
                {analyzeGaps.isPending ? "Analyzing…" : "Analyze Skills"}
                <Wand2 className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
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
                  {skillResources.length === 0 && (
                    <Button onClick={handleGetResources} disabled={resourcesLoading} variant="outline" size="sm" className="gap-2">
                      {resourcesLoading
                        ? <><Wand2 className="h-3.5 w-3.5 animate-spin" />Finding resources…</>
                        : <><BookOpen className="h-3.5 w-3.5" />Get Learning Resources</>
                      }
                    </Button>
                  )}
                  {skillResources.length > 0 && (
                    <Button onClick={handleGetResources} disabled={resourcesLoading} variant="ghost" size="sm" className="gap-2 text-muted-foreground">
                      <Wand2 className="h-3.5 w-3.5" />Refresh Resources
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
                        {resourcesLoading && <span className="ml-auto text-xs text-muted-foreground animate-pulse">Loading…</span>}
                      </div>
                    ))}
                    {!resourcesLoading && (
                      <p className="text-xs text-muted-foreground pt-1 text-center">
                        Click <strong>Get Learning Resources</strong> to get curated tutorials, courses, and docs for each missing skill.
                      </p>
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
                                  item.type === "video" ? <Youtube className="h-3.5 w-3.5" /> :
                                  item.type === "course" ? <GraduationCap className="h-3.5 w-3.5" /> :
                                  item.type === "documentation" ? <FileCode className="h-3.5 w-3.5" /> :
                                  item.type === "practice" ? <PlayCircle className="h-3.5 w-3.5" /> :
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
                    AI-generated Q&amp;As tailored to your exact skill gaps and strengths for this role
                  </CardDescription>
                </div>
                {faqs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="ghost" size="sm" className="gap-1.5 h-8"
                      onClick={() => copyText(formatFaqText(), setCopiedFaq)}>
                      {copiedFaq ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedFaq ? "Copied!" : "Copy FAQ"}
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
              {faqs.length === 0 && !faqLoading && (
                <div className="text-center py-6 space-y-3">
                  <MessageSquareText className="h-10 w-10 mx-auto text-muted-foreground opacity-30" />
                  <p className="text-sm text-muted-foreground">
                    Generate a personalized interview prep guide based on your skill gaps and strengths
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
                  <p className="text-sm text-muted-foreground">Crafting your interview prep guide…</p>
                </div>
              )}

              {faqs.length > 0 && !faqLoading && (
                <div className="space-y-3">
                  {/* Legend */}
                  <div className="flex flex-wrap gap-2 pb-2 border-b">
                    {(Object.keys(CATEGORY_META) as FaqItem["category"][]).map(cat => (
                      <span key={cat} className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${CATEGORY_META[cat].color}`}>
                        {CATEGORY_META[cat].icon}{cat}
                      </span>
                    ))}
                  </div>

                  {faqs.map((faq, i) => {
                    const meta = CATEGORY_META[faq.category] ?? CATEGORY_META["Behavioral"];
                    const isOpen = expandedIdx === i;
                    return (
                      <div key={i} className="border rounded-lg overflow-hidden">
                        <button
                          className="w-full text-left p-4 flex items-start gap-3 hover:bg-muted/40 transition-colors"
                          onClick={() => setExpandedIdx(isOpen ? null : i)}
                        >
                          <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full shrink-0 mt-0.5 ${meta.color}`}>
                            {meta.icon}{faq.category}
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
                      Regenerate FAQ
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!analysis && !analyzeGaps.isPending && (
        <Card className="p-12 text-center">
          <div className="text-muted-foreground space-y-2">
            <Wand2 className="h-12 w-12 mx-auto opacity-20" />
            <p className="text-lg font-medium">Select a resume and job to analyze</p>
            <p className="text-sm">We'll show you how well your skills match the job requirements</p>
          </div>
        </Card>
      )}
    </div>
  );
}
