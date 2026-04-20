import { useState, useRef, useCallback, useEffect } from "react";
import {
  Sparkles, Upload, Search, ChevronRight, ExternalLink, Briefcase,
  MapPin, Clock, CheckCircle2, AlertCircle, Wand2, RefreshCw,
  FileText, Building2, ArrowLeft, Copy, Check, File, Download, User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ParsedResume {
  fullName?: string;
  email?: string;
  phone?: string;
  location?: string;
  currentTitle?: string;
  summary?: string;
  skills?: string[];
  primaryRole?: string;
  yearsOfExperience?: number | null;
  education?: Array<{ degree: string; institution: string; year?: string | null }>;
  experience?: Array<{ title: string; company: string; duration: string; description: string }>;
  searchKeywords?: string[];
}

interface Job {
  id: string | number;
  url: string;
  title: string;
  company: string;
  location: string;
  jobType: string;
  tags: string[];
  salary?: string | null;
  postedAt: string;
  description: string;
  source: string;
  logo?: string | null;
  matchScore?: number;
  matchReason?: string;
}

interface SearchLinks {
  linkedin: string;
  naukri: string;
  indeed: string;
}

interface TailorResult {
  tailoredText: string;
  changes: string[];
}

type Step = "upload" | "parsed" | "jobs" | "tailor" | "cover-letter";

function timeAgo(dateStr: string) {
  const d = new Date(dateStr);
  const diffMs = Date.now() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "1 day ago";
  return `${diffDays} days ago`;
}

export default function AISearchPage() {
  const [step, setStep] = useState<Step>("upload");
  const [inputMode, setInputMode] = useState<"paste" | "upload" | "keywords">("upload");
  const [resumeText, setResumeText] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedResume | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [searchLinks, setSearchLinks] = useState<SearchLinks | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [hasLocation, setHasLocation] = useState(false);
  const [isRemoteOnly, setIsRemoteOnly] = useState(false);
  const [hasRapidApiKey, setHasRapidApiKey] = useState<boolean | null>(null);
  const [aiSearchQuery, setAiSearchQuery] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [resumeChoice, setResumeChoice] = useState<"same" | "tailor" | null>(null);
  const [tailorPrompt, setTailorPrompt] = useState("");
  const [isTailoring, setIsTailoring] = useState(false);
  const [tailored, setTailored] = useState<TailorResult | null>(null);
  const [coverLetter, setCoverLetter] = useState<string | null>(null);
  const [isGeneratingCover, setIsGeneratingCover] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCover, setCopiedCover] = useState(false);

  // Autofill Profile integration
  const [autofillProfileLoaded, setAutofillProfileLoaded] = useState(false);
  const [autofillProfileName, setAutofillProfileName] = useState("");
  const [autofillResumeText, setAutofillResumeText] = useState("");

  const TOKEN_KEY = "jobstuffs_token";
  useEffect(() => {
    const tk = localStorage.getItem(TOKEN_KEY);
    if (!tk) return;
    fetch(`${API}/api/autofill/profile`, { headers: { Authorization: `Bearer ${tk}` } })
      .then(r => r.json())
      .then((data: {
        autofillProfile?: { currentTitle?: string; city?: string; state?: string };
        user?: { name?: string };
        resume?: { content?: string; summary?: string; skills?: string; experience?: string };
      }) => {
        const p = data.autofillProfile ?? {};
        // Pre-fill search query and location
        if (p.currentTitle && !searchQuery) setSearchQuery(p.currentTitle);
        const loc = [p.city, p.state].filter(Boolean).join(", ");
        if (loc && !searchLocation) setSearchLocation(loc);
        // Store resume for "use profile" option
        if (data.resume?.content) {
          setAutofillResumeText(data.resume.content);
        } else if (data.resume) {
          const parts = [data.resume.summary, data.resume.experience, data.resume.skills].filter(Boolean);
          if (parts.length) setAutofillResumeText(parts.join("\n\n"));
        }
        if (p.currentTitle || loc || data.resume) {
          setAutofillProfileLoaded(true);
          setAutofillProfileName(data.user?.name ?? "");
        }
      })
      .catch(() => {});
  }, []);

  function useAutofillResume() {
    if (!autofillResumeText) { toast.error("No resume found in your Autofill Profile — please upload one"); return; }
    setResumeText(autofillResumeText);
    parseResumeText(autofillResumeText);
  }

  function resetFlow() {
    setStep("upload");
    setUploadedFile(null);
    setResumeText("");
    setParsed(null);
    setJobs([]);
    setSearchLinks(null);
    setUsedFallback(false);
    setHasLocation(false);
    setIsRemoteOnly(false);
    setHasRapidApiKey(null);
    setAiSearchQuery(null);
    setSelectedJob(null);
    setResumeChoice(null);
    setTailored(null);
    setCoverLetter(null);
    setSearchQuery("");
    setSearchLocation("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  const handleFileDrop = useCallback((file: File) => {
    const allowed = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword", "text/plain"];
    if (!allowed.includes(file.type)) {
      toast.error("Only PDF, DOCX, DOC, and TXT files are supported");
      return;
    }
    setUploadedFile(file);
  }, []);

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileDrop(file);
  };

  async function handleUploadAndParse() {
    if (!uploadedFile) { toast.error("Please select a file first"); return; }
    setIsExtracting(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadedFile);
      const res = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: formData });
      const data = await res.json() as { text?: string; error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? "Extraction failed");
      setResumeText(data.text ?? "");
      await parseResumeText(data.text ?? "");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to read file");
    } finally {
      setIsExtracting(false);
    }
  }

  async function parseResumeText(text: string) {
    setIsParsing(true);
    try {
      const res = await fetch(`${API}/api/ai/parse-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json() as ParsedResume & { error?: string };
      if (data.error) throw new Error(data.error);
      setParsed(data);
      setSearchQuery(data.primaryRole ?? data.currentTitle ?? "");
      setSearchLocation(data.location ?? "");
      setStep("parsed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to parse resume");
    } finally {
      setIsParsing(false);
    }
  }

  async function handleParseResume() {
    if (resumeText.trim().length < 20) {
      toast.error("Please paste your resume text first");
      return;
    }
    await parseResumeText(resumeText);
  }

  async function handleSearchJobs() {
    const q = searchQuery.trim() || parsed?.primaryRole || "";
    if (!q) {
      toast.error("Please enter a job role to search");
      return;
    }
    if (!searchLocation.trim()) {
      toast.error("Please enter a location (e.g. Bangalore, Mumbai, Chennai)");
      return;
    }
    setIsSearching(true);
    try {
      const res = await fetch(`${API}/api/ai/search-jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, location: searchLocation.trim(), resumeText, limit: 20 }),
      });
      const data = await res.json() as { jobs: Job[]; searchLinks: SearchLinks; usedFallback?: boolean; hasLocation?: boolean; isRemoteOnly?: boolean; hasRapidApiKey?: boolean; aiSearchQuery?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Search failed");
        return;
      }
      setJobs(data.jobs);
      try { localStorage.setItem("findJobsAI_results", JSON.stringify(data.jobs.slice(0, 30))); } catch {}
      setSearchLinks(data.searchLinks);
      setUsedFallback(data.usedFallback ?? false);
      setHasLocation(data.hasLocation ?? false);
      setIsRemoteOnly(data.isRemoteOnly ?? false);
      setHasRapidApiKey(data.hasRapidApiKey ?? false);
      setAiSearchQuery(data.aiSearchQuery ?? null);
      setStep("jobs");
    } catch {
      toast.error("Failed to search jobs");
    } finally {
      setIsSearching(false);
    }
  }

  async function handleTailorResume() {
    if (!selectedJob) return;
    setIsTailoring(true);
    try {
      const res = await fetch(`${API}/api/ai/tailor-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          jobTitle: selectedJob.title,
          jobDescription: selectedJob.description,
          prompt: tailorPrompt || undefined,
        }),
      });
      const data = await res.json() as TailorResult;
      setTailored(data);
    } catch {
      toast.error("Failed to tailor resume");
    } finally {
      setIsTailoring(false);
    }
  }

  async function handleGenerateCoverLetter() {
    if (!selectedJob) return;
    setIsGeneratingCover(true);
    try {
      const res = await fetch(`${API}/api/ai/generate-cover-letter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText: tailored?.tailoredText ?? resumeText,
          jobTitle: selectedJob.title,
          company: selectedJob.company,
          jobDescription: selectedJob.description,
        }),
      });
      const data = await res.json() as { coverLetter: string };
      setCoverLetter(data.coverLetter);
    } catch {
      toast.error("Failed to generate cover letter");
    } finally {
      setIsGeneratingCover(false);
    }
  }

  function handleJobSelect(job: Job) {
    setSelectedJob(job);
    setResumeChoice(null);
    setTailored(null);
    setCoverLetter(null);
    setTailorPrompt("");
    setStep("tailor");
  }

  function copyText(text: string, setCopiedFn: (v: boolean) => void) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedFn(true);
      setTimeout(() => setCopiedFn(false), 2000);
    });
  }

  function downloadPDF(content: string, filename: string) {
    const jobTitle = selectedJob?.title ?? "Job";
    const company = selectedJob?.company ?? "";
    const header = `${filename} — ${jobTitle}${company ? ` at ${company}` : ""}`;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${header}</title>
<style>
  body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.6;max-width:780px;margin:0 auto;padding:32px;white-space:pre-wrap;color:#111}
  h1{font-size:13pt;margin-bottom:4px;color:#1a1a1a}p.sub{color:#555;font-size:9pt;margin:0 0 20px}hr{border:none;border-top:1px solid #ddd;margin:16px 0}
  @media print{@page{margin:20mm}body{padding:0}}
</style></head>
<body><h1>${header}</h1><p class="sub">Generated by JobstuffsAI · ${new Date().toLocaleDateString()}</p><hr>${content.replace(/\n/g, "<br>")}</body></html>`;
    const win = window.open("", "_blank");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 400);
  }

  function downloadWord(content: string, filename: string) {
    const jobTitle = selectedJob?.title ?? "Job";
    const company = selectedJob?.company ?? "";
    const header = `${filename} — ${jobTitle}${company ? ` at ${company}` : ""}`;
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${header}</title>
<style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.6;white-space:pre-wrap}</style>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
</head><body>
<h1 style="font-size:13pt;margin-bottom:4px">${header}</h1>
<p style="color:#555;font-size:9pt;margin:0 0 20px">Generated by JobstuffsAI · ${new Date().toLocaleDateString()}</p>
<hr style="border:none;border-top:1px solid #ccc;margin:12px 0">
${content.replace(/\n/g, "<br>")}
</body></html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename.replace(/\s+/g, "_")}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        {step !== "upload" && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (step === "parsed") setStep("upload");
              else if (step === "jobs") setStep(parsed ? "parsed" : "upload");
              else if (step === "tailor") setStep("jobs");
            }}
            title="Go back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-primary" />
            AI Job Search
          </h1>
          <p className="text-muted-foreground text-sm">
            Upload your resume → find matching jobs → apply with a tailored resume
          </p>
        </div>
        {step !== "upload" && (
          <Button variant="outline" size="sm" onClick={resetFlow} className="shrink-0 text-xs gap-1.5">
            <Upload className="h-3.5 w-3.5" />
            Re-upload Resume
          </Button>
        )}
      </div>

      {/* Progress Steps */}
      <div className="flex items-center gap-2 text-sm">
        {[
          { id: "upload", label: "Resume" },
          { id: "parsed", label: "Profile" },
          { id: "jobs", label: "Jobs" },
          { id: "tailor", label: "Apply" },
        ].map((s, i, arr) => (
          <div key={s.id} className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                step === s.id
                  ? "bg-primary text-primary-foreground"
                  : ["upload", "parsed", "jobs", "tailor"].indexOf(step) > i
                  ? "bg-primary/20 text-primary"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {["upload", "parsed", "jobs", "tailor"].indexOf(step) > i ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <span>{i + 1}</span>
              )}
              {s.label}
            </div>
            {i < arr.length - 1 && <ChevronRight className="h-3 w-3 text-muted-foreground" />}
          </div>
        ))}
      </div>

      {/* Step 1: Upload Resume */}
      {step === "upload" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Add Your Resume
            </CardTitle>
            <CardDescription>
              Upload your resume file or paste the text — AI will extract your skills, role, and experience.
            </CardDescription>
          </CardHeader>

          {/* Autofill Profile banner */}
          {autofillProfileLoaded && (
            <div className="mx-6 mb-2 -mt-1 flex items-start gap-2.5 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2">
              <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-green-700 dark:text-green-300">
                  <strong>Autofill Profile detected{autofillProfileName ? ` for ${autofillProfileName}` : ""}</strong>
                  {" — "}job title and location pre-filled from your profile.
                  {autofillResumeText && " Your saved resume is ready to use."}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {autofillResumeText && (
                  <Button size="sm" variant="outline" onClick={useAutofillResume}
                    className="h-7 text-xs gap-1 border-green-400 text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900/30">
                    <User className="h-3 w-3" />
                    Use Profile Resume
                  </Button>
                )}
                <a href="/autofill-profile" className="text-xs text-green-700 dark:text-green-400 underline">Edit</a>
              </div>
            </div>
          )}

          <CardContent className="space-y-4">
            {/* Mode toggle */}
            <div className="flex rounded-lg border overflow-hidden w-fit">
              <button
                className={`px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors ${inputMode === "upload" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
                onClick={() => setInputMode("upload")}
              >
                <Upload className="h-4 w-4" />
                Upload File
              </button>
              <button
                className={`px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors ${inputMode === "paste" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
                onClick={() => setInputMode("paste")}
              >
                <FileText className="h-4 w-4" />
                Paste Text
              </button>
              <button
                className={`px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors ${inputMode === "keywords" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
                onClick={() => setInputMode("keywords")}
              >
                <Search className="h-4 w-4" />
                Quick Search
              </button>
            </div>

            {inputMode === "upload" && (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileDrop(file);
                  }}
                />
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => !uploadedFile && fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-10 text-center transition-all cursor-pointer ${
                    isDragging
                      ? "border-primary bg-primary/10"
                      : uploadedFile
                      ? "border-green-400 bg-green-50 dark:bg-green-950/20"
                      : "border-muted-foreground/30 hover:border-primary hover:bg-primary/5"
                  }`}
                >
                  {uploadedFile ? (
                    <div className="space-y-2">
                      <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center mx-auto">
                        <File className="h-6 w-6 text-green-600" />
                      </div>
                      <p className="font-semibold text-green-700 dark:text-green-400">{uploadedFile.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(uploadedFile.size / 1024).toFixed(1)} KB · {uploadedFile.type.includes("pdf") ? "PDF" : uploadedFile.type.includes("word") ? "DOCX" : "TXT"}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => { e.stopPropagation(); setUploadedFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                        className="text-xs"
                      >
                        Choose different file
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                        <Upload className="h-7 w-7 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-base">Drop your resume here</p>
                        <p className="text-sm text-muted-foreground mt-1">or click to browse files</p>
                      </div>
                      <p className="text-xs text-muted-foreground">PDF, DOCX, DOC, TXT · Max 10MB</p>
                    </div>
                  )}
                </div>

                <Button
                  onClick={handleUploadAndParse}
                  disabled={!uploadedFile || isExtracting || isParsing}
                  className="w-full gap-2"
                >
                  {isExtracting ? (
                    <><RefreshCw className="h-4 w-4 animate-spin" /> Reading file...</>
                  ) : isParsing ? (
                    <><RefreshCw className="h-4 w-4 animate-spin" /> AI is analyzing your resume...</>
                  ) : (
                    <><Sparkles className="h-4 w-4" /> Upload & Analyze with AI</>
                  )}
                </Button>
              </div>
            )}

            {inputMode === "paste" && (
              <div className="space-y-3">
                <Textarea
                  placeholder="Paste your full resume here...

Example:
John Smith
Software Engineer | john@email.com | San Francisco, CA

SUMMARY
5+ years building scalable web applications...

EXPERIENCE
Senior Software Engineer - Google (2021-Present)
• Led development of...

SKILLS
React, TypeScript, Node.js, Python, AWS..."
                  className="min-h-[320px] font-mono text-sm"
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                />
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {resumeText.length} characters
                  </p>
                  <Button
                    onClick={handleParseResume}
                    disabled={isParsing || resumeText.trim().length < 20}
                    className="gap-2"
                  >
                    {isParsing ? (
                      <><RefreshCw className="h-4 w-4 animate-spin" /> Analyzing Resume...</>
                    ) : (
                      <><Sparkles className="h-4 w-4" /> Parse with AI</>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {inputMode === "keywords" && (
              <div className="space-y-5">
                <div className="rounded-lg bg-muted/40 border px-4 py-3 text-sm text-muted-foreground flex items-start gap-2">
                  <Search className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>Skip the resume — just enter a job role or keywords and a location to instantly search for matching jobs. No AI scoring without a resume, but all live results are shown.</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Role / Keywords *</label>
                    <Input
                      placeholder="e.g. Senior React Developer, Data Scientist"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearchJobs()}
                    />
                    <p className="text-xs text-muted-foreground">Job title, tech stack, or skill keywords</p>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> Location *
                    </label>
                    <Input
                      placeholder="e.g. Bangalore, Mumbai, Hyderabad"
                      value={searchLocation}
                      onChange={(e) => setSearchLocation(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSearchJobs()}
                    />
                    <p className="text-xs text-muted-foreground">City, state, or country</p>
                  </div>
                </div>
                <Button
                  onClick={handleSearchJobs}
                  disabled={isSearching || !searchQuery.trim() || !searchLocation.trim()}
                  className="gap-2 w-full sm:w-auto"
                >
                  {isSearching ? (
                    <><RefreshCw className="h-4 w-4 animate-spin" />Searching…</>
                  ) : (
                    <><Search className="h-4 w-4" />Search Jobs</>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 2: Parsed Profile */}
      {step === "parsed" && parsed && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-500" />
                Resume Parsed Successfully
              </CardTitle>
              <CardDescription>
                Here's what AI extracted from your resume. You can adjust the search below.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Name</p>
                  <p className="text-sm font-medium">{parsed.fullName || "—"}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Current Role</p>
                  <p className="text-sm font-medium">{parsed.currentTitle || "—"}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Experience</p>
                  <p className="text-sm font-medium">
                    {parsed.yearsOfExperience ? `${parsed.yearsOfExperience} years` : "—"}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Location</p>
                  <p className="text-sm font-medium">{parsed.location || "Not specified"}</p>
                </div>
              </div>

              {parsed.skills && parsed.skills.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Extracted Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {parsed.skills.map((skill) => (
                      <Badge key={skill} variant="secondary" className="text-xs">{skill}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {parsed.summary && (
                <div className="space-y-1 p-3 bg-muted/50 rounded-md">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Summary</p>
                  <p className="text-sm">{parsed.summary}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Search className="h-5 w-5 text-primary" />
                Search Jobs
              </CardTitle>
              <CardDescription>
                Pre-filled from your resume. Adjust if needed — we'll find jobs posted in the last 2 weeks.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Job Role / Title</label>
                  <Input
                    placeholder="e.g. Software Engineer, Product Manager"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Location (optional)</label>
                  <Input
                    placeholder="e.g. Remote, San Francisco, India"
                    value={searchLocation}
                    onChange={(e) => setSearchLocation(e.target.value)}
                  />
                </div>
              </div>
              <Button onClick={handleSearchJobs} disabled={isSearching} className="w-full gap-2">
                {isSearching ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Searching jobs posted in last 2 weeks...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Find Matching Jobs (Last 2 Weeks)
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step 3: Job Listings */}
      {step === "jobs" && (
        <div className="space-y-4">
          {/* RapidAPI key missing banner */}
          {hasRapidApiKey === false && (
            <Card className="border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/30">
              <CardContent className="py-4">
                <div className="flex gap-3">
                  <Sparkles className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-blue-800 dark:text-blue-300">
                      Add a free RapidAPI key to search LinkedIn &amp; Indeed directly
                    </p>
                    <p className="text-xs text-blue-700 dark:text-blue-400">
                      Connect <strong>JSearch via RapidAPI</strong> (free — 500 requests/month) to get real LinkedIn, Indeed &amp; Glassdoor listings filtered by your location and posting date.
                    </p>
                    <ol className="text-xs text-blue-700 dark:text-blue-400 list-decimal ml-4 space-y-0.5 mt-1">
                      <li>Go to <a href="https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch" target="_blank" rel="noopener noreferrer" className="underline font-medium">rapidapi.com → JSearch</a> and subscribe to the free tier</li>
                      <li>Copy your <strong>X-RapidAPI-Key</strong> from the dashboard</li>
                      <li>Add it as a secret named <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">RAPIDAPI_KEY</code> in this project's Secrets panel</li>
                    </ol>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Search again bar */}
          <Card className="p-4">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                placeholder="Job role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1"
              />
              <Input
                placeholder="Location..."
                value={searchLocation}
                onChange={(e) => setSearchLocation(e.target.value)}
                className="flex-1"
              />
              <Button onClick={handleSearchJobs} disabled={isSearching} className="gap-2 shrink-0">
                {isSearching ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Search
              </Button>
            </div>
          </Card>

          {/* Platform deep-links — always show so users can also search directly */}
          {searchLinks && (
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="py-3">
                <p className="text-sm font-medium mb-2 flex items-center gap-1.5">
                  <ExternalLink className="h-4 w-4 text-primary" />
                  Also search directly on job platforms (2-week filter pre-applied):
                </p>
                <div className="flex flex-wrap gap-2">
                  <a href={searchLinks.linkedin} target="_blank" rel="noopener noreferrer">
                    <Badge variant="outline" className="cursor-pointer hover:bg-primary/10 gap-1.5 py-1 px-3">
                      <span className="text-[#0077B5] font-bold">in</span>LinkedIn Jobs<ExternalLink className="h-3 w-3" />
                    </Badge>
                  </a>
                  <a href={searchLinks.naukri} target="_blank" rel="noopener noreferrer">
                    <Badge variant="outline" className="cursor-pointer hover:bg-primary/10 gap-1.5 py-1 px-3">
                      <span className="text-[#ef4444] font-bold">N</span>Naukri<ExternalLink className="h-3 w-3" />
                    </Badge>
                  </a>
                  <a href={searchLinks.indeed} target="_blank" rel="noopener noreferrer">
                    <Badge variant="outline" className="cursor-pointer hover:bg-primary/10 gap-1.5 py-1 px-3">
                      <span className="text-[#2557a7] font-bold">i</span>Indeed<ExternalLink className="h-3 w-3" />
                    </Badge>
                  </a>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Jobs count */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{jobs.length}</span> jobs found
              {usedFallback ? " (last 30 days — expanded from 2 weeks)" : " from the last 2 weeks"}
            </p>
            {jobs.length > 0 && <p className="text-xs text-muted-foreground">Click any job to apply with AI assistance</p>}
          </div>

          {aiSearchQuery && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2 border">
              <Sparkles className="h-3 w-3 text-primary shrink-0" />
              <span>AI matched jobs based on your full resume skills &amp; experience — results sorted by how well they fit you. Example query: <span className="font-medium text-foreground">"{aiSearchQuery}"</span></span>
            </div>
          )}

          {jobs.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center space-y-3">
                <AlertCircle className="h-10 w-10 text-muted-foreground mx-auto" />
                <div>
                  <p className="font-medium">No matching jobs found</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    JSearch didn't return results for this role in {searchLocation} right now. Use the LinkedIn, Naukri, or Indeed buttons above — they search location-specific roles directly and have the freshest listings.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {jobs.map((job) => (
                <Card key={job.id} className="hover:border-primary/40 transition-colors cursor-pointer group" onClick={() => handleJobSelect(job)}>
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm truncate group-hover:text-primary transition-colors">
                          {job.title}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-0.5">
                          <Building2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">{job.company}</span>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1 text-xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {timeAgo(job.postedAt)}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-3">
                      <Badge variant="outline" className="text-[10px] gap-1 py-0">
                        <MapPin className="h-2.5 w-2.5" />
                        {job.location}
                      </Badge>
                      {job.jobType && (
                        <Badge variant="outline" className="text-[10px] py-0">{job.jobType}</Badge>
                      )}
                      {job.salary && (
                        <Badge variant="secondary" className="text-[10px] py-0">{job.salary}</Badge>
                      )}
                      {job.matchScore !== undefined && (
                        <Badge
                          className={`text-[10px] py-0 font-semibold ${
                            job.matchScore >= 75
                              ? "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 border-green-300 dark:border-green-700"
                              : job.matchScore >= 50
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                              : "bg-muted text-muted-foreground"
                          }`}
                          variant="outline"
                        >
                          {job.matchScore}% match
                        </Badge>
                      )}
                    </div>

                    {job.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {job.tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="text-[10px] bg-muted px-1.5 py-0.5 rounded-sm text-muted-foreground">{tag}</span>
                        ))}
                      </div>
                    )}

                    <p className="text-xs text-muted-foreground line-clamp-2">{job.description}</p>
                    {job.matchReason && (
                      <p className="text-[10px] text-muted-foreground/70 mt-1 italic line-clamp-1">{job.matchReason}</p>
                    )}

                    <div className="mt-3 flex items-center justify-between">
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        View posting <ExternalLink className="h-3 w-3" />
                      </a>
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1.5 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        <Sparkles className="h-3 w-3" />
                        Apply with AI
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Step 4: Apply - Resume Choice */}
      {step === "tailor" && selectedJob && (
        <div className="space-y-4">
          <Card className="border-primary/30">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Briefcase className="h-5 w-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{selectedJob.title}</h3>
                  <p className="text-sm text-muted-foreground">{selectedJob.company} · {selectedJob.location}</p>
                  <p className="text-xs text-muted-foreground mt-1">{timeAgo(selectedJob.postedAt)}</p>
                </div>
                <a href={selectedJob.url} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="gap-1.5 shrink-0">
                    View Job <ExternalLink className="h-3 w-3" />
                  </Button>
                </a>
              </div>
            </CardContent>
          </Card>

          {!resumeChoice && (
            <Card>
              <CardHeader>
                <CardTitle>Do you need to modify your resume?</CardTitle>
                <CardDescription>
                  AI will analyze the job description against your resume and decide the best approach.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  className="border rounded-xl p-5 text-left hover:border-primary hover:bg-primary/5 transition-all group"
                  onClick={() => setResumeChoice("same")}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-9 h-9 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                    </div>
                    <span className="font-semibold text-sm">Use Same Resume</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Apply with your current resume as-is. Good when your resume already matches the role well.
                  </p>
                </button>

                <button
                  className="border rounded-xl p-5 text-left hover:border-primary hover:bg-primary/5 transition-all group"
                  onClick={() => setResumeChoice("tailor")}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Wand2 className="h-5 w-5 text-primary" />
                    </div>
                    <span className="font-semibold text-sm">Tailor with AI</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    AI rewrites your resume to perfectly match this job's requirements and keywords.
                  </p>
                </button>
              </CardContent>
            </Card>
          )}

          {resumeChoice === "same" && (
            <Card>
              <CardContent className="py-6 text-center space-y-4">
                <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
                <div>
                  <h3 className="font-semibold text-lg">Ready to Apply!</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Your current resume will be used. Click below to open the job application.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <a href={selectedJob.url} target="_blank" rel="noopener noreferrer">
                    <Button className="gap-2">
                      Apply Now <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={() => {
                      setIsGeneratingCover(false);
                      setCoverLetter(null);
                      handleGenerateCoverLetter();
                    }}
                    disabled={isGeneratingCover}
                  >
                    {isGeneratingCover ? (
                      <><RefreshCw className="h-4 w-4 animate-spin" /> Generating...</>
                    ) : (
                      <><FileText className="h-4 w-4" /> Generate Cover Letter</>
                    )}
                  </Button>
                  <Button variant="ghost" onClick={() => setResumeChoice(null)}>
                    Change choice
                  </Button>
                </div>

                {coverLetter && (
                  <Card className="text-left mt-4">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" />
                          Cover Letter
                        </CardTitle>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 h-8"
                            onClick={() => copyText(coverLetter, setCopiedCover)}
                          >
                            {copiedCover ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copiedCover ? "Copied!" : "Copy"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 h-8"
                            onClick={() => downloadWord(coverLetter, "Cover_Letter")}
                          >
                            <Download className="h-3 w-3" />
                            Word
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 h-8"
                            onClick={() => downloadPDF(coverLetter, "Cover Letter")}
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <pre className="text-sm whitespace-pre-wrap font-sans">{coverLetter}</pre>
                    </CardContent>
                  </Card>
                )}
              </CardContent>
            </Card>
          )}

          {resumeChoice === "tailor" && (
            <div className="space-y-4">
              {!tailored ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Wand2 className="h-5 w-5 text-primary" />
                      Tailor Resume with AI
                    </CardTitle>
                    <CardDescription>
                      AI will rewrite your resume to match this job's requirements. Add any specific instructions below (optional).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-3 bg-muted/50 rounded-md">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">Job Requirements Preview</p>
                      <p className="text-sm">{selectedJob.description.slice(0, 300)}...</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-sm font-medium">Additional Instructions (optional)</label>
                      <Textarea
                        placeholder="e.g. Emphasize my leadership experience, Add more focus on Python skills, Make it more senior-level..."
                        value={tailorPrompt}
                        onChange={(e) => setTailorPrompt(e.target.value)}
                        className="min-h-[80px]"
                      />
                    </div>

                    <div className="flex gap-3">
                      <Button
                        onClick={handleTailorResume}
                        disabled={isTailoring}
                        className="flex-1 gap-2"
                      >
                        {isTailoring ? (
                          <>
                            <RefreshCw className="h-4 w-4 animate-spin" />
                            AI is tailoring your resume...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4" />
                            Tailor Resume for This Job
                          </>
                        )}
                      </Button>
                      <Button variant="ghost" onClick={() => setResumeChoice(null)}>Change</Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {/* Changes made */}
                  {tailored.changes.length > 0 && (
                    <Card className="border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/20">
                      <CardContent className="pt-4 pb-4">
                        <p className="text-sm font-semibold text-green-700 dark:text-green-400 mb-2 flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4" />
                          AI made these improvements to your resume:
                        </p>
                        <ul className="space-y-1">
                          {tailored.changes.map((c, i) => (
                            <li key={i} className="text-sm text-green-700 dark:text-green-400 flex items-start gap-2">
                              <span className="mt-1 shrink-0">•</span>
                              <span>{c}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  )}

                  {/* Tailored resume */}
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" />
                          Your Tailored Resume
                        </CardTitle>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="gap-1.5 h-8"
                            onClick={() => copyText(tailored.tailoredText, setCopied)}
                          >
                            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copied ? "Copied!" : "Copy"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 h-8"
                            onClick={() => downloadWord(tailored.tailoredText, "Tailored_Resume")}
                          >
                            <Download className="h-3 w-3" />
                            Word
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 h-8"
                            onClick={() => downloadPDF(tailored.tailoredText, "Tailored Resume")}
                          >
                            <Download className="h-3 w-3" />
                            PDF
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <pre className="text-sm whitespace-pre-wrap font-sans bg-muted/30 rounded p-4 max-h-96 overflow-y-auto">
                        {tailored.tailoredText}
                      </pre>
                    </CardContent>
                  </Card>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <a href={selectedJob.url} target="_blank" rel="noopener noreferrer" className="flex-1">
                      <Button className="w-full gap-2">
                        Apply Now <ExternalLink className="h-4 w-4" />
                      </Button>
                    </a>
                    <Button
                      variant="outline"
                      className="flex-1 gap-2"
                      onClick={handleGenerateCoverLetter}
                      disabled={isGeneratingCover}
                    >
                      {isGeneratingCover ? (
                        <><RefreshCw className="h-4 w-4 animate-spin" /> Generating...</>
                      ) : (
                        <><FileText className="h-4 w-4" /> Generate Cover Letter</>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      className="shrink-0 gap-2"
                      onClick={() => { setTailored(null); setTailorPrompt(""); }}
                    >
                      <RefreshCw className="h-4 w-4" />
                      Re-tailor
                    </Button>
                  </div>

                  {coverLetter && (
                    <Card>
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <CardTitle className="text-base flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" />
                            Cover Letter
                          </CardTitle>
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="gap-1.5 h-8"
                              onClick={() => copyText(coverLetter, setCopiedCover)}
                            >
                              {copiedCover ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                              {copiedCover ? "Copied!" : "Copy"}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-1.5 h-8"
                              onClick={() => downloadWord(coverLetter, "Cover_Letter")}
                            >
                              <Download className="h-3 w-3" />
                              Word
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-1.5 h-8"
                              onClick={() => downloadPDF(coverLetter, "Cover Letter")}
                            >
                              <Download className="h-3 w-3" />
                              PDF
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <pre className="text-sm whitespace-pre-wrap font-sans">{coverLetter}</pre>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
