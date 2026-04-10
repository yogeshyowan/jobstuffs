import { useState, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  UserSearch, Sparkles, Copy, Check, ExternalLink,
  Briefcase, Clock, Star, BookOpen, MapPin, ChevronRight,
  Github, Linkedin, Upload, File, RefreshCw, FileText,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const API = import.meta.env.BASE_URL.replace(/\/$/, "").replace(/\/__replco.*/, "");

interface CandidateSearchResult {
  role?: string;
  domain?: string;
  experienceYears?: string;
  requiredSkills?: string[];
  preferredSkills?: string[];
  keyQualifications?: string[];
  linkedinBooleanQuery?: string;
  searchLinks?: {
    linkedin: string;
    naukri: string;
    github: string;
    indeed: string;
    hirist: string;
    instahyre: string;
  };
}

const PLATFORMS = [
  {
    key: "linkedin" as const,
    label: "LinkedIn People Search",
    shortLabel: "LinkedIn",
    color: "#0077B5",
    icon: Linkedin,
    description: "Search professionals by skills & Boolean query",
  },
  {
    key: "naukri" as const,
    label: "Naukri Resume Database",
    shortLabel: "Naukri",
    color: "#ef4444",
    icon: null,
    letter: "N",
    description: "India's largest candidate database",
  },
  {
    key: "instahyre" as const,
    label: "Instahyre Candidate Search",
    shortLabel: "Instahyre",
    color: "#7c3aed",
    icon: null,
    letter: "I",
    description: "AI-curated tech candidates in India",
  },
  {
    key: "hirist" as const,
    label: "Hirist Tech Search",
    shortLabel: "Hirist",
    color: "#0ea5e9",
    icon: null,
    letter: "H",
    description: "Tech-focused job platform with candidates",
  },
  {
    key: "indeed" as const,
    label: "Indeed Resume Search",
    shortLabel: "Indeed",
    color: "#2557a7",
    icon: null,
    letter: "i",
    description: "Browse candidate resumes posted on Indeed",
  },
  {
    key: "github" as const,
    label: "GitHub User Search",
    shortLabel: "GitHub",
    color: "#24292f",
    icon: Github,
    description: "Find developers by skills & open-source activity",
  },
];

export default function Jobs() {
  const [jdInputMode, setJdInputMode] = useState<"paste" | "upload">("paste");
  const [jdText, setJdText]           = useState("");
  const [location, setLocation]       = useState("");
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [result, setResult]           = useState<CandidateSearchResult | null>(null);
  const [copied, setCopied]           = useState(false);

  // File upload state
  const [uploadedFile, setUploadedFile]   = useState<File | null>(null);
  const [isDragging, setIsDragging]       = useState(false);
  const [isExtracting, setIsExtracting]   = useState(false);
  const fileInputRef                       = useRef<HTMLInputElement>(null);

  const { toast } = useToast();

  const handleFileDrop = useCallback((file: File) => {
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "text/plain",
    ];
    if (!allowed.includes(file.type)) {
      toast({ title: "Only PDF, DOCX, DOC, and TXT files are supported", variant: "destructive" });
      return;
    }
    setUploadedFile(file);
    setJdText("");
  }, [toast]);

  const handleDragOver  = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop      = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileDrop(file);
  };

  async function handleExtractJd() {
    if (!uploadedFile) return;
    setIsExtracting(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadedFile);
      const res  = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: formData });
      const data = await res.json() as { text?: string; error?: string };
      if (!res.ok || data.error) throw new Error(data.error ?? "Extraction failed");
      setJdText(data.text ?? "");
      toast({ title: "JD extracted — review below, then click Find Candidates" });
    } catch (err) {
      toast({ title: err instanceof Error ? err.message : "Failed to read file", variant: "destructive" });
    } finally {
      setIsExtracting(false);
    }
  }

  async function handleAnalyse() {
    const text = jdText.trim();
    if (!text) {
      toast({ title: "Please add a job description first", variant: "destructive" });
      return;
    }
    setIsAnalysing(true);
    setResult(null);
    try {
      const res  = await fetch(`${API}/api/ai/candidate-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jdText: text, location }),
      });
      const data = await res.json() as CandidateSearchResult & { error?: string };
      if (!res.ok) {
        toast({ title: data.error ?? "Analysis failed", variant: "destructive" });
        return;
      }
      setResult(data);
    } catch {
      toast({ title: "Failed to analyse job description", variant: "destructive" });
    } finally {
      setIsAnalysing(false);
    }
  }

  const copyBoolean = () => {
    if (!result?.linkedinBooleanQuery) return;
    navigator.clipboard.writeText(result.linkedinBooleanQuery);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Boolean query copied to clipboard" });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <UserSearch className="h-8 w-8 text-primary" />
          Employee Search
        </h1>
        <p className="text-muted-foreground mt-1">
          Paste or upload a Job Description — AI extracts requirements and generates candidate searches across LinkedIn, Naukri, GitHub and more.
        </p>
      </div>

      {/* Input Card */}
      <Card>
        <CardContent className="pt-5 space-y-4">

          {/* Mode toggle */}
          <div className="flex rounded-lg border overflow-hidden w-fit">
            <button
              className={`px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors ${jdInputMode === "paste" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
              onClick={() => setJdInputMode("paste")}
            >
              <FileText className="h-4 w-4" />
              Paste JD
            </button>
            <button
              className={`px-4 py-2 text-sm font-medium flex items-center gap-2 transition-colors ${jdInputMode === "upload" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
              onClick={() => setJdInputMode("upload")}
            >
              <Upload className="h-4 w-4" />
              Upload JD
            </button>
          </div>

          {/* Paste mode */}
          {jdInputMode === "paste" && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Job Description</Label>
              <Textarea
                placeholder="Paste the full job description here (responsibilities, requirements, skills, qualifications)…"
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={10}
                className="resize-y font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">{jdText.length} characters · AI reads the full JD to extract role, skills, and experience</p>
            </div>
          )}

          {/* Upload mode */}
          {jdInputMode === "upload" && (
            <div className="space-y-3">
              <Label className="text-sm font-medium">Upload Job Description File</Label>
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
                className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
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
                      {(uploadedFile.size / 1024).toFixed(1)} KB
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setUploadedFile(null);
                        setJdText("");
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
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
                      <p className="font-semibold text-base">Drop the JD file here</p>
                      <p className="text-sm text-muted-foreground mt-1">or click to browse files</p>
                    </div>
                    <p className="text-xs text-muted-foreground">PDF, DOCX, DOC, TXT · Max 10MB</p>
                  </div>
                )}
              </div>

              {uploadedFile && !jdText && (
                <Button
                  onClick={handleExtractJd}
                  disabled={isExtracting}
                  className="w-full gap-2"
                >
                  {isExtracting ? (
                    <><RefreshCw className="h-4 w-4 animate-spin" /> Extracting text…</>
                  ) : (
                    <><Sparkles className="h-4 w-4" /> Extract JD Text</>
                  )}
                </Button>
              )}

              {jdText && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-muted-foreground">Extracted text (editable)</Label>
                  <Textarea
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    rows={6}
                    className="resize-y font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">{jdText.length} characters</p>
                </div>
              )}
            </div>
          )}

          {/* Location + Analyse button */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 space-y-1">
              <Label className="text-sm font-medium flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> Location (optional)
              </Label>
              <Input
                placeholder="e.g. Bangalore, Karnataka"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button
                onClick={handleAnalyse}
                disabled={isAnalysing || !jdText.trim()}
                className="gap-2 px-6 w-full sm:w-auto"
              >
                {isAnalysing ? (
                  <><Sparkles className="h-4 w-4 animate-pulse" />Analysing JD…</>
                ) : (
                  <><Sparkles className="h-4 w-4" />Find Candidates</>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <div className="space-y-5">
          {/* Role Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-4 pb-4 flex items-start gap-3">
                <Briefcase className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Role</p>
                  <p className="font-semibold text-sm mt-0.5">{result.role ?? "—"}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-4 pb-4 flex items-start gap-3">
                <BookOpen className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Domain</p>
                  <p className="font-semibold text-sm mt-0.5">{result.domain ?? "—"}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-4 pb-4 flex items-start gap-3">
                <Clock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Experience</p>
                  <p className="font-semibold text-sm mt-0.5">{result.experienceYears ?? "—"}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Skills */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.requiredSkills && result.requiredSkills.length > 0 && (
              <Card>
                <CardHeader className="pb-2 pt-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Star className="h-4 w-4 text-amber-500" />
                    Must-Have Skills
                  </CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="flex flex-wrap gap-1.5">
                    {result.requiredSkills.map((s) => (
                      <Badge key={s} className="bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-300 dark:border-amber-700 text-xs" variant="outline">
                        {s}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            {result.preferredSkills && result.preferredSkills.length > 0 && (
              <Card>
                <CardHeader className="pb-2 pt-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ChevronRight className="h-4 w-4 text-blue-500" />
                    Nice-to-Have Skills
                  </CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="flex flex-wrap gap-1.5">
                    {result.preferredSkills.map((s) => (
                      <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Key Qualifications */}
          {result.keyQualifications && result.keyQualifications.length > 0 && (
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm">Key Hiring Criteria</CardTitle>
              </CardHeader>
              <CardContent className="pb-4">
                <ul className="space-y-1.5">
                  {result.keyQualifications.map((q, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center shrink-0 mt-0.5 font-semibold">{i + 1}</span>
                      {q}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Boolean Query */}
          {result.linkedinBooleanQuery && (
            <Card className="border-primary/30">
              <CardHeader className="pb-2 pt-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Linkedin className="h-4 w-4 text-[#0077B5]" />
                    LinkedIn Boolean Search Query
                  </CardTitle>
                  <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs" onClick={copyBoolean}>
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pb-4">
                <div className="bg-muted/60 rounded-md px-3 py-2.5 font-mono text-xs leading-relaxed break-words select-all">
                  {result.linkedinBooleanQuery}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Paste this into <strong>LinkedIn People Search</strong> or <strong>LinkedIn Recruiter</strong> for precision candidate sourcing.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Platform Search Links */}
          {result.searchLinks && (
            <Card>
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm">Search Candidates on Platforms</CardTitle>
                <p className="text-xs text-muted-foreground">Click any platform to open a pre-filled candidate search. Some platforms require login to see full profiles.</p>
              </CardHeader>
              <CardContent className="pb-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {PLATFORMS.map((p) => {
                    const href = result.searchLinks![p.key];
                    if (!href) return null;
                    const IconComp = p.icon;
                    return (
                      <a key={p.key} href={href} target="_blank" rel="noopener noreferrer" className="block">
                        <div
                          className="flex items-center gap-3 px-4 py-3 rounded-lg text-white text-sm font-semibold transition-opacity hover:opacity-90"
                          style={{ backgroundColor: p.color }}
                        >
                          <span className="w-6 h-6 flex items-center justify-center shrink-0">
                            {IconComp ? <IconComp className="h-4 w-4" /> : <span className="font-bold">{p.letter}</span>}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate">{p.shortLabel}</div>
                            <div className="text-[10px] font-normal opacity-80 truncate">{p.description}</div>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 ml-auto shrink-0 opacity-70" />
                        </div>
                      </a>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Loading state */}
      {isAnalysing && (
        <Card className="border-primary/20">
          <CardContent className="py-14 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <Sparkles className="h-7 w-7 text-primary animate-pulse" />
            </div>
            <div>
              <p className="font-semibold">Analysing Job Description…</p>
              <p className="text-sm text-muted-foreground mt-1">
                AI is extracting role requirements, skills, and generating candidate search queries.
              </p>
            </div>
            <div className="flex justify-center gap-1.5 pt-1">
              {["Extracting skills", "Building Boolean query", "Generating search links"].map((s, i) => (
                <span key={i} className="text-xs bg-muted px-2 py-1 rounded-full text-muted-foreground">{s}</span>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty prompt */}
      {!result && !isAnalysing && (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-3">
            <UserSearch className="h-12 w-12 mx-auto text-muted-foreground/30" />
            <div>
              <p className="font-medium text-muted-foreground">No search yet</p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                Paste or upload a job description above and click "Find Candidates" — AI will extract skills, experience requirements, and generate optimised search links across 6 platforms.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
