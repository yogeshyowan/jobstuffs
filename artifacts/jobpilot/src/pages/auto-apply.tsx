import { useState, useRef, useEffect } from "react";
import { ResumeInput } from "@/components/resume-input";
import {
  Zap, Upload, Search, CheckCircle2, ChevronDown, ChevronUp, Copy, Check,
  ExternalLink, ArrowRight, Loader2, FileText, Building2, MapPin, Clock,
  Star, Play, SkipForward, RefreshCw, AlertTriangle, Info, ArrowLeft,
  Briefcase, List, Sparkles, Send, Package, User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const TOKEN_KEY = "jobstuffs_token";
function token() { return localStorage.getItem(TOKEN_KEY); }

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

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

interface ApplicationPacket {
  coverLetter: string;
  whyFit: string;
  whyInterested: string;
  topHighlights: string[];
  commonQA: Array<{ question: string; answer: string }>;
}

interface PreparedJob {
  job: Job;
  packet: ApplicationPacket;
  status: "pending" | "preparing" | "ready" | "applied" | "skipped" | "error";
  error?: string;
  savedApplicationId?: number;
}

type Step = "setup" | "discover" | "prepare" | "apply";

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button variant="outline" size="sm" className="gap-1.5 text-xs h-7"
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied!" : label}
    </Button>
  );
}

function MatchBadge({ score }: { score?: number }) {
  if (!score) return null;
  const color = score >= 75 ? "bg-green-500" : score >= 50 ? "bg-amber-500" : "bg-red-500";
  return (
    <span className={`text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full ${color}`}>
      {score}% match
    </span>
  );
}

