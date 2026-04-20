import { useState, useEffect, useRef } from "react";
import {
  Play, Pause, Trash2, Plus, ChevronRight,
  CheckCircle2, Clock, AlertTriangle, TrendingUp, Send,
  Mail, Calendar, Target, RefreshCw, ExternalLink, X,
  Briefcase, BarChart3, Edit3, Bell, Package, Zap, SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ResumeInput } from "@/components/resume-input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Campaign {
  id: number;
  name: string;
  jobTitle: string;
  location: string;
  keywords: string;
  excludeKeywords: string;
  maxDaily: number;
  scheduleType: string;
  status: string;
  resumeText: string;
  totalApplied: number;
  appliedToday: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  alertEmail: string;
  minMatchScore: number;
  useAutofillProfile: boolean;
  runTime: string;
  createdAt: string;
}

interface CampaignRun {
  id: number;
  campaignId: number;
  ranAt: string;
  jobsFound: number;
  jobsApplied: number;
  jobsSkipped: number;
  runStatus: string;
  appliedJobs: Array<{ title: string; company: string; location: string; url: string; applicationId?: number }>;
}

interface Stats {
  totalCampaigns: number;
  activeCampaigns: number;
  totalAppliedAllTime: number;
  totalAppliedToday: number;
  dueCampaigns: number[];
}

interface RunResult {
  jobsFound: number;
  jobsApplied: number;
  jobsSkipped: number;
  appliedJobs: Array<{ title: string; company: string; location: string; url: string; matchScore?: number; applicationId?: number }>;
  nextRunAt: string;
}

const SCHEDULE_LABELS: Record<string, string> = {
  daily: "Daily (once per day)",
  twice_daily: "Twice daily",
  weekly: "Weekly",
  manual: "Manual only",
};

function timeAgo(dateStr: string | null) {
  if (!dateStr) return "Never";
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleString();
}

function isOverdue(dateStr: string | null) {
  if (!dateStr) return false;
  return new Date(dateStr) <= new Date();
}

const BLANK_FORM = {
  name: "", jobTitle: "", location: "", keywords: "", excludeKeywords: "",
  maxDaily: 5, scheduleType: "daily", resumeText: "", alertEmail: "",
  minMatchScore: 60, useAutofillProfile: true, runTime: "09:00",
};

