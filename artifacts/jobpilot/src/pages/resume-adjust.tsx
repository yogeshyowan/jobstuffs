import { useState, useRef, useCallback } from "react";
import {
  Wand2, Upload, File, CheckCircle2, Download, Copy, Check, Sparkles, ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface TailorResult {
  tailoredText: string;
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

export default function ResumeAdjust() {
  const [resumeText, setResumeText]         = useState("");
  const [jdText, setJdText]                 = useState("");
  const [resumeFile, setResumeFile]         = useState<File | null>(null);
  const [jdFile, setJdFile]                 = useState<File | null>(null);
  const [extractingResume, setExtractingResume] = useState(false);
  const [extractingJd, setExtractingJd]     = useState(false);
  const [isLoading, setIsLoading]           = useState(false);
  const [result, setResult]                 = useState<TailorResult | null>(null);
  const [copied, setCopied]                 = useState(false);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const jdInputRef     = useRef<HTMLInputElement>(null);

  async function extractFile(file: File, setLoading: (v: boolean) => void, setText: (v: string) => void) {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: fd });
      const data = await res.json() as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        toast.error(data.error ?? "Failed to extract text");
        return;
      }
      setText(data.text);
      toast.success("Text extracted — review and click Adjust Resume");
    } catch {
      toast.error("Failed to extract file");
    } finally {
      setLoading(false);
    }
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
    try {
      const res = await fetch(`${API}/api/ai/tailor-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, jobDescription: jdText, jobTitle: "Target Position" }),
      });
      const data = await res.json() as TailorResult & { error?: string };
      if (!res.ok) { toast.error(data.error ?? "Adjustment failed"); return; }
      setResult(data);
      toast.success("Resume adjusted successfully!");
    } catch {
      toast.error("Failed to adjust resume");
    } finally {
      setIsLoading(false);
    }
  }

  function handleCopy() {
    if (!result) return;
    navigator.clipboard.writeText(result.tailoredText).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const canAdjust = resumeText.trim().length > 0 && jdText.trim().length > 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-sm">
            <Wand2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">ResumeAdjustAI</h1>
            <p className="text-sm text-muted-foreground">Upload your resume + job description → AI tailors your resume to the role → download as PDF or Word</p>
          </div>
        </div>
      </div>

      {/* Inputs */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Resume */}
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
              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) { setResumeFile(file); extractFile(file, setExtractingResume, setResumeText); }
                }}
              />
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
            <Textarea
              placeholder="Paste your resume text here…"
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              className="min-h-[180px] text-sm font-mono resize-none"
            />
          </CardContent>
        </Card>

        {/* JD */}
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
              <input
                ref={jdInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) { setJdFile(file); extractFile(file, setExtractingJd, setJdText); }
                }}
              />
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
            <Textarea
              placeholder="Paste the job description here…"
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              className="min-h-[180px] text-sm resize-none"
            />
          </CardContent>
        </Card>
      </div>

      {/* Action */}
      <div className="flex justify-center">
        <Button
          onClick={handleAdjust}
          disabled={!canAdjust || isLoading}
          size="lg"
          className="gap-2 px-8"
        >
          <Wand2 className="h-4 w-4" />
          {isLoading ? "Adjusting Resume…" : "Adjust Resume with AI"}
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
              <p className="font-semibold">Adjusting your resume…</p>
              <p className="text-sm text-muted-foreground mt-1">AI is rewriting your resume to match the job description. This takes 15–30 seconds.</p>
            </div>
            <div className="flex justify-center gap-1.5 flex-wrap">
              {["Analysing JD requirements", "Mapping your skills", "Rewriting sections", "Optimising for ATS"].map((s, i) => (
                <span key={i} className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground">{s}</span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Result */}
      {result && !isLoading && (
        <div className="space-y-4">
          {/* Changes made */}
          {result.changes && result.changes.length > 0 && (
            <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" /> Key Changes Made
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5">
                  {result.changes.map((c, i) => (
                    <li key={i} className="text-sm flex items-start gap-2">
                      <span className="text-emerald-500 mt-0.5 shrink-0">✓</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Tailored resume */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Tailored Resume</CardTitle>
                  <CardDescription>AI-adjusted version ready to download</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1.5">
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => downloadWord(result.tailoredText)} className="gap-1.5">
                    <Download className="h-3.5 w-3.5" /> Word
                  </Button>
                  <Button size="sm" onClick={() => downloadPDF(result.tailoredText)} className="gap-1.5">
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Textarea
                value={result.tailoredText}
                onChange={(e) => setResult({ ...result, tailoredText: e.target.value })}
                className="min-h-[400px] text-sm font-mono resize-y"
              />
              <p className="text-xs text-muted-foreground mt-2">You can edit the text above before downloading.</p>
            </CardContent>
          </Card>

          <div className="flex justify-center gap-3 pt-2">
            <Button variant="outline" onClick={() => { setResult(null); setResumeText(""); setJdText(""); setResumeFile(null); setJdFile(null); }} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Start Over
            </Button>
            <Button onClick={() => downloadWord(result.tailoredText)} variant="outline" className="gap-2">
              <Download className="h-4 w-4" /> Download Word
            </Button>
            <Button onClick={() => downloadPDF(result.tailoredText)} className="gap-2">
              <Download className="h-4 w-4" /> Download PDF
            </Button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {!result && !isLoading && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center">
            <Wand2 className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">Add your resume and job description above, then click <strong>Adjust Resume with AI</strong> to get a tailored version.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
