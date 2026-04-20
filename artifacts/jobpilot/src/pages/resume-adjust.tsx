import { useState, useRef, useCallback, useEffect } from "react";
import {
  Wand2, Upload, File, CheckCircle2, Download, Copy, Check, Sparkles, ArrowLeft,
  ThumbsUp, ThumbsDown, RotateCcw, ChevronDown, ChevronUp, Info,
  Search, MapPin, Briefcase, RefreshCw, Loader2, Link, X, ExternalLink,
  FileText, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ResumeInput } from "@/components/resume-input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ProposedChange {
  id: number;
  section: string;
  before: string;
  after: string;
  reason: string;
}

interface TailorResult {
  tailoredText: string;
  originalText: string;
  proposedChanges: ProposedChange[];
  changes: string[];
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

type JdMode = "paste" | "upload" | "url";

function downloadPDF(content: string) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Resume</title>
<style>
  body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.6;max-width:780px;margin:0 auto;padding:32px;white-space:pre-wrap;color:#111}
  @media print{@page{margin:20mm}body{padding:0}}
</style></head>
<body>${content.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}</body></html>`;
  const win = window.open("", "_blank");
  if (!win) { toast.error("Popup blocked — allow popups to download PDF"); return; }
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => { win.print(); }, 400);
}

function downloadWord(content: string) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Resume</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.6;white-space:pre-wrap}</style>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
</head><body>${content.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\n/g,"<br>")}</body></html>`;
  const blob = new Blob(["\ufeff", html], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "Resume.doc";
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

function downloadCSV(content: string) {
  const lines = content.split("\n");
  let currentSection = "General";
  const rows: string[][] = [["Section", "Content"]];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const isHeader =
      trimmed === trimmed.toUpperCase() &&
      trimmed.length > 2 &&
      trimmed.length < 60 &&
      !trimmed.includes("@") &&
      !trimmed.match(/^\d/) &&
      !/[a-z]/.test(trimmed);
    if (isHeader) {
      currentSection = trimmed;
    } else {
      rows.push([currentSection, trimmed]);
    }
  }
  const csv = rows
    .map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "Resume.csv";
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

function applyAcceptedChanges(original: string, full: string, changes: ProposedChange[], accepted: Set<number>): string {
  if (accepted.size === 0) return original;
  if (accepted.size === changes.length) return full;
  let text = original;
  for (const change of changes) {
    if (!accepted.has(change.id)) continue;
    if (change.before && change.after && text.includes(change.before)) {
      text = text.replace(change.before, change.after);
    }
  }
  return text;
}

function DownloadButtons({ content, filename = "Resume" }: { content: string; filename?: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(content).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="ghost" size="sm" onClick={copy} className="gap-1.5">
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? "Copied!" : "Copy"}
      </Button>
      <Button variant="outline" size="sm" onClick={() => downloadWord(content)} className="gap-1.5">
        <Download className="h-3.5 w-3.5" /> Word
      </Button>
      <Button variant="outline" size="sm" onClick={() => downloadPDF(content)} className="gap-1.5">
        <Download className="h-3.5 w-3.5" /> PDF
      </Button>
      <Button variant="outline" size="sm" onClick={() => downloadCSV(content)} className="gap-1.5">
        <Download className="h-3.5 w-3.5" /> CSV
      </Button>
    </div>
  );
}

function ChangeCard({
  change, accepted, onAccept, onReject,
}: {
  change: ProposedChange; accepted: boolean | null; onAccept: () => void; onReject: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [showBefore, setShowBefore] = useState(false);
  const borderClass =
    accepted === true  ? "border-green-400 dark:border-green-600 bg-green-50/40 dark:bg-green-950/20"
    : accepted === false ? "border-red-300 dark:border-red-800 bg-red-50/20 dark:bg-red-950/10 opacity-60"
    : "border-border";
  return (
    <div className={`border rounded-xl overflow-hidden transition-all ${borderClass}`}>
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-[10px] shrink-0">{change.section}</Badge>
            {accepted === true  && <Badge className="bg-green-500 text-white text-[10px] shrink-0">✓ Accepted</Badge>}
            {accepted === false && <Badge variant="destructive" className="text-[10px] shrink-0">✗ Rejected</Badge>}
            {accepted === null  && <Badge variant="secondary" className="text-[10px] shrink-0">Pending review</Badge>}
          </div>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{change.reason}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button size="sm" variant={accepted === true ? "default" : "outline"}
            className={`h-8 px-3 gap-1.5 text-xs ${accepted === true ? "bg-green-500 hover:bg-green-600 border-green-500" : "hover:border-green-400 hover:text-green-600"}`}
            onClick={onAccept}>
            <ThumbsUp className="h-3.5 w-3.5" /> Accept
          </Button>
          <Button size="sm" variant={accepted === false ? "destructive" : "outline"}
            className={`h-8 px-3 gap-1.5 text-xs ${accepted === false ? "" : "hover:border-red-400 hover:text-red-600"}`}
            onClick={onReject}>
            <ThumbsDown className="h-3.5 w-3.5" /> Reject
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setExpanded(e => !e)}>
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>
      {expanded && (
        <div className="border-t px-4 pb-4 pt-3 space-y-3">
          <div className="flex items-start gap-2 text-xs text-primary bg-primary/5 border border-primary/10 rounded-lg px-3 py-2">
            <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>{change.reason}</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowBefore(false)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${!showBefore ? "bg-green-500 text-white" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
              After (proposed)
            </button>
            <button onClick={() => setShowBefore(true)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${showBefore ? "bg-muted text-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>
              Before (original)
            </button>
          </div>
          <div className={`rounded-lg px-3 py-2.5 text-sm font-mono leading-relaxed whitespace-pre-wrap ${
            showBefore
              ? "bg-red-50 dark:bg-red-950/20 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-900"
              : "bg-green-50 dark:bg-green-950/20 text-green-800 dark:text-green-200 border border-green-200 dark:border-green-900"
          }`}>
            {showBefore ? (change.before || "(no original text captured)") : change.after}
          </div>
        </div>
      )}
    </div>
  );
}

function FindJobsPanel({
  resumeText,
  onSelectJd,
  selectedJobTitle,
}: {
  resumeText: string;
  onSelectJd: (job: CachedJob) => void;
  selectedJobTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [jobs, setJobs] = useState<CachedJob[]>([]);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [expandedJob, setExpandedJob] = useState<string | number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("findJobsAI_results");
      if (raw) setJobs(JSON.parse(raw));
    } catch {}
  }, []);

  async function handleSearch(auto = false) {
    if (searching) return;
    setSearching(true);
    try {
      const res = await fetch(`${API}/api/ai/search-jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: auto ? "" : query, location: auto ? "" : location, resumeText, limit: 12 }),
      });
      const data = await res.json() as { jobs?: CachedJob[]; error?: string };
      if (res.ok && (data.jobs ?? []).length > 0) {
        setJobs(data.jobs!);
        try { localStorage.setItem("findJobsAI_results", JSON.stringify(data.jobs!.slice(0, 30))); } catch {}
        toast.success(`Found ${data.jobs!.length} matching jobs`);
      } else {
        toast.info("No jobs found — try a different search");
      }
    } catch { toast.error("Job search failed"); }
    finally { setSearching(false); }
  }

  return (
    <Card className="border-primary/20 bg-primary/5 dark:bg-primary/10">
      <CardContent className="py-0">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center justify-between py-4 text-left"
        >
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-primary/15 flex items-center justify-center">
              <Search className="h-4 w-4 text-primary" />
            </div>
            <div>
              <span className="font-semibold text-sm">FindJobsAI — Find a Job &amp; Auto-fill JD</span>
              {selectedJobTitle && (
                <Badge variant="secondary" className="ml-2 text-[10px]">
                  <Check className="h-2.5 w-2.5 mr-1" />
                  {selectedJobTitle}
                </Badge>
              )}
            </div>
          </div>
          {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </button>

        {open && (
          <div className="pb-4 space-y-4 border-t pt-4">
            <div className="flex gap-2 flex-wrap">
              <Input
                placeholder="Job title or keywords…"
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="flex-1 min-w-[160px] h-9 text-sm"
                onKeyDown={e => e.key === "Enter" && handleSearch()}
              />
              <Input
                placeholder="Location (optional)"
                value={location}
                onChange={e => setLocation(e.target.value)}
                className="w-40 h-9 text-sm"
              />
              <Button size="sm" onClick={() => handleSearch()} disabled={searching} className="gap-1.5 h-9">
                {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
                Search
              </Button>
              {resumeText && (
                <Button size="sm" variant="outline" onClick={() => handleSearch(true)} disabled={searching} className="gap-1.5 h-9">
                  <RefreshCw className="h-3.5 w-3.5" />
                  AI Match
                </Button>
              )}
            </div>

            {jobs.length === 0 && !searching && (
              <div className="text-center py-6 text-muted-foreground text-sm">
                <Search className="h-8 w-8 mx-auto mb-2 opacity-20" />
                {resumeText
                  ? <p>Click <strong>AI Match</strong> to find jobs based on your resume, or search manually above.</p>
                  : <p>Add your resume first, then click <strong>AI Match</strong> to find relevant jobs.</p>}
              </div>
            )}

            {searching && (
              <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching for matching jobs…
              </div>
            )}

            {jobs.length > 0 && !searching && (
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {jobs.map((job) => {
                  const isExpanded = expandedJob === job.id;
                  return (
                    <div key={job.id} className="border rounded-lg bg-card overflow-hidden">
                      <button
                        onClick={() => setExpandedJob(isExpanded ? null : job.id)}
                        className="w-full text-left p-3 hover:bg-muted/40 transition-colors"
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm truncate">{job.title}</div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 flex-wrap">
                              {job.company && <span className="flex items-center gap-1"><Briefcase className="h-3 w-3" />{job.company}</span>}
                              {job.location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>}
                              {job.source && <Badge variant="outline" className="text-[10px] h-4 px-1">{job.source}</Badge>}
                              {job.matchScore != null && (
                                <Badge className="text-[10px] h-4 px-1 bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 border-0">
                                  {job.matchScore}% match
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                          </div>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="border-t px-3 pb-3 pt-2 space-y-2 bg-muted/20">
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-5">
                            {job.description?.slice(0, 500) || "No description available."}
                            {(job.description?.length ?? 0) > 500 ? "…" : ""}
                          </p>
                          {job.tags?.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {job.tags.slice(0, 8).map(tag => (
                                <Badge key={tag} variant="secondary" className="text-[10px] h-4 px-1.5">{tag}</Badge>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-2 pt-1">
                            <Button
                              size="sm"
                              onClick={() => { onSelectJd(job); setOpen(false); toast.success(`JD filled from: ${job.title} at ${job.company}`); }}
                              className="gap-1.5 h-7 text-xs"
                            >
                              <Check className="h-3 w-3" /> Use this JD
                            </Button>
                            {job.url && (
                              <Button size="sm" variant="outline" asChild className="gap-1.5 h-7 text-xs">
                                <a href={job.url} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="h-3 w-3" /> View Job
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function ResumeAdjust() {
  const [resumeText, setResumeText]             = useState("");
  const [jdText, setJdText]                     = useState("");
  const [jdMode, setJdMode]                     = useState<JdMode>("paste");
  const [jdFile, setJdFile]                     = useState<File | null>(null);
  const [jdUrl, setJdUrl]                       = useState("");
  const [fetchingUrl, setFetchingUrl]           = useState(false);
  const [extractingJd, setExtractingJd]         = useState(false);
  const [selectedJobTitle, setSelectedJobTitle] = useState("");
  const [isLoading, setIsLoading]               = useState(false);
  const [result, setResult]                     = useState<TailorResult | null>(null);
  const [acceptedIds, setAcceptedIds]           = useState<Map<number, boolean>>(new Map());
  const [finalText, setFinalText]               = useState<string | null>(null);
  const [showFinal, setShowFinal]               = useState(false);
  const jdInputRef = useRef<HTMLInputElement>(null);

  async function extractFile(file: File, setLoading: (v: boolean) => void, setText: (v: string) => void) {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: fd });
      const data = await res.json() as { text?: string; error?: string };
      if (!res.ok || !data.text) { toast.error(data.error ?? "Failed to extract text"); return; }
      setText(data.text);
      toast.success("Text extracted successfully");
    } catch { toast.error("Failed to extract file"); }
    finally { setLoading(false); }
  }

  const onJdDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) { setJdFile(file); extractFile(file, setExtractingJd, setJdText); }
  }, []);

  async function handleFetchUrl() {
    if (!jdUrl.trim()) { toast.error("Enter a URL first"); return; }
    setFetchingUrl(true);
    try {
      const res = await fetch(`${API}/api/ai/fetch-url-text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: jdUrl }),
      });
      const data = await res.json() as { text?: string; error?: string };
      if (!res.ok || !data.text) throw new Error(data.error ?? "Failed to fetch URL");
      setJdText(data.text);
      toast.success("Job description fetched from URL");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to fetch URL");
    } finally {
      setFetchingUrl(false);
    }
  }

  function handleSelectJob(job: CachedJob) {
    setJdText(job.description ?? "");
    setSelectedJobTitle(`${job.title}${job.company ? ` at ${job.company}` : ""}`);
    setJdMode("paste");
  }

  async function handleAdjust() {
    if (!resumeText.trim()) { toast.error("Please add your resume first"); return; }
    if (!jdText.trim())     { toast.error("Please add the job description first"); return; }
    setIsLoading(true);
    setResult(null);
    setFinalText(null);
    setAcceptedIds(new Map());
    setShowFinal(false);
    try {
      const res = await fetch(`${API}/api/ai/tailor-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription: jdText, jobTitle: selectedJobTitle || "Target Position" }),
      });
      const data = await res.json() as TailorResult & { error?: string };
      if (!res.ok) { toast.error(data.error ?? "Adjustment failed"); return; }
      setResult(data);
      toast.success(`AI proposed ${data.proposedChanges?.length ?? 0} changes — review each one below`);
    } catch { toast.error("Failed to adjust resume"); }
    finally { setIsLoading(false); }
  }

  function setChangeDecision(id: number, accepted: boolean) {
    setAcceptedIds(prev => new Map(prev).set(id, accepted));
  }

  function acceptAll() {
    if (!result) return;
    const m = new Map<number, boolean>();
    result.proposedChanges.forEach(c => m.set(c.id, true));
    setAcceptedIds(m);
  }

  function rejectAll() {
    if (!result) return;
    const m = new Map<number, boolean>();
    result.proposedChanges.forEach(c => m.set(c.id, false));
    setAcceptedIds(m);
  }

  function buildFinalResume() {
    if (!result) return;
    const acceptedSet = new Set<number>();
    acceptedIds.forEach((v, k) => { if (v) acceptedSet.add(k); });
    const built = applyAcceptedChanges(result.originalText ?? resumeText, result.tailoredText, result.proposedChanges, acceptedSet);
    setFinalText(built);
    setShowFinal(true);
    toast.success("Final resume built from your selected changes");
  }

  function startOver() {
    setResult(null); setFinalText(null); setShowFinal(false);
    setResumeText(""); setJdText(""); setJdFile(null);
    setSelectedJobTitle(""); setJdUrl("");
  }

  const canAdjust = resumeText.trim().length > 0 && jdText.trim().length > 0;
  const pendingCount  = result ? result.proposedChanges.filter(c => !acceptedIds.has(c.id)).length : 0;
  const acceptedCount = result ? result.proposedChanges.filter(c => acceptedIds.get(c.id) === true).length : 0;
  const rejectedCount = result ? result.proposedChanges.filter(c => acceptedIds.get(c.id) === false).length : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-sm">
            <Wand2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">ResumeAdjustAI</h1>
            <p className="text-sm text-muted-foreground">AI proposes changes → you Accept or Reject each one → download in PDF, Word, or CSV</p>
          </div>
        </div>
      </div>

      {/* FindJobsAI panel */}
      <FindJobsPanel
        resumeText={resumeText}
        onSelectJd={handleSelectJob}
        selectedJobTitle={selectedJobTitle}
      />

      {/* Inputs */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Resume */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Your Resume</CardTitle>
            <CardDescription>Upload a file or paste your resume text</CardDescription>
          </CardHeader>
          <CardContent>
            <ResumeInput value={resumeText} onChange={setResumeText} rows={10} required />
          </CardContent>
        </Card>

        {/* Job Description */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <CardTitle className="text-base">Job Description</CardTitle>
                <CardDescription>
                  {selectedJobTitle
                    ? <span className="text-primary font-medium flex items-center gap-1"><Check className="h-3 w-3" />From FindJobsAI: {selectedJobTitle}</span>
                    : "Upload, paste, or fetch from a URL"}
                </CardDescription>
              </div>
              {selectedJobTitle && (
                <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => { setSelectedJobTitle(""); setJdText(""); }}>
                  <X className="h-3 w-3" /> Clear
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* Mode tabs */}
            <div className="flex gap-0 border rounded-lg overflow-hidden w-fit">
              {([
                { key: "paste",  label: "Paste",  icon: FileText },
                { key: "upload", label: "Upload", icon: Upload },
                { key: "url",    label: "URL / Google Drive", icon: Link },
              ] as { key: JdMode; label: string; icon: React.ElementType }[]).map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setJdMode(key)}
                  className={`px-3 py-1.5 text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    jdMode === key ? "bg-primary text-primary-foreground" : "bg-background hover:bg-muted text-muted-foreground"
                  } ${key !== "paste" ? "border-l" : ""}`}
                >
                  <Icon className="h-3 w-3" />
                  {label}
                </button>
              ))}
            </div>

            {/* Paste mode */}
            {jdMode === "paste" && (
              <Textarea
                placeholder="Paste the job description here…"
                value={jdText}
                onChange={e => setJdText(e.target.value)}
                className="min-h-[220px] text-sm resize-none"
              />
            )}

            {/* Upload mode */}
            {jdMode === "upload" && (
              <div
                className="border-2 border-dashed rounded-lg p-5 text-center cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-colors"
                onDragOver={e => e.preventDefault()}
                onDrop={onJdDrop}
                onClick={() => jdInputRef.current?.click()}
              >
                <input ref={jdInputRef} type="file" accept=".pdf,.docx,.doc,.txt" className="hidden"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) { setJdFile(file); extractFile(file, setExtractingJd, setJdText); }
                  }}
                />
                {jdFile ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-center gap-2 text-sm text-primary">
                      <File className="h-4 w-4" />
                      <span className="font-medium truncate max-w-[220px]">{jdFile.name}</span>
                    </div>
                    {extractingJd
                      ? <p className="text-xs text-muted-foreground">Extracting text…</p>
                      : jdText
                        ? <p className="text-xs text-green-600 flex items-center justify-center gap-1"><Check className="h-3 w-3" />Text extracted</p>
                        : null}
                  </div>
                ) : (
                  <div className="space-y-1">
                    <Upload className="h-7 w-7 mx-auto text-muted-foreground/50" />
                    <p className="text-xs text-muted-foreground">Drop PDF / DOCX / TXT or click to browse</p>
                  </div>
                )}
              </div>
            )}

            {/* URL mode */}
            {jdMode === "url" && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="https://docs.google.com/document/d/… or job page URL"
                    value={jdUrl}
                    onChange={e => setJdUrl(e.target.value)}
                    className="flex-1 text-sm"
                    onKeyDown={e => e.key === "Enter" && handleFetchUrl()}
                  />
                  <Button onClick={handleFetchUrl} disabled={fetchingUrl || !jdUrl.trim()} size="sm" className="gap-1.5 shrink-0">
                    {fetchingUrl ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    Fetch
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Works with Google Docs (set sharing to "Anyone with link can view"), plain-text URLs, and most public job pages.
                </p>
                {jdText && (
                  <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                    <Check className="h-3 w-3 inline mr-1 text-green-600" />
                    {jdText.length} characters fetched — switch to Paste tab to review
                  </div>
                )}
              </div>
            )}

            {/* Char count */}
            {jdText && (
              <p className="text-xs text-muted-foreground text-right">{jdText.length} chars</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-center">
        <Button onClick={handleAdjust} disabled={!canAdjust || isLoading} size="lg" className="gap-2 px-8">
          <Wand2 className="h-4 w-4" />
          {isLoading ? "AI is analysing…" : "Adjust Resume with AI"}
        </Button>
      </div>

      {/* Loading */}
      {isLoading && (
        <Card className="border-emerald-200 dark:border-emerald-800">
          <CardContent className="py-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center mx-auto">
              <Sparkles className="h-7 w-7 text-emerald-600 animate-pulse" />
            </div>
            <div>
              <p className="font-semibold">Analysing your resume against the JD…</p>
              <p className="text-sm text-muted-foreground mt-1">AI is identifying specific changes and building proposals. This takes 20–40 seconds.</p>
            </div>
            <div className="flex justify-center gap-1.5 flex-wrap">
              {["Reading JD requirements", "Mapping your skills", "Proposing changes", "Building review list"].map((s, i) => (
                <span key={i} className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground">{s}</span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Review proposed changes */}
      {result && !isLoading && !showFinal && (
        <div className="space-y-5">
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="space-y-1">
                  <h2 className="font-bold flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    Review Proposed Changes
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    AI proposed <strong>{result.proposedChanges.length}</strong> changes.
                    Review each one, then build your final resume.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-3 text-sm">
                    <span className="flex items-center gap-1 text-green-600 font-medium"><ThumbsUp className="h-3.5 w-3.5" />{acceptedCount}</span>
                    <span className="flex items-center gap-1 text-red-500 font-medium"><ThumbsDown className="h-3.5 w-3.5" />{rejectedCount}</span>
                    {pendingCount > 0 && <span className="text-muted-foreground text-xs">{pendingCount} pending</span>}
                  </div>
                  <Button variant="outline" size="sm" onClick={acceptAll} className="gap-1.5 text-green-600 border-green-300 hover:bg-green-50 dark:hover:bg-green-950/20">
                    <ThumbsUp className="h-3.5 w-3.5" /> Accept All
                  </Button>
                  <Button variant="outline" size="sm" onClick={rejectAll} className="gap-1.5 text-red-500 border-red-300 hover:bg-red-50 dark:hover:bg-red-950/20">
                    <ThumbsDown className="h-3.5 w-3.5" /> Reject All
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {result.proposedChanges.map(change => (
              <ChangeCard
                key={change.id}
                change={change}
                accepted={acceptedIds.has(change.id) ? (acceptedIds.get(change.id) ?? null) : null}
                onAccept={() => setChangeDecision(change.id, true)}
                onReject={() => setChangeDecision(change.id, false)}
              />
            ))}
          </div>

          <div className="flex justify-center gap-3 pt-2">
            <Button variant="outline" onClick={startOver} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Start Over
            </Button>
            <Button onClick={buildFinalResume} size="lg" className="gap-2 px-8"
              disabled={result.proposedChanges.length > 0 && acceptedIds.size === 0}>
              <CheckCircle2 className="h-4 w-4" />
              Build Final Resume
              {acceptedCount > 0 && <Badge variant="secondary" className="ml-1">{acceptedCount} accepted</Badge>}
            </Button>
          </div>
        </div>
      )}

      {/* Final resume */}
      {showFinal && finalText !== null && (
        <div className="space-y-4">
          <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/10">
            <CardContent className="py-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  <div>
                    <p className="font-semibold">Your Final Resume is Ready</p>
                    <p className="text-xs text-muted-foreground">{acceptedCount} change{acceptedCount !== 1 ? "s" : ""} applied · {rejectedCount} rejected</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setShowFinal(false)} className="gap-1.5 text-muted-foreground">
                  <RotateCcw className="h-3.5 w-3.5" /> Back to Review
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <CardTitle className="text-base">Tailored Resume</CardTitle>
                  <CardDescription>Review and edit before downloading — no watermarks</CardDescription>
                </div>
                <DownloadButtons content={finalText} />
              </div>
            </CardHeader>
            <CardContent>
              <Textarea value={finalText} onChange={e => setFinalText(e.target.value)} className="min-h-[400px] text-sm font-mono resize-y" />
              <p className="text-xs text-muted-foreground mt-2">You can edit the text above before downloading.</p>
            </CardContent>
          </Card>

          <div className="flex justify-center gap-3 pt-2 flex-wrap">
            <Button variant="outline" onClick={startOver} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Start Over
            </Button>
            <Button onClick={() => downloadWord(finalText)} variant="outline" className="gap-2">
              <Download className="h-4 w-4" /> Download Word
            </Button>
            <Button onClick={() => downloadPDF(finalText)} variant="outline" className="gap-2">
              <Download className="h-4 w-4" /> Download PDF
            </Button>
            <Button onClick={() => downloadCSV(finalText)} className="gap-2">
              <Download className="h-4 w-4" /> Download CSV
            </Button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!result && !isLoading && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-3">
            <Wand2 className="h-10 w-10 mx-auto text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Add your resume and job description above, then click <strong>Adjust Resume with AI</strong>.<br />
              AI will propose specific changes — you <strong>Accept</strong> or <strong>Reject</strong> each one, then download in <strong>PDF, Word, or CSV</strong>.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
