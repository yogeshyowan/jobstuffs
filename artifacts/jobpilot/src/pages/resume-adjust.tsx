import { useState, useRef, useCallback } from "react";
import {
  Wand2, Upload, File, CheckCircle2, Download, Copy, Check, Sparkles, ArrowLeft,
  ThumbsUp, ThumbsDown, RotateCcw, Eye, EyeOff, ChevronDown, ChevronUp, Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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

function downloadPDF(content: string) {
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Resume</title>
<style>
  body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.6;max-width:780px;margin:0 auto;padding:32px;white-space:pre-wrap;color:#111}
  @media print{@page{margin:20mm}body{padding:0}}
</style></head>
<body>${content.replace(/\n/g, "<br>")}</body></html>`;
  const win = window.open("", "_blank");
  if (!win) return;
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
</head><body>${content.replace(/\n/g, "<br>")}</body></html>`;
  const blob = new Blob(["\ufeff", html], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "Resume.doc";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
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

function ChangeCard({
  change,
  accepted,
  onAccept,
  onReject,
}: {
  change: ProposedChange;
  accepted: boolean | null;
  onAccept: () => void;
  onReject: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [showBefore, setShowBefore] = useState(false);

  const borderClass =
    accepted === true
      ? "border-green-400 dark:border-green-600 bg-green-50/40 dark:bg-green-950/20"
      : accepted === false
      ? "border-red-300 dark:border-red-800 bg-red-50/20 dark:bg-red-950/10 opacity-60"
      : "border-border";

  return (
    <div className={`border rounded-xl overflow-hidden transition-all ${borderClass}`}>
      {/* Header row */}
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-[10px] shrink-0">{change.section}</Badge>
            {accepted === true && <Badge className="bg-green-500 text-white text-[10px] shrink-0">✓ Accepted</Badge>}
            {accepted === false && <Badge variant="destructive" className="text-[10px] shrink-0">✗ Rejected</Badge>}
            {accepted === null && <Badge variant="secondary" className="text-[10px] shrink-0">Pending review</Badge>}
          </div>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{change.reason}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button size="sm" variant={accepted === true ? "default" : "outline"}
            className={`h-8 px-3 gap-1.5 text-xs ${accepted === true ? "bg-green-500 hover:bg-green-600 border-green-500" : "hover:border-green-400 hover:text-green-600"}`}
            onClick={onAccept}>
            <ThumbsUp className="h-3.5 w-3.5" />
            Accept
          </Button>
          <Button size="sm" variant={accepted === false ? "destructive" : "outline"}
            className={`h-8 px-3 gap-1.5 text-xs ${accepted === false ? "" : "hover:border-red-400 hover:text-red-600"}`}
            onClick={onReject}>
            <ThumbsDown className="h-3.5 w-3.5" />
            Reject
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setExpanded(e => !e)}>
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Expanded diff */}
      {expanded && (
        <div className="border-t px-4 pb-4 pt-3 space-y-3">
          {/* Reason */}
          <div className="flex items-start gap-2 text-xs text-primary bg-primary/5 border border-primary/10 rounded-lg px-3 py-2">
            <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>{change.reason}</span>
          </div>

          {/* Before / After toggle */}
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

          <div className={`rounded-lg px-3 py-2.5 text-sm font-mono leading-relaxed whitespace-pre-wrap text-sm ${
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

export default function ResumeAdjust() {
  const [resumeText, setResumeText]           = useState("");
  const [jdText, setJdText]                   = useState("");
  const [resumeFile, setResumeFile]           = useState<File | null>(null);
  const [jdFile, setJdFile]                   = useState<File | null>(null);
  const [extractingResume, setExtractingResume] = useState(false);
  const [extractingJd, setExtractingJd]       = useState(false);
  const [isLoading, setIsLoading]             = useState(false);
  const [result, setResult]                   = useState<TailorResult | null>(null);
  const [acceptedIds, setAcceptedIds]         = useState<Map<number, boolean>>(new Map());
  const [finalText, setFinalText]             = useState<string | null>(null);
  const [copied, setCopied]                   = useState(false);
  const [showFinal, setShowFinal]             = useState(false);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const jdInputRef     = useRef<HTMLInputElement>(null);

  async function extractFile(file: File, setLoading: (v: boolean) => void, setText: (v: string) => void) {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: fd });
      const data = await res.json() as { text?: string; error?: string };
      if (!res.ok || !data.text) { toast.error(data.error ?? "Failed to extract text"); return; }
      setText(data.text);
      toast.success("Text extracted — review and click Adjust Resume");
    } catch { toast.error("Failed to extract file"); }
    finally { setLoading(false); }
  }

  const onResumeDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) { setResumeFile(file); extractFile(file, setExtractingResume, setResumeText); }
  }, []);

  const onJdDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) { setJdFile(file); extractFile(file, setExtractingJd, setJdText); }
  }, []);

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
        body: JSON.stringify({ resumeText, jobDescription: jdText, jobTitle: "Target Position" }),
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
    const built = applyAcceptedChanges(
      result.originalText ?? resumeText,
      result.tailoredText,
      result.proposedChanges,
      acceptedSet,
    );
    setFinalText(built);
    setShowFinal(true);
    toast.success("Final resume built from your selected changes");
  }

  function handleCopy() {
    const text = finalText ?? result?.tailoredText ?? "";
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const canAdjust = resumeText.trim().length > 0 && jdText.trim().length > 0;
  const pendingCount = result ? result.proposedChanges.filter(c => !acceptedIds.has(c.id)).length : 0;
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
            <p className="text-sm text-muted-foreground">AI proposes changes → you Accept or Reject each one → download your final resume</p>
          </div>
        </div>
      </div>

      {/* Inputs */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Your Resume</CardTitle>
            <CardDescription>Upload a file or paste your resume text</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div
              className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-colors"
              onDragOver={(e) => e.preventDefault()}
              onDrop={onResumeDrop}
              onClick={() => resumeInputRef.current?.click()}
            >
              <input ref={resumeInputRef} type="file" accept=".pdf,.docx,.doc,.txt" className="hidden"
                onChange={(e) => { const file = e.target.files?.[0]; if (file) { setResumeFile(file); extractFile(file, setExtractingResume, setResumeText); } }} />
              {resumeFile ? (
                <div className="flex items-center justify-center gap-2 text-sm text-primary">
                  <File className="h-4 w-4" /> <span className="font-medium truncate max-w-[180px]">{resumeFile.name}</span>
                  {extractingResume && <span className="text-xs text-muted-foreground ml-1">Extracting…</span>}
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload className="h-6 w-6 mx-auto text-muted-foreground/50" />
                  <p className="text-xs text-muted-foreground">Drop PDF/DOCX/TXT or click to browse</p>
                </div>
              )}
            </div>
            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">or paste below</span></div>
            </div>
            <Textarea placeholder="Paste your resume text here…" value={resumeText} onChange={(e) => setResumeText(e.target.value)} className="min-h-[180px] text-sm font-mono resize-none" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Job Description</CardTitle>
            <CardDescription>Upload a file or paste the JD text</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div
              className="border-2 border-dashed rounded-lg p-4 text-center cursor-pointer hover:border-primary/40 hover:bg-primary/5 transition-colors"
              onDragOver={(e) => e.preventDefault()}
              onDrop={onJdDrop}
              onClick={() => jdInputRef.current?.click()}
            >
              <input ref={jdInputRef} type="file" accept=".pdf,.docx,.doc,.txt" className="hidden"
                onChange={(e) => { const file = e.target.files?.[0]; if (file) { setJdFile(file); extractFile(file, setExtractingJd, setJdText); } }} />
              {jdFile ? (
                <div className="flex items-center justify-center gap-2 text-sm text-primary">
                  <File className="h-4 w-4" /> <span className="font-medium truncate max-w-[180px]">{jdFile.name}</span>
                  {extractingJd && <span className="text-xs text-muted-foreground ml-1">Extracting…</span>}
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload className="h-6 w-6 mx-auto text-muted-foreground/50" />
                  <p className="text-xs text-muted-foreground">Drop PDF/DOCX/TXT or click to browse</p>
                </div>
              )}
            </div>
            <div className="relative">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t" /></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">or paste below</span></div>
            </div>
            <Textarea placeholder="Paste the job description here…" value={jdText} onChange={(e) => setJdText(e.target.value)} className="min-h-[180px] text-sm resize-none" />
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
          {/* Summary bar */}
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
                    Review each one and click Accept or Reject, then build your final resume.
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

          {/* Individual changes */}
          <div className="space-y-3">
            {result.proposedChanges.map((change) => (
              <ChangeCard
                key={change.id}
                change={change}
                accepted={acceptedIds.has(change.id) ? (acceptedIds.get(change.id) ?? null) : null}
                onAccept={() => setChangeDecision(change.id, true)}
                onReject={() => setChangeDecision(change.id, false)}
              />
            ))}
          </div>

          {/* Build final */}
          <div className="flex justify-center gap-3 pt-2">
            <Button variant="outline" onClick={() => { setResult(null); setResumeText(""); setJdText(""); setResumeFile(null); setJdFile(null); }} className="gap-2">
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
                  <CardDescription>Review and edit before downloading</CardDescription>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1.5">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => downloadWord(finalText)} className="gap-1.5">
                    <Download className="h-3.5 w-3.5" /> Word
                  </Button>
                  <Button size="sm" onClick={() => downloadPDF(finalText)} className="gap-1.5">
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Textarea value={finalText} onChange={(e) => setFinalText(e.target.value)} className="min-h-[400px] text-sm font-mono resize-y" />
              <p className="text-xs text-muted-foreground mt-2">You can edit the text above before downloading.</p>
            </CardContent>
          </Card>

          <div className="flex justify-center gap-3 pt-2">
            <Button variant="outline" onClick={() => { setResult(null); setFinalText(null); setShowFinal(false); setResumeText(""); setJdText(""); setResumeFile(null); setJdFile(null); }} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Start Over
            </Button>
            <Button onClick={() => downloadWord(finalText)} variant="outline" className="gap-2">
              <Download className="h-4 w-4" /> Download Word
            </Button>
            <Button onClick={() => downloadPDF(finalText)} className="gap-2">
              <Download className="h-4 w-4" /> Download PDF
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
              Add your resume and job description above, then click <strong>Adjust Resume with AI</strong>.
              <br />
              AI will propose specific changes — you <strong>Accept</strong> or <strong>Reject</strong> each one before building your final resume.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