function JobCard({
  job,
  selected,
  onToggle,
}: {
  job: Job;
  selected: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      className={`border rounded-xl overflow-hidden transition-all cursor-pointer ${
        selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
      }`}
      onClick={onToggle}
    >
      <div className="flex items-start gap-3 p-4">
        {/* Checkbox */}
        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
          selected ? "bg-primary border-primary" : "border-muted-foreground/40"
        }`}>
          {selected && <Check className="h-3 w-3 text-primary-foreground" />}
        </div>

        {/* Logo */}
        {job.logo ? (
          <img src={job.logo} alt={job.company} className="w-9 h-9 rounded object-contain border bg-white shrink-0" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
        ) : (
          <div className="w-9 h-9 rounded bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
            {job.company.charAt(0)}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <div className="font-semibold text-sm">{job.title}</div>
              <div className="text-xs text-muted-foreground">{job.company} · {job.location}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <MatchBadge score={job.matchScore} />
              {job.salary && <Badge variant="outline" className="text-[10px]">{job.salary}</Badge>}
            </div>
          </div>
          <div className="flex items-center gap-3 mt-1.5 flex-wrap text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{job.postedAt ? new Date(job.postedAt).toLocaleDateString() : "Recent"}</span>
            <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{job.source}</span>
            {job.tags.slice(0, 3).map(t => <Badge key={t} variant="secondary" className="text-[9px] py-0">{t}</Badge>)}
          </div>
        </div>

        <button
          onClick={(e) => { e.stopPropagation(); setExpanded(x => !x); }}
          className="text-muted-foreground hover:text-foreground shrink-0 p-1"
        >
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>

      {expanded && (
        <div className="border-t px-4 pb-4 pt-3">
          <p className="text-sm text-muted-foreground leading-relaxed line-clamp-6">{job.description}</p>
          <a href={job.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-primary text-xs mt-2 hover:underline"
            onClick={(e) => e.stopPropagation()}>
            <ExternalLink className="h-3 w-3" /> View full listing
          </a>
        </div>
      )}
    </div>
  );
}

function PreparedJobCard({ pj, onApply, onSkip }: { pj: PreparedJob; onApply: () => void; onSkip: () => void }) {
  const [tab, setTab] = useState<"cover" | "qa" | "highlights">("cover");
  const [expanded, setExpanded] = useState(true);

  const statusBadge = {
    pending: <Badge variant="secondary">Pending</Badge>,
    preparing: <Badge className="bg-amber-500 text-white animate-pulse">Preparing…</Badge>,
    ready: <Badge className="bg-blue-500 text-white">Ready to Apply</Badge>,
    applied: <Badge className="bg-green-500 text-white">✓ Applied</Badge>,
    skipped: <Badge variant="outline" className="text-muted-foreground">Skipped</Badge>,
    error: <Badge variant="destructive">Error</Badge>,
  }[pj.status];

  const canApply = pj.status === "ready";
  const isApplied = pj.status === "applied";
  const isSkipped = pj.status === "skipped";

  return (
    <div className={`border rounded-xl overflow-hidden transition-all ${
      isApplied ? "border-green-400 dark:border-green-700 bg-green-50/30 dark:bg-green-950/10" :
      isSkipped ? "border-border opacity-60" :
      pj.status === "error" ? "border-red-300 dark:border-red-800" :
      "border-border"
    }`}>
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 flex-wrap">
        <div className="flex-1 min-w-0">
          <div className="font-semibold text-sm">{pj.job.title}</div>
          <div className="text-xs text-muted-foreground">{pj.job.company} · {pj.job.location}</div>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <MatchBadge score={pj.job.matchScore} />
          {statusBadge}
          {canApply && (
            <>
              <Button size="sm" className="h-8 gap-1.5 text-xs bg-green-500 hover:bg-green-600" onClick={onApply}>
                <Send className="h-3.5 w-3.5" /> Apply & Track
              </Button>
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => window.open(pj.job.url, "_blank")}>
                <ExternalLink className="h-3.5 w-3.5" /> Open Job
              </Button>
              <Button size="sm" variant="ghost" className="h-8 text-xs text-muted-foreground" onClick={onSkip}>
                <SkipForward className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          {isApplied && (
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={() => window.open(pj.job.url, "_blank")}>
              <ExternalLink className="h-3.5 w-3.5" /> View Listing
            </Button>
          )}
          <button onClick={() => setExpanded(x => !x)} className="text-muted-foreground hover:text-foreground p-1">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Preparing state */}
      {pj.status === "preparing" && (
        <div className="border-t px-4 py-6 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">AI is generating your application packet…</p>
        </div>
      )}

      {/* Error state */}
      {pj.status === "error" && (
        <div className="border-t px-4 py-4">
          <p className="text-sm text-red-500 flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{pj.error ?? "Failed to prepare application"}</p>
        </div>
      )}

      {/* Ready/Applied expanded */}
      {expanded && (pj.status === "ready" || pj.status === "applied") && pj.packet && (
        <div className="border-t px-4 pb-4 pt-3 space-y-3">
          {/* Tab bar */}
          <div className="flex gap-1 bg-muted/50 rounded-lg p-1 w-fit">
            {(["cover", "qa", "highlights"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  tab === t ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}>
                {t === "cover" ? "Cover Letter" : t === "qa" ? "Q&A Prep" : "Key Highlights"}
              </button>
            ))}
          </div>

          {/* Cover Letter */}
          {tab === "cover" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Cover Letter</p>
                <CopyButton text={pj.packet.coverLetter} label="Copy Cover Letter" />
              </div>
              <div className="bg-muted/30 rounded-lg p-4 text-sm leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
                {pj.packet.coverLetter}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-primary/5 border border-primary/10 rounded-lg p-3">
                  <p className="text-[10px] font-semibold uppercase text-primary mb-1">Why I'm a Fit</p>
                  <p className="text-xs text-foreground/80 leading-relaxed">{pj.packet.whyFit}</p>
                  <div className="mt-1.5"><CopyButton text={pj.packet.whyFit} /></div>
                </div>
                <div className="bg-primary/5 border border-primary/10 rounded-lg p-3">
                  <p className="text-[10px] font-semibold uppercase text-primary mb-1">Why Interested</p>
                  <p className="text-xs text-foreground/80 leading-relaxed">{pj.packet.whyInterested}</p>
                  <div className="mt-1.5"><CopyButton text={pj.packet.whyInterested} /></div>
                </div>
              </div>
            </div>
          )}

          {/* Q&A */}
          {tab === "qa" && (
            <div className="space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Common Application Questions</p>
              {pj.packet.commonQA.map((qa, i) => (
                <div key={i} className="border rounded-lg overflow-hidden">
                  <div className="bg-muted/40 px-3 py-2 text-xs font-semibold flex items-start justify-between gap-2">
                    <span>{qa.question}</span>
                    <CopyButton text={qa.answer} />
                  </div>
                  <div className="px-3 py-2 text-sm leading-relaxed">{qa.answer}</div>
                </div>
              ))}
            </div>
          )}

          {/* Highlights */}
          {tab === "highlights" && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Top Resume Highlights for this Role</p>
              <ul className="space-y-2">
                {pj.packet.topHighlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2.5 bg-muted/30 rounded-lg px-3 py-2.5">
                    <Star className="h-3.5 w-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <span className="text-sm">{h}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2">
                <CopyButton text={pj.packet.topHighlights.join("\n")} label="Copy All Highlights" />
              </div>
            </div>
          )}

          {canApply && (
            <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg px-3 py-2">
              <Info className="h-3.5 w-3.5 text-blue-500 shrink-0" />
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Click <strong>Apply & Track</strong> to mark as applied and save to your Applications. Then <strong>Open Job</strong> to paste your materials.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AutoApply() {
  const [step, setStep] = useState<Step>("setup");

  // Setup
  const [resumeText, setResumeText] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [location, setLocation] = useState("");
  const [extracting, setExtracting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // AutoFill Profile integration
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [autofillData, setAutofillData] = useState<Record<string, string>>({});

  useEffect(() => {
    const tk = token();
    if (!tk) return;
    fetch(`${API}/api/autofill/profile`, {
      headers: { Authorization: `Bearer ${tk}` },
    })
      .then(r => r.json())
      .then((data: {
        autofillProfile?: {
          currentTitle?: string; city?: string; state?: string; country?: string;
          linkedinUrl?: string; githubUrl?: string; portfolioUrl?: string;
          desiredSalary?: string; noticePeriod?: string; workAuthorization?: string;
          requireSponsorship?: boolean; willingToRelocate?: boolean; phone?: string;
        };
        user?: { name?: string };
        resume?: { content?: string; summary?: string; skills?: string; experience?: string };
      }) => {
        const p = data.autofillProfile ?? {};
        // Pre-fill job title
        if (p.currentTitle && !jobTitle) setJobTitle(p.currentTitle);
        // Pre-fill location from city + state
        const loc = [p.city, p.state].filter(Boolean).join(", ");
        if (loc && !location) setLocation(loc);
        // Store full profile for prep API
        const flat: Record<string, string> = {};
        if (p.linkedinUrl)        flat.linkedinUrl        = p.linkedinUrl;
        if (p.githubUrl)          flat.githubUrl          = p.githubUrl;
        if (p.portfolioUrl)       flat.portfolioUrl       = p.portfolioUrl;
        if (p.desiredSalary)      flat.desiredSalary      = p.desiredSalary;
        if (p.noticePeriod)       flat.noticePeriod       = p.noticePeriod;
        if (p.workAuthorization)  flat.workAuthorization  = p.workAuthorization;
        if (p.phone)              flat.phone              = p.phone;
        flat.requireSponsorship   = p.requireSponsorship  ? "Yes" : "No";
        flat.willingToRelocate    = p.willingToRelocate   ? "Yes" : "No";
        setAutofillData(flat);
        // Pre-fill resume
        if (data.resume?.content && !resumeText) {
          setResumeText(data.resume.content);
          setProfileLoaded(true);
          setProfileName(data.user?.name ?? "");
        } else if (data.resume && !resumeText) {
          const parts = [data.resume.summary, data.resume.experience, data.resume.skills].filter(Boolean);
          if (parts.length) {
            setResumeText(parts.join("\n\n"));
            setProfileLoaded(true);
            setProfileName(data.user?.name ?? "");
          }
        } else if (p.currentTitle || loc) {
          setProfileLoaded(true);
          setProfileName(data.user?.name ?? "");
        }
      })
      .catch(() => {});
  }, []);

  // Discover
  const [isSearching, setIsSearching] = useState(false);
  const [foundJobs, setFoundJobs] = useState<Job[]>([]);
  const [selectedJobIds, setSelectedJobIds] = useState<Set<string | number>>(new Set());

  // Prepare
  const [preparedJobs, setPreparedJobs] = useState<PreparedJob[]>([]);
  const [prepareProgress, setPrepareProgress] = useState(0);
  const [isPreparing, setIsPreparing] = useState(false);

  async function extractFile(file: File) {
    setExtracting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: fd });
      const data = await res.json() as { text?: string; error?: string };
      if (!res.ok || !data.text) { toast.error(data.error ?? "Failed to extract"); return; }
      setResumeText(data.text);
      toast.success("Resume extracted");
    } catch { toast.error("Failed to extract file"); }
    finally { setExtracting(false); }
  }

  async function handleDiscover() {
    if (!resumeText.trim() && !jobTitle.trim()) { toast.error("Please add your resume or job title"); return; }
    if (!location.trim()) { toast.error("Please enter a location"); return; }
    setIsSearching(true);
    setFoundJobs([]);
    setSelectedJobIds(new Set());
    try {
      const res = await fetch(`${API}/api/ai/search-jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: jobTitle.trim(), location: location.trim(), resumeText: resumeText.trim(), limit: 20 }),
      });
      const data = await res.json() as { jobs?: Job[]; error?: string };
      if (!res.ok || !data.jobs) { toast.error(data.error ?? "Search failed"); return; }
      setFoundJobs(data.jobs);
      // Auto-select top 5 by match score
      const top5 = data.jobs
        .sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0))
        .slice(0, 5)
        .map(j => j.id);
      setSelectedJobIds(new Set(top5));
      setStep("discover");
      toast.success(`Found ${data.jobs.length} matching jobs — top 5 pre-selected`);
    } catch { toast.error("Search failed"); }
    finally { setIsSearching(false); }
  }

  function toggleJob(id: string | number) {
    setSelectedJobIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function selectAll() { setSelectedJobIds(new Set(foundJobs.map(j => j.id))); }
  function clearAll() { setSelectedJobIds(new Set()); }

  async function handlePrepare() {
    if (selectedJobIds.size === 0) { toast.error("Please select at least one job"); return; }
    if (!resumeText.trim()) { toast.error("Resume text is required to generate application packets"); return; }

    const selected = foundJobs.filter(j => selectedJobIds.has(j.id));
    const initial: PreparedJob[] = selected.map(job => ({ job, packet: {} as ApplicationPacket, status: "pending" }));
    setPreparedJobs(initial);
    setPrepareProgress(0);
    setIsPreparing(true);
    setStep("prepare");

    for (let i = 0; i < selected.length; i++) {
      const job = selected[i];

      setPreparedJobs(prev => prev.map(p => p.job.id === job.id ? { ...p, status: "preparing" } : p));

      try {
        const res = await fetch(`${API}/api/ai/auto-apply-prep`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resumeText,
            jobTitle: job.title,
            company: job.company,
            jobDescription: job.description,
            jobLocation: job.location,
            autofillProfile: autofillData,
          }),
        });
        const packet = await res.json() as ApplicationPacket & { error?: string };
        if (!res.ok) throw new Error(packet.error ?? "Failed");

        setPreparedJobs(prev => prev.map(p => p.job.id === job.id ? { ...p, packet, status: "ready" } : p));
      } catch (e: unknown) {
        setPreparedJobs(prev => prev.map(p => p.job.id === job.id
          ? { ...p, status: "error", error: e instanceof Error ? e.message : "Unknown error" } : p));
      }

      setPrepareProgress(Math.round(((i + 1) / selected.length) * 100));
    }

    setIsPreparing(false);
    setStep("apply");
    toast.success("All application packets ready! Review and apply below.");
  }

  async function handleApply(idx: number) {
    const pj = preparedJobs[idx];
    if (!pj || pj.status !== "ready") return;

    try {
      const res = await fetch(`${API}/api/ai/auto-save-application`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pj.job.title,
          company: pj.job.company,
          location: pj.job.location,
          description: pj.job.description,
          url: pj.job.url,
          matchScore: pj.job.matchScore,
          source: pj.job.source,
          coverLetter: pj.packet.coverLetter,
          notes: `Auto-applied via AutoApplyAI.\n\nWhy I'm a fit: ${pj.packet.whyFit}`,
        }),
      });
      const data = await res.json() as { application?: { id: number }; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed to save");

      setPreparedJobs(prev => prev.map((p, i) => i === idx
        ? { ...p, status: "applied", savedApplicationId: data.application?.id } : p));

      window.open(pj.job.url, "_blank");
      toast.success(`Applied to ${pj.job.title} at ${pj.job.company} — tracked in Applications`);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save application");
    }
  }

  function handleSkip(idx: number) {
    setPreparedJobs(prev => prev.map((p, i) => i === idx ? { ...p, status: "skipped" } : p));
  }

  const appliedCount = preparedJobs.filter(p => p.status === "applied").length;
  const readyCount = preparedJobs.filter(p => p.status === "ready").length;
  const skippedCount = preparedJobs.filter(p => p.status === "skipped").length;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center shadow-md">
          <Zap className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AutoApplyAI</h1>
          <p className="text-sm text-muted-foreground">Find matching jobs → AI generates your full application packet → apply with one click</p>
        </div>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {([
          { key: "setup", label: "1. Setup", icon: FileText },
          { key: "discover", label: "2. Discover", icon: Search },
          { key: "prepare", label: "3. Prepare", icon: Sparkles },
          { key: "apply", label: "4. Apply", icon: Send },
        ] as const).map(({ key, label, icon: Icon }) => {
          const steps: Step[] = ["setup", "discover", "prepare", "apply"];
          const currentIdx = steps.indexOf(step);
          const thisIdx = steps.indexOf(key);
          const isDone = thisIdx < currentIdx;
          const isActive = thisIdx === currentIdx;
          return (
            <div key={key} className="flex items-center gap-2 shrink-0">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                isDone ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                isActive ? "bg-primary text-primary-foreground" :
                "bg-muted text-muted-foreground"
              }`}>
                {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                {label}
              </div>
              {thisIdx < 3 && <ArrowRight className="h-3 w-3 text-muted-foreground shrink-0" />}
            </div>
          );
        })}
      </div>

      {/* ── STEP 1: SETUP ──────────────────────────────────────── */}
      {(step === "setup" || step === "discover") && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4" />Your Profile</CardTitle>
            <CardDescription>Add your resume and target role so AI can find and apply to the right jobs</CardDescription>
          </CardHeader>

          {profileLoaded && (
            <div className="mx-6 mb-2 -mt-1 flex items-center gap-2.5 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2">
              <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
              <p className="text-xs text-green-700 dark:text-green-300 flex-1">
                <strong>Autofill Profile loaded{profileName ? ` for ${profileName}` : ""}</strong>
                {" — "}
                {[
                  resumeText && "resume",
                  jobTitle   && "job title",
                  location   && "location",
                  Object.keys(autofillData).length > 0 && "salary & work details",
                ].filter(Boolean).join(", ")} pre-filled.
                {" "}Application Q&amp;As will use your profile data automatically.
              </p>
              <a href="/autofill-profile" className="text-xs text-green-700 dark:text-green-400 underline shrink-0">Edit</a>
            </div>
          )}
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Target Job Title</label>
                <Input placeholder="e.g. Senior Software Engineer" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Location</label>
                <Input placeholder="e.g. London, New York, Remote" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <ResumeInput
                value={resumeText}
                onChange={setResumeText}
                label="Your Resume"
                rows={6}
              />
            </div>

            <div className="flex justify-end">
              <Button onClick={handleDiscover} disabled={isSearching} size="lg" className="gap-2 px-8 bg-violet-600 hover:bg-violet-700">
                {isSearching ? <><Loader2 className="h-4 w-4 animate-spin" />Searching…</> : <><Search className="h-4 w-4" />Discover Matching Jobs</>}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 2: DISCOVER ──────────────────────────────────── */}
      {step === "discover" && foundJobs.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <h2 className="font-bold text-lg">Found {foundJobs.length} Matching Jobs</h2>
              <p className="text-sm text-muted-foreground">{selectedJobIds.size} selected · Top 5 pre-selected by match score</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={selectAll}>Select All</Button>
              <Button variant="outline" size="sm" onClick={clearAll}>Clear</Button>
              <Button onClick={handlePrepare} disabled={selectedJobIds.size === 0} className="gap-2 bg-violet-600 hover:bg-violet-700">
                <Sparkles className="h-4 w-4" />
                Auto-Prepare {selectedJobIds.size > 0 ? `${selectedJobIds.size}` : ""} Applications
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            {foundJobs.map(job => (
              <JobCard key={job.id} job={job} selected={selectedJobIds.has(job.id)} onToggle={() => toggleJob(job.id)} />
            ))}
          </div>

          <div className="flex justify-center">
            <Button onClick={handlePrepare} disabled={selectedJobIds.size === 0} size="lg" className="gap-2 px-10 bg-violet-600 hover:bg-violet-700">
              <Sparkles className="h-4 w-4" />
              Auto-Prepare {selectedJobIds.size} Application{selectedJobIds.size !== 1 ? "s" : ""}
            </Button>
          </div>
        </div>
      )}

      {/* ── STEP 3: PREPARING ─────────────────────────────────── */}
      {step === "prepare" && (
        <Card className="border-violet-200 dark:border-violet-800">
          <CardContent className="py-8 space-y-5 text-center">
            <div className="w-14 h-14 rounded-full bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center mx-auto">
              <Sparkles className="h-7 w-7 text-violet-600 animate-pulse" />
            </div>
            <div>
              <p className="font-bold text-lg">Auto-Preparing Application Packets</p>
              <p className="text-sm text-muted-foreground mt-1">
                AI is generating a tailored cover letter, Q&A answers, and key highlights for each job.
              </p>
            </div>
            <div className="max-w-md mx-auto space-y-2">
              <Progress value={prepareProgress} className="h-2" />
              <p className="text-xs text-muted-foreground">{prepareProgress}% complete · {preparedJobs.filter(p => p.status === "ready").length} of {preparedJobs.length} ready</p>
            </div>
            <div className="flex justify-center flex-wrap gap-2">
              {preparedJobs.map(pj => (
                <div key={pj.job.id} className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-xs ${
                  pj.status === "preparing" ? "bg-amber-100 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400" :
                  pj.status === "ready" ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400" :
                  pj.status === "error" ? "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {pj.status === "preparing" && <Loader2 className="h-3 w-3 animate-spin" />}
                  {pj.status === "ready" && <CheckCircle2 className="h-3 w-3" />}
                  {pj.status === "error" && <AlertTriangle className="h-3 w-3" />}
                  {pj.status === "pending" && <Clock className="h-3 w-3" />}
                  <span className="max-w-[120px] truncate">{pj.job.company}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── STEP 4: APPLY QUEUE ───────────────────────────────── */}
      {step === "apply" && (
        <div className="space-y-4">
          {/* Summary bar */}
          <Card className="border-violet-200 dark:border-violet-800 bg-violet-50/30 dark:bg-violet-950/10">
            <CardContent className="py-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                  <div>
                    <p className="font-bold">Apply Queue Ready</p>
                    <p className="text-xs text-muted-foreground">
                      {appliedCount} applied · {readyCount} ready · {skippedCount} skipped
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => { setStep("discover"); }}
                    className="gap-1.5">
                    <ArrowLeft className="h-3.5 w-3.5" /> Back to Jobs
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { setStep("setup"); setFoundJobs([]); setPreparedJobs([]); }}
                    className="gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5" /> Start Over
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            {preparedJobs.map((pj, idx) => (
              <PreparedJobCard key={pj.job.id} pj={pj} onApply={() => handleApply(idx)} onSkip={() => handleSkip(idx)} />
            ))}
          </div>

          {appliedCount > 0 && (
            <div className="flex justify-center pt-2">
              <a href="/applications" className="text-primary text-sm hover:underline flex items-center gap-1.5">
                <Briefcase className="h-4 w-4" />
                View {appliedCount} application{appliedCount !== 1 ? "s" : ""} in Applications Tracker →
              </a>
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {step === "setup" && (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center space-y-4">
            <div className="flex justify-center gap-4">
              {[Search, Sparkles, Send].map((Icon, i) => (
                <div key={i} className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                  <Icon className="h-5 w-5 text-muted-foreground/60" />
                </div>
              ))}
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="font-semibold">How AutoApplyAI Works</p>
              <p className="text-sm text-muted-foreground">
                1. Add your resume + target role<br />
                2. AI finds matching jobs automatically<br />
                3. Pick the ones you want — AI generates a full cover letter, Q&A answers &amp; key highlights for each<br />
                4. Click Apply &amp; Track — opens the job page, saves to your Applications tracker
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
