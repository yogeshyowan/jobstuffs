import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  User, Phone, MapPin, Linkedin, Github, Globe, Briefcase, DollarSign,
  Clock, Shield, Package, Download, Pencil, Trash2, Plus, Save,
  CheckCircle2, BookOpen, Upload, Sparkles, Loader2, FileText, X, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");
const TOKEN_KEY = "jobstuffs_token";
function token() { return localStorage.getItem(TOKEN_KEY); }

function authFetch(path: string, opts: RequestInit = {}) {
  return fetch(`${API}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}`, ...(opts.headers || {}) },
  }).then(r => r.json());
}

interface AutofillProfile {
  id?: number;
  phone: string; address: string; city: string; state: string;
  zipCode: string; country: string; linkedinUrl: string; githubUrl: string;
  portfolioUrl: string; currentTitle: string; currentCompany: string;
  yearsExperience: string; desiredSalary: string; noticePeriod: string;
  workAuthorization: string; requireSponsorship: boolean; willingToRelocate: boolean;
}

interface QAItem { id: number; question: string; answer: string; company: string; category: string; timesUsed: number; }

const EMPTY_PROFILE: AutofillProfile = {
  phone: "", address: "", city: "", state: "", zipCode: "", country: "United States",
  linkedinUrl: "", githubUrl: "", portfolioUrl: "",
  currentTitle: "", currentCompany: "", yearsExperience: "", desiredSalary: "",
  noticePeriod: "2 weeks", workAuthorization: "US Citizen / Permanent Resident",
  requireSponsorship: false, willingToRelocate: false,
};

const PROFILE_FIELD_LABELS: Record<string, string> = {
  phone: "Phone", address: "Address", city: "City", state: "State", zipCode: "Zip",
  country: "Country", linkedinUrl: "LinkedIn", githubUrl: "GitHub", portfolioUrl: "Portfolio",
  currentTitle: "Job Title", currentCompany: "Company", yearsExperience: "Years Exp.",
  desiredSalary: "Salary", noticePeriod: "Notice Period", workAuthorization: "Work Auth.",
};