function CampaignForm({
  initial,
  onSave,
  onCancel,
  saving,
  isNew = false,
}: {
  initial: typeof BLANK_FORM;
  onSave: (data: typeof BLANK_FORM) => void;
  onCancel: () => void;
  saving: boolean;
  isNew?: boolean;
}) {
  const [form, setForm] = useState(initial);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileName, setProfileName] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(prev => ({ ...prev, [k]: e.target.value }));

  useEffect(() => {
    if (!isNew) return;
    const tk = localStorage.getItem("jobstuffs_token");
    if (!tk) return;
    fetch(`${API}/api/autofill/profile`, { headers: { Authorization: `Bearer ${tk}` } })
      .then(r => r.json())
      .then((data: { autofillProfile?: { currentTitle?: string }; user?: { name?: string }; resume?: { content?: string; summary?: string; skills?: string; experience?: string } }) => {
        const updates: Partial<typeof BLANK_FORM> = {};
        if (data.autofillProfile?.currentTitle) updates.jobTitle = data.autofillProfile.currentTitle;
        if (data.resume) {
          const text = data.resume.content ||
            [data.resume.summary, data.resume.experience, data.resume.skills].filter(Boolean).join("\n\n");
          if (text) updates.resumeText = text;
        }
        if (Object.keys(updates).length) {
          setForm(prev => ({ ...prev, ...updates }));
          setProfileLoaded(true);
          setProfileName(data.user?.name ?? "");
        }
      })
      .catch(() => {});
  }, [isNew]);

  return (
    <div className="space-y-4">
      {profileLoaded && (
        <div className="flex items-center gap-2.5 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2">
          <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
          <p className="text-xs text-green-700 dark:text-green-300 flex-1">
            <strong>AutoFill Profile loaded</strong>{profileName ? ` for ${profileName}` : ""} — job title and resume pre-filled.
          </p>
          <a href="/autofill-profile" className="text-xs text-green-700 dark:text-green-400 underline shrink-0">Edit profile</a>
        </div>
      )}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Campaign Name *</label>
          <Input placeholder="e.g. Senior Dev Jobs - London" value={form.name} onChange={set("name")} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Target Job Title *</label>
          <Input placeholder="e.g. Senior Software Engineer" value={form.jobTitle} onChange={set("jobTitle")} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Location *</label>
          <Input placeholder="e.g. London, UK" value={form.location} onChange={set("location")} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Keywords to Include</label>
          <Input placeholder="e.g. React, TypeScript, remote" value={form.keywords} onChange={set("keywords")} />
          <p className="text-xs text-muted-foreground">Comma-separated — helps refine job matching</p>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Keywords to Exclude</label>
          <Input placeholder="e.g. junior, intern, unpaid" value={form.excludeKeywords} onChange={set("excludeKeywords")} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Max Applications per Day</label>
          <Input type="number" min={1} max={20} value={form.maxDaily} onChange={(e) => setForm(prev => ({ ...prev, maxDaily: Number(e.target.value) }))} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Schedule</label>
          <select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={form.scheduleType} onChange={set("scheduleType")}>
            {Object.entries(SCHEDULE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium">Email for Alerts</label>
          <Input type="email" placeholder="you@email.com" value={form.alertEmail} onChange={set("alertEmail")} />
          <p className="text-xs text-muted-foreground">Receive a daily report of applications sent</p>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            Daily Run Time
          </label>
          <Input
            type="time"
            value={form.runTime}
            onChange={(e) => setForm(prev => ({ ...prev, runTime: e.target.value }))}
          />
          <p className="text-xs text-muted-foreground">Campaign auto-runs at this time every morning</p>
        </div>
      </div>

      {/* Match score + autofill settings */}
      <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Smart Filtering</span>
        </div>

        {/* Min match score */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium">Minimum Match Score</label>
            <span className="text-sm font-bold text-primary">{form.minMatchScore}%</span>
          </div>
          <input
            type="range" min={0} max={100} step={5}
            value={form.minMatchScore}
            onChange={(e) => setForm(prev => ({ ...prev, minMatchScore: Number(e.target.value) }))}
            className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-indigo-600"
          />
          <p className="text-xs text-muted-foreground">
            AI scores each job (0–100) before applying. Only jobs at or above this score will receive an application.
            {form.minMatchScore < 40 && " ⚠️ Low threshold — may include poor matches."}
            {form.minMatchScore >= 80 && " 🎯 High threshold — only very strong matches."}
          </p>
        </div>

        {/* Use autofill profile */}
        <div className="flex items-start gap-3">
          <div className="flex items-center h-5 mt-0.5">
            <input
              type="checkbox"
              id="useAutofill"
              checked={form.useAutofillProfile}
              onChange={(e) => setForm(prev => ({ ...prev, useAutofillProfile: e.target.checked }))}
              className="h-4 w-4 rounded border-gray-300 accent-indigo-600"
            />
          </div>
          <div className="flex-1">
            <label htmlFor="useAutofill" className="text-sm font-medium cursor-pointer flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5 text-muted-foreground" />
              Use Autofill Profile &amp; saved resume
            </label>
            <p className="text-xs text-muted-foreground mt-0.5">
              When enabled, AI uses your <a href="/autofill-profile" className="underline text-primary">Autofill Profile</a> (salary, work auth, LinkedIn, etc.) and your saved resume for cover letters — overriding any resume pasted below.
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <ResumeInput
          value={form.resumeText}
          onChange={(text) => setForm(prev => ({ ...prev, resumeText: text }))}
          label={form.useAutofillProfile ? "Fallback Resume (optional — Autofill Profile resume takes priority)" : "Your Resume"}
          rows={8}
          required={!form.useAutofillProfile}
        />
        <p className="text-xs text-muted-foreground">
          {form.useAutofillProfile
            ? "Only used if no resume is found in your Autofill Profile."
            : "Required — AI uses this to generate cover letters and match your skills to jobs"}
        </p>
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
        <Button onClick={() => onSave(form)} disabled={saving || !form.name || !form.jobTitle || !form.location}>
          {saving ? "Saving…" : "Save Campaign"}
        </Button>
      </div>
    </div>
  );
}

function RunResultModal({ result, onClose }: { result: RunResult; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-background rounded-2xl border shadow-2xl w-full max-w-xl mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-500" />
            <span className="font-bold">Campaign Run Complete</span>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Jobs Found", value: result.jobsFound, color: "text-blue-600" },
              { label: "Applied", value: result.jobsApplied, color: "text-green-600" },
              { label: "Skipped", value: result.jobsSkipped, color: "text-amber-600" },
            ].map(({ label, value, color }) => (
              <div key={label} className="text-center bg-muted/40 rounded-xl p-3">
                <div className={`text-2xl font-bold ${color}`}>{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>

          {result.appliedJobs.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Applications Submitted</p>
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {result.appliedJobs.map((j, i) => (
                  <div key={i} className="flex items-center gap-3 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900 rounded-lg px-3 py-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{j.title}</div>
                      <div className="text-xs text-muted-foreground">{j.company} · {j.location}</div>
                    </div>
                    {j.matchScore !== undefined && (
                      <span className={`text-xs font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        j.matchScore >= 80 ? "bg-green-100 text-green-700" :
                        j.matchScore >= 60 ? "bg-blue-100 text-blue-700" :
                        "bg-amber-100 text-amber-700"
                      }`}>{j.matchScore}%</span>
                    )}
                    {j.url && (
                      <a href={j.url} target="_blank" rel="noopener noreferrer" className="text-primary shrink-0">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.appliedJobs.length === 0 && (
            <div className="text-center py-4 space-y-1">
              <AlertTriangle className="h-8 w-8 mx-auto text-amber-500" />
              <p className="text-sm font-medium">No new applications this run</p>
              <p className="text-xs text-muted-foreground">No matching jobs found or all were filtered out. Try broadening your keywords or location.</p>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 rounded-lg px-3 py-2">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            Next run scheduled: {formatDate(result.nextRunAt)}
          </div>

          <div className="flex justify-between">
            <a href="/applications" className="text-primary text-sm hover:underline flex items-center gap-1.5">
              <Briefcase className="h-4 w-4" /> View in Applications Tracker
            </a>
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoopApply() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [runs, setRuns] = useState<CampaignRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [view, setView] = useState<"list" | "create" | "edit" | "detail">("list");
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState<number | null>(null);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [runsLoading, setRunsLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<"overview" | "history" | "settings">("overview");
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const selected = campaigns.find(c => c.id === selectedId) ?? null;

  async function fetchAll() {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        fetch(`${API}/api/campaigns`),
        fetch(`${API}/api/campaigns/stats`),
      ]);
      setCampaigns(await cRes.json() as Campaign[]);
      setStats(await sRes.json() as Stats);
    } catch { toast.error("Failed to load campaigns"); }
    finally { setLoading(false); }
  }

  async function fetchRuns(id: number) {
    setRunsLoading(true);
    try {
      const res = await fetch(`${API}/api/campaigns/${id}/runs`);
      setRuns(await res.json() as CampaignRun[]);
    } catch { toast.error("Failed to load run history"); }
    finally { setRunsLoading(false); }
  }

  useEffect(() => { fetchAll(); }, []);

  useEffect(() => {
    if (selectedId && view === "detail") fetchRuns(selectedId);
  }, [selectedId, view]);

  async function handleCreate(form: typeof BLANK_FORM) {
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/campaigns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json() as Campaign & { error?: string };
      if (!res.ok) { toast.error(data.error ?? "Failed to create"); return; }
      toast.success("Campaign created!");
      await fetchAll();
      setSelectedId(data.id);
      setView("detail");
    } catch { toast.error("Failed to create campaign"); }
    finally { setSaving(false); }
  }

  async function handleEdit(form: typeof BLANK_FORM) {
    if (!selectedId) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/campaigns/${selectedId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json() as Campaign & { error?: string };
      if (!res.ok) { toast.error(data.error ?? "Failed to update"); return; }
      toast.success("Campaign updated!");
      await fetchAll();
      setView("detail");
    } catch { toast.error("Failed to update campaign"); }
    finally { setSaving(false); }
  }

  async function toggleStatus(id: number, current: string) {
    const next = current === "active" ? "paused" : "active";
    try {
      await fetch(`${API}/api/campaigns/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      setCampaigns(prev => prev.map(c => c.id === id ? { ...c, status: next } : c));
      toast.success(`Campaign ${next === "active" ? "resumed" : "paused"}`);
    } catch { toast.error("Failed to update status"); }
  }

  async function deleteCampaign(id: number) {
    try {
      await fetch(`${API}/api/campaigns/${id}`, { method: "DELETE" });
      setCampaigns(prev => prev.filter(c => c.id !== id));
      if (selectedId === id) { setSelectedId(null); setView("list"); }
      setDeleteConfirm(null);
      toast.success("Campaign deleted");
    } catch { toast.error("Failed to delete"); }
  }

  async function runCampaign(id: number) {
    setRunning(id);
    try {
      const res = await fetch(`${API}/api/campaigns/${id}/run`, { method: "POST" });
      const data = await res.json() as RunResult & { error?: string };
      if (!res.ok) { toast.error(data.error ?? "Run failed"); return; }
      setRunResult(data);
      await fetchAll();
      if (view === "detail") fetchRuns(id);
    } catch { toast.error("Campaign run failed"); }
    finally { setRunning(null); }
  }

  const dueCampaigns = campaigns.filter(c => c.status === "active" && isOverdue(c.nextRunAt));

  const selectedForEdit: typeof BLANK_FORM = selected
    ? {
        name: selected.name, jobTitle: selected.jobTitle, location: selected.location,
        keywords: selected.keywords, excludeKeywords: selected.excludeKeywords,
        maxDaily: selected.maxDaily, scheduleType: selected.scheduleType,
        resumeText: selected.resumeText, alertEmail: selected.alertEmail,
        minMatchScore: selected.minMatchScore ?? 60,
        useAutofillProfile: selected.useAutofillProfile ?? true,
        runTime: selected.runTime ?? "09:00",
      }
    : BLANK_FORM;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-700 flex items-center justify-center shadow-md">
            <RefreshCw className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">LoopApplyAI</h1>
            <p className="text-sm text-muted-foreground">Automated daily job application campaigns — set it and let AI apply on your behalf</p>
          </div>
        </div>
        {view !== "create" && (
          <Button onClick={() => { setView("create"); setSelectedId(null); }} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
            <Plus className="h-4 w-4" /> New Campaign
          </Button>
        )}
      </div>

      {/* Due campaigns alert */}
      {dueCampaigns.length > 0 && view !== "create" && view !== "edit" && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-medium text-amber-700 dark:text-amber-400">
              {dueCampaigns.length} campaign{dueCampaigns.length !== 1 ? "s are" : " is"} due to run
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {dueCampaigns.map(c => (
              <Button key={c.id} size="sm" disabled={running === c.id}
                onClick={() => runCampaign(c.id)}
                className="h-7 gap-1.5 text-xs bg-amber-500 hover:bg-amber-600">
                {running === c.id ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
                Run "{c.name}"
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Global stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Total Campaigns", value: stats.totalCampaigns, icon: Target, color: "text-indigo-600" },
            { label: "Active Campaigns", value: stats.activeCampaigns, icon: Play, color: "text-green-600" },
            { label: "Applied Today", value: stats.totalAppliedToday, icon: Send, color: "text-blue-600" },
            { label: "All Time Applied", value: stats.totalAppliedAllTime, icon: TrendingUp, color: "text-purple-600" },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="border">
              <CardContent className="py-3 px-4">
                <div className={`text-2xl font-bold ${color}`}>{value}</div>
                <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                  <Icon className="h-3 w-3" />{label}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── CREATE ────────────────────────────────────────────── */}
      {view === "create" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Plus className="h-4 w-4" />Create Campaign</CardTitle>
            <CardDescription>Configure what to search for, how many applications per day, and your schedule</CardDescription>
          </CardHeader>
          <CardContent>
            <CampaignForm initial={BLANK_FORM} onSave={handleCreate} onCancel={() => setView("list")} saving={saving} isNew />
          </CardContent>
        </Card>
      )}

      {/* ── EDIT ──────────────────────────────────────────────── */}
      {view === "edit" && selected && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Edit3 className="h-4 w-4" />Edit: {selected.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <CampaignForm initial={selectedForEdit} onSave={handleEdit} onCancel={() => setView("detail")} saving={saving} />
          </CardContent>
        </Card>
      )}

      {/* ── CAMPAIGN DETAIL ───────────────────────────────────── */}
      {view === "detail" && selected && (
        <div className="space-y-4">
          {/* Detail header */}
          <div className="flex items-start gap-3 flex-wrap">
            <button onClick={() => { setView("list"); setSelectedId(null); }}
              className="text-muted-foreground hover:text-foreground text-sm flex items-center gap-1 pt-1">
              ← All Campaigns
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-xl font-bold">{selected.name}</h2>
                <Badge className={selected.status === "active" ? "bg-green-500 text-white" : "bg-muted text-muted-foreground"}>
                  {selected.status === "active" ? "● Active" : "⏸ Paused"}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">{selected.jobTitle} · {selected.location}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <Button size="sm" variant="outline" onClick={() => toggleStatus(selected.id, selected.status)} className="gap-1.5">
                {selected.status === "active" ? <><Pause className="h-3.5 w-3.5" />Pause</> : <><Play className="h-3.5 w-3.5" />Resume</>}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setView("edit")} className="gap-1.5">
                <Edit3 className="h-3.5 w-3.5" />Edit
              </Button>
              {running === selected.id ? (
                <Button size="sm" disabled className="gap-1.5 bg-indigo-600">
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />Running…
                </Button>
              ) : (
                <Button size="sm" onClick={() => runCampaign(selected.id)}
                  disabled={selected.status !== "active"} className="gap-1.5 bg-indigo-600 hover:bg-indigo-700">
                  <Play className="h-3.5 w-3.5" />Run Now
                </Button>
              )}
              <button onClick={() => setDeleteConfirm(selected.id)}
                className="text-red-500 hover:text-red-600 p-1.5 rounded-md hover:bg-red-50 dark:hover:bg-red-950/20">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Tab bar */}
          <div className="flex gap-1 bg-muted/40 rounded-xl p-1 w-fit">
            {(["overview", "history", "settings"] as const).map(t => (
              <button key={t} onClick={() => setDetailTab(t)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize ${
                  detailTab === t ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                }`}>{t}</button>
            ))}
          </div>

          {/* OVERVIEW TAB */}
          {detailTab === "overview" && (
            <div className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Total Applied", value: selected.totalApplied, icon: Send, color: "text-indigo-600" },
                  { label: "Applied Today", value: selected.appliedToday, icon: TrendingUp, color: "text-green-600" },
                  { label: "Daily Quota", value: selected.maxDaily, icon: Target, color: "text-blue-600" },
                  { label: "Schedule", value: SCHEDULE_LABELS[selected.scheduleType]?.split("(")[0].trim() ?? selected.scheduleType, icon: Calendar, color: "text-purple-600" },
                ].map(({ label, value, icon: Icon, color }) => (
                  <Card key={label}>
                    <CardContent className="py-3 px-4">
                      <div className={`text-2xl font-bold ${typeof value === "number" ? color : "text-sm text-foreground"}`}>{value}</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Icon className="h-3 w-3" />{label}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Daily quota progress */}
              <Card>
                <CardContent className="py-4 px-5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">Today's Applications</span>
                    <span className="text-muted-foreground">{selected.appliedToday} / {selected.maxDaily}</span>
                  </div>
                  <Progress value={(selected.appliedToday / selected.maxDaily) * 100} className="h-2" />
                  {selected.appliedToday >= selected.maxDaily && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Daily quota reached — resets at midnight
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Schedule info */}
              <Card>
                <CardContent className="py-4 px-5">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Last Run</p>
                      <p className="text-sm font-medium">{selected.lastRunAt ? formatDate(selected.lastRunAt) : "Never"}</p>
                      {selected.lastRunAt && <p className="text-xs text-muted-foreground">{timeAgo(selected.lastRunAt)}</p>}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Next Scheduled Run</p>
                      <p className={`text-sm font-medium ${isOverdue(selected.nextRunAt) ? "text-amber-600 dark:text-amber-400" : ""}`}>
                        {selected.nextRunAt ? formatDate(selected.nextRunAt) : "Not scheduled"}
                      </p>
                      {isOverdue(selected.nextRunAt) && (
                        <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" /> Overdue — click Run Now
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Automation settings summary */}
              <Card className="border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/20">
                <CardContent className="py-4 px-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap className="h-4 w-4 text-indigo-500" />
                    <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">Automation Settings</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Daily Run Time</p>
                      <p className="font-semibold">{selected.runTime ?? "09:00"}</p>
                      <p className="text-xs text-muted-foreground">Runs automatically every day at this time</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Min Match Score</p>
                      <p className="font-semibold text-indigo-600">{selected.minMatchScore ?? 60}%</p>
                      <p className="text-xs text-muted-foreground">AI skips jobs scoring below this threshold</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-muted-foreground uppercase tracking-wide font-medium">Autofill Profile</p>
                      <p className={`font-semibold ${selected.useAutofillProfile ? "text-green-600" : "text-muted-foreground"}`}>
                        {selected.useAutofillProfile ? "Enabled" : "Disabled"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {selected.useAutofillProfile ? "Uses your saved profile + resume" : "Uses resume pasted in campaign"}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Email alerts info */}
              {selected.alertEmail && (
                <div className="flex items-start gap-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-3">
                  <Mail className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-blue-700 dark:text-blue-300">Email Alerts Configured</p>
                    <p className="text-xs text-blue-600 dark:text-blue-400">
                      Daily reports will be sent to <strong>{selected.alertEmail}</strong> after each campaign run.
                    </p>
                  </div>
                </div>
              )}

              {/* Keywords */}
              <Card>
                <CardContent className="py-4 px-5 space-y-3">
                  <p className="text-sm font-medium">Search Configuration</p>
                  <div className="grid md:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-xs text-muted-foreground">Include keywords</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selected.keywords ? selected.keywords.split(",").filter(Boolean).map(k => (
                          <Badge key={k} variant="secondary" className="text-xs">{k.trim()}</Badge>
                        )) : <span className="text-xs text-muted-foreground">None set</span>}
                      </div>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Exclude keywords</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {selected.excludeKeywords ? selected.excludeKeywords.split(",").filter(Boolean).map(k => (
                          <Badge key={k} variant="outline" className="text-xs text-red-600 border-red-200">{k.trim()}</Badge>
                        )) : <span className="text-xs text-muted-foreground">None set</span>}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* HISTORY TAB */}
          {detailTab === "history" && (
            <div className="space-y-3">
              {runsLoading && (
                <div className="text-center py-8 text-muted-foreground text-sm">Loading run history…</div>
              )}
              {!runsLoading && runs.length === 0 && (
                <Card className="border-dashed">
                  <CardContent className="py-10 text-center">
                    <BarChart3 className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">No runs yet — click Run Now to execute your first campaign run</p>
                  </CardContent>
                </Card>
              )}
              {runs.map(run => (
                <Card key={run.id} className={`overflow-hidden ${run.runStatus === "failed" ? "border-red-200 dark:border-red-900" : ""}`}>
                  <div className="px-4 py-3 flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-3">
                      {run.runStatus === "completed" ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-red-500 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-medium">{formatDate(run.ranAt)}</p>
                        <p className="text-xs text-muted-foreground">{timeAgo(run.ranAt)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1 text-blue-600 font-medium">
                        <Target className="h-3.5 w-3.5" />{run.jobsFound} found
                      </span>
                      <span className="flex items-center gap-1 text-green-600 font-medium">
                        <Send className="h-3.5 w-3.5" />{run.jobsApplied} applied
                      </span>
                      {run.jobsSkipped > 0 && (
                        <span className="flex items-center gap-1 text-amber-600">
                          <AlertTriangle className="h-3.5 w-3.5" />{run.jobsSkipped} skipped
                        </span>
                      )}
                    </div>
                  </div>
                  {(run.appliedJobs ?? []).length > 0 && (
                    <div className="border-t px-4 py-3 space-y-1.5">
                      {(run.appliedJobs ?? []).map((j, i) => (
                        <div key={i} className="flex items-center gap-2 text-sm">
                          <CheckCircle2 className="h-3.5 w-3.5 text-green-500 shrink-0" />
                          <span className="font-medium truncate flex-1">{j.title}</span>
                          <span className="text-muted-foreground text-xs">{j.company}</span>
                          {j.url && (
                            <a href={j.url} target="_blank" rel="noopener noreferrer" className="text-primary shrink-0">
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}

          {/* SETTINGS TAB */}
          {detailTab === "settings" && (
            <Card>
              <CardContent className="py-5">
                <div className="space-y-3 text-sm">
                  {[
                    { label: "Job Title", value: selected.jobTitle },
                    { label: "Location", value: selected.location },
                    { label: "Include Keywords", value: selected.keywords || "None" },
                    { label: "Exclude Keywords", value: selected.excludeKeywords || "None" },
                    { label: "Max Daily Applications", value: String(selected.maxDaily) },
                    { label: "Schedule", value: SCHEDULE_LABELS[selected.scheduleType] ?? selected.scheduleType },
                    { label: "Alert Email", value: selected.alertEmail || "Not configured" },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between py-2 border-b last:border-0">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium text-right max-w-xs truncate">{value}</span>
                    </div>
                  ))}
                  <div className="pt-2">
                    <Button variant="outline" onClick={() => setView("edit")} className="gap-2">
                      <Edit3 className="h-4 w-4" />Edit Settings
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── CAMPAIGN LIST ─────────────────────────────────────── */}
      {view === "list" && (
        <div className="space-y-3">
          {loading && (
            <div className="text-center py-12 text-muted-foreground text-sm">Loading campaigns…</div>
          )}
          {!loading && campaigns.length === 0 && (
            <Card className="border-dashed">
              <CardContent className="py-14 text-center space-y-4">
                <div className="flex justify-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                    <RefreshCw className="h-5 w-5 text-muted-foreground/60" />
                  </div>
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <p className="font-semibold">No Campaigns Yet</p>
                  <p className="text-sm text-muted-foreground">
                    Create your first campaign to start automatically applying to jobs daily.
                    Set your target role, location, daily quota, and schedule — AI does the rest.
                  </p>
                </div>
                <Button onClick={() => setView("create")} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
                  <Plus className="h-4 w-4" />Create First Campaign
                </Button>
              </CardContent>
            </Card>
          )}
          {campaigns.map(c => (
            <div key={c.id}
              className={`border rounded-xl overflow-hidden cursor-pointer hover:border-primary/40 transition-colors ${
                c.status === "paused" ? "opacity-60" : ""
              } ${isOverdue(c.nextRunAt) && c.status === "active" ? "border-amber-300 dark:border-amber-700" : ""}`}
              onClick={() => { setSelectedId(c.id); setView("detail"); setDetailTab("overview"); }}
            >
              <div className="flex items-center gap-4 px-4 py-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{c.name}</span>
                    <Badge className={`text-[10px] ${c.status === "active" ? "bg-green-500 text-white" : "bg-muted text-muted-foreground"}`}>
                      {c.status === "active" ? "Active" : "Paused"}
                    </Badge>
                    {isOverdue(c.nextRunAt) && c.status === "active" && (
                      <Badge className="text-[10px] bg-amber-500 text-white">Due to run</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                    <span>{c.jobTitle} · {c.location}</span>
                    <span className="flex items-center gap-1"><Send className="h-3 w-3" />{c.totalApplied} total</span>
                    <span className="flex items-center gap-1"><Target className="h-3 w-3" />{c.maxDaily}/day</span>
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{SCHEDULE_LABELS[c.scheduleType]?.split("(")[0].trim()}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />Last run: {timeAgo(c.lastRunAt)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0" onClick={e => e.stopPropagation()}>
                  <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs"
                    onClick={() => toggleStatus(c.id, c.status)}>
                    {c.status === "active" ? <><Pause className="h-3 w-3" />Pause</> : <><Play className="h-3 w-3" />Resume</>}
                  </Button>
                  {running === c.id ? (
                    <Button size="sm" disabled className="h-8 gap-1.5 text-xs bg-indigo-600">
                      <RefreshCw className="h-3 w-3 animate-spin" />Running…
                    </Button>
                  ) : (
                    <Button size="sm" disabled={c.status !== "active"} onClick={() => runCampaign(c.id)}
                      className="h-8 gap-1.5 text-xs bg-indigo-600 hover:bg-indigo-700">
                      <Play className="h-3 w-3" />Run Now
                    </Button>
                  )}
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-background rounded-xl border shadow-2xl w-full max-w-sm mx-4 p-6 space-y-4">
            <p className="font-bold text-lg">Delete Campaign?</p>
            <p className="text-sm text-muted-foreground">This will permanently delete the campaign and all its run history. This can't be undone.</p>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
              <Button variant="destructive" onClick={() => deleteCampaign(deleteConfirm)}>Delete</Button>
            </div>
          </div>
        </div>
      )}

      {/* Run result modal */}
      {runResult && <RunResultModal result={runResult} onClose={() => setRunResult(null)} />}
    </div>
  );
}