export default function AutofillProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<AutofillProfile>(EMPTY_PROFILE);
  const [qaList, setQaList] = useState<QAItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editingQA, setEditingQA] = useState<QAItem | null>(null);
  const [deleteQA, setDeleteQA] = useState<QAItem | null>(null);
  const [newQ, setNewQ] = useState("");
  const [newA, setNewA] = useState("");
  const [addingQA, setAddingQA] = useState(false);
  const [loadingQA, setLoadingQA] = useState(false);

  // Resume import state
  const [importLoading, setImportLoading] = useState(false);
  const [importedFields, setImportedFields] = useState<string[]>([]);
  const [importResumeText, setImportResumeText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (user) load(); }, [user]);

  async function load() {
    try {
      const data = await authFetch("/api/autofill/profile");
      if (data.autofillProfile) setProfile({ ...EMPTY_PROFILE, ...data.autofillProfile });
    } catch {}
    try {
      const qa = await authFetch("/api/autofill/questions");
      setQaList(Array.isArray(qa) ? qa : []);
    } catch {}
  }

  async function saveProfile() {
    setSaving(true);
    try {
      await authFetch("/api/autofill/profile", { method: "PUT", body: JSON.stringify(profile) });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast.success("Profile saved");
    } catch { toast.error("Failed to save"); }
    setSaving(false);
  }

  function field(key: keyof AutofillProfile) {
    return {
      value: (profile[key] as string) || "",
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setProfile(p => ({ ...p, [key]: e.target.value })),
    };
  }

  // ─── Resume Import ────────────────────────────────────────────
  async function handleFileUpload(file: File) {
    setImportLoading(true);
    setImportedFields([]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploadRes = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: fd });
      const uploadData = await uploadRes.json() as { text?: string; error?: string };
      if (!uploadRes.ok || !uploadData.text) { toast.error(uploadData.error ?? "Failed to extract resume text"); return; }

      setImportResumeText(uploadData.text);
      await parseAndFill(uploadData.text);
    } catch { toast.error("Upload failed"); }
    finally { setImportLoading(false); }
  }

  async function parseAndFill(text: string) {
    setImportLoading(true);
    try {
      const res = await fetch(`${API}/api/ai/parse-profile-from-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText: text }),
      });
      const parsed = await res.json() as Record<string, string>;
      if (!res.ok) { toast.error(parsed["error"] ?? "Failed to parse"); return; }

      const filled: string[] = [];
      const updates: Partial<AutofillProfile> = {};

      for (const key of Object.keys(PROFILE_FIELD_LABELS) as Array<keyof AutofillProfile>) {
        const val = parsed[key as string];
        if (val && typeof val === "string" && val.trim()) {
          (updates as Record<string, string>)[key] = val.trim();
          filled.push(key);
        }
      }

      setProfile(p => ({ ...p, ...updates }));
      setImportedFields(filled);
      toast.success(`${filled.length} fields auto-filled from your resume`);
    } catch { toast.error("Parse failed"); }
    finally { setImportLoading(false); }
  }

  // ─── Q&A actions ─────────────────────────────────────────────
  async function saveQA() {
    if (!editingQA) return;
    setLoadingQA(true);
    try {
      const updated = await authFetch(`/api/autofill/questions/${editingQA.id}`, {
        method: "PUT",
        body: JSON.stringify({ question: editingQA.question, answer: editingQA.answer }),
      });
      setQaList(q => q.map(x => x.id === updated.id ? updated : x));
      setEditingQA(null);
    } catch {}
    setLoadingQA(false);
  }

  async function deleteQAItem() {
    if (!deleteQA) return;
    await authFetch(`/api/autofill/questions/${deleteQA.id}`, { method: "DELETE" });
    setQaList(q => q.filter(x => x.id !== deleteQA.id));
    setDeleteQA(null);
  }

  async function addQA() {
    if (!newQ.trim() || !newA.trim()) return;
    setLoadingQA(true);
    try {
      const created = await authFetch("/api/autofill/questions", {
        method: "POST",
        body: JSON.stringify({ question: newQ, answer: newA }),
      });
      setQaList(q => [created, ...q]);
      setNewQ(""); setNewA(""); setAddingQA(false);
    } catch {}
    setLoadingQA(false);
  }

  function downloadExtension() {
    const instructions = `HOW TO INSTALL JobstuffsAI AutoApply Chrome Extension\n======================================================\n\n1. Download the "jobstuffs-extension.zip" file and extract it\n\n2. Open Chrome → chrome://extensions/\n\n3. Enable "Developer mode" (top-right)\n\n4. Click "Load unpacked" → select the chrome-extension folder\n\n5. Sign In with your JobstuffsAI credentials\n\n6. Visit any job portal — click the blue "AutoFill" button\n\nSUPPORTED: LinkedIn, Greenhouse, Lever, Workday, Indeed, SmartRecruiters, BambooHR, Recruitee, and more.\n\nFor support: jobstuffs.site/contact`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([instructions], { type: "text/plain" }));
    a.download = "JobstuffsAI-Extension-Install-Guide.txt";
    a.click();
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-950">
          <Package className="h-7 w-7 text-blue-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">AutoFill Profile</h1>
          <p className="text-muted-foreground text-sm">Central profile used by AutoApplyAI, LoopApplyAI, and the Chrome extension to fill job applications automatically</p>
        </div>
        <Button onClick={downloadExtension} variant="outline" className="ml-auto gap-2 shrink-0">
          <Download className="h-4 w-4" /> Chrome Extension
        </Button>
      </div>

      {/* How it connects banner */}
      <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-900">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-3">
            <BookOpen className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
            <div className="text-sm text-blue-800 dark:text-blue-300">
              <span className="font-semibold">Central profile — used everywhere:</span> Fill in your profile once (or import from your resume below) →
              <strong> AutoApplyAI</strong> and <strong>LoopApplyAI</strong> automatically use it to prefill campaigns and application packets —
              no re-entering your info every time. The <strong>Chrome extension</strong> also uses it to fill application forms on any job portal.
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="profile">
        <TabsList className="grid grid-cols-2 w-full max-w-xs">
          <TabsTrigger value="profile">My Profile</TabsTrigger>
          <TabsTrigger value="qa">Q&amp;A Bank <Badge className="ml-1.5 text-xs" variant="secondary">{qaList.length}</Badge></TabsTrigger>
        </TabsList>

        {/* ── PROFILE TAB ── */}
        <TabsContent value="profile" className="mt-4 space-y-4">

          {/* ── RESUME IMPORT CARD ── */}
          <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Auto-fill from Resume
                <Badge variant="secondary" className="text-xs ml-auto">Recommended</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Upload your resume — AI will automatically extract and fill all your profile fields.</p>

              <div className="flex gap-3 flex-wrap">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.txt"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = ""; }}
                />
                <Button
                  onClick={() => fileRef.current?.click()}
                  disabled={importLoading}
                  className="gap-2"
                >
                  {importLoading ? <><Loader2 className="h-4 w-4 animate-spin" />Parsing…</> : <><Upload className="h-4 w-4" />Upload Resume (PDF/DOCX/TXT)</>}
                </Button>
                {importResumeText && !importLoading && (
                  <Button variant="outline" onClick={() => parseAndFill(importResumeText)} className="gap-2">
                    <RefreshCw className="h-4 w-4" />Re-parse
                  </Button>
                )}
              </div>

              {/* OR paste */}
              {!importResumeText && (
                <details className="group">
                  <summary className="text-xs text-primary cursor-pointer hover:underline select-none">Or paste resume text instead</summary>
                  <div className="mt-2 space-y-2">
                    <Textarea
                      placeholder="Paste your resume text here…"
                      rows={5}
                      className="text-xs font-mono resize-none"
                      onChange={e => setImportResumeText(e.target.value)}
                    />
                    <Button size="sm" onClick={() => parseAndFill(importResumeText)} disabled={importLoading || !importResumeText.trim()} className="gap-2">
                      {importLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      Parse &amp; Fill
                    </Button>
                  </div>
                </details>
              )}

              {/* Filled fields summary */}
              {importedFields.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-xs text-muted-foreground self-center">Auto-filled:</span>
                  {importedFields.map(f => (
                    <Badge key={f} variant="secondary" className="text-xs gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      {PROFILE_FIELD_LABELS[f] ?? f}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Contact */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Phone className="h-4 w-4" /> Contact Info</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Phone Number</Label><Input placeholder="+1 555-000-0000" {...field("phone")} /></div>
              <div><Label>Country</Label><Input placeholder="United States" {...field("country")} /></div>
              <div className="sm:col-span-2"><Label>Street Address</Label><Input placeholder="123 Main St" {...field("address")} /></div>
              <div><Label>City</Label><Input placeholder="San Francisco" {...field("city")} /></div>
              <div><Label>State / Province</Label><Input placeholder="CA" {...field("state")} /></div>
              <div><Label>Zip / Postal Code</Label><Input placeholder="94102" {...field("zipCode")} /></div>
            </CardContent>
          </Card>

          {/* Online Presence */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Globe className="h-4 w-4" /> Online Presence</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="flex items-center gap-1"><Linkedin className="h-3.5 w-3.5 text-blue-600" /> LinkedIn URL</Label>
                <Input placeholder="linkedin.com/in/yourname" {...field("linkedinUrl")} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Github className="h-3.5 w-3.5" /> GitHub URL</Label>
                <Input placeholder="github.com/yourname" {...field("githubUrl")} />
              </div>
              <div className="sm:col-span-2">
                <Label className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" /> Portfolio / Website</Label>
                <Input placeholder="yoursite.com" {...field("portfolioUrl")} />
              </div>
            </CardContent>
          </Card>

          {/* Job Details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Briefcase className="h-4 w-4" /> Job &amp; Experience</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Current Job Title</Label><Input placeholder="Senior Software Engineer" {...field("currentTitle")} /></div>
              <div><Label>Current Company</Label><Input placeholder="Acme Corp" {...field("currentCompany")} /></div>
              <div><Label>Years of Experience</Label><Input placeholder="5" {...field("yearsExperience")} /></div>
              <div>
                <Label className="flex items-center gap-1"><DollarSign className="h-3.5 w-3.5" /> Desired Salary</Label>
                <Input placeholder="$120,000" {...field("desiredSalary")} />
              </div>
            </CardContent>
          </Card>

          {/* Work Auth */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Shield className="h-4 w-4" /> Work Authorization</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Authorization Status</Label>
                <Input placeholder="US Citizen / Permanent Resident" {...field("workAuthorization")} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Notice Period</Label>
                <Input placeholder="2 weeks" {...field("noticePeriod")} />
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium text-sm">Require Visa Sponsorship?</div>
                  <div className="text-xs text-muted-foreground">Do you need H1B or other sponsorship?</div>
                </div>
                <Switch checked={profile.requireSponsorship} onCheckedChange={v => setProfile(p => ({ ...p, requireSponsorship: v }))} />
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium text-sm">Willing to Relocate?</div>
                  <div className="text-xs text-muted-foreground">Open to moving for the right role?</div>
                </div>
                <Switch checked={profile.willingToRelocate} onCheckedChange={v => setProfile(p => ({ ...p, willingToRelocate: v }))} />
              </div>
            </CardContent>
          </Card>

          <Button onClick={saveProfile} disabled={saving} className="gap-2 w-full sm:w-auto">
            {saved ? <><CheckCircle2 className="h-4 w-4" /> Saved!</> : <><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save Profile"}</>}
          </Button>
        </TabsContent>

        {/* ── Q&A BANK TAB ── */}
        <TabsContent value="qa" className="mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Questions and your answers reused automatically across portals.</p>
            <Button size="sm" onClick={() => setAddingQA(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add Q&amp;A
            </Button>
          </div>

          {addingQA && (
            <Card className="border-blue-200">
              <CardContent className="pt-4 space-y-3">
                <div><Label>Question</Label><Input placeholder="Why do you want to work here?" value={newQ} onChange={e => setNewQ(e.target.value)} /></div>
                <div><Label>Your Answer</Label><Textarea placeholder="Write your answer…" value={newA} onChange={e => setNewA(e.target.value)} className="resize-none" rows={3} /></div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={addQA} disabled={loadingQA}>Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setAddingQA(false); setNewQ(""); setNewA(""); }}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {qaList.length === 0 && !addingQA && (
            <Card>
              <CardContent className="pt-6 pb-6 text-center">
                <BookOpen className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                <p className="font-medium text-sm">No Q&amp;A saved yet</p>
                <p className="text-xs text-muted-foreground mt-1">AutoFill on any portal will auto-answer and save new questions here.</p>
              </CardContent>
            </Card>
          )}

          {qaList.map(qa => (
            <Card key={qa.id}>
              <CardContent className="pt-4 pb-4">
                {editingQA?.id === qa.id ? (
                  <div className="space-y-3">
                    <div><Label>Question</Label>
                      <Input value={editingQA.question} onChange={e => setEditingQA(x => x ? { ...x, question: e.target.value } : x)} />
                    </div>
                    <div><Label>Answer</Label>
                      <Textarea value={editingQA.answer} onChange={e => setEditingQA(x => x ? { ...x, answer: e.target.value } : x)} rows={3} className="resize-none" />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={saveQA} disabled={loadingQA}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingQA(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{qa.question}</p>
                        <p className="text-muted-foreground text-sm mt-1">{qa.answer}</p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingQA(qa)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => setDeleteQA(qa)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-2">
                      {qa.company && <Badge variant="outline" className="text-xs">{qa.company}</Badge>}
                      <Badge variant="secondary" className="text-xs">{qa.timesUsed || 0}× used</Badge>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!deleteQA} onOpenChange={o => { if (!o) setDeleteQA(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this Q&amp;A?</AlertDialogTitle>
            <AlertDialogDescription>"{deleteQA?.question}" will be permanently removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteQAItem} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
