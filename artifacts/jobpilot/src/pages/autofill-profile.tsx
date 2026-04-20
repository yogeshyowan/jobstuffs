import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Textarea
} from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  User, Phone, MapPin, Linkedin, Github, Globe, Briefcase, DollarSign,
  Clock, Shield, Package, Download, Pencil, Trash2, Plus, Save,
  CheckCircle2, ChevronDown, ChevronUp, BookOpen,
} from "lucide-react";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");
const TOKEN_KEY = "jobstuffs_token";
function token() { return localStorage.getItem(TOKEN_KEY); }

function authFetch(path: string, opts: RequestInit = {}) {
  return fetch(`${API}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}`, ...(opts.headers || {}) },
  }).then(r => r.json());
}

// ─── Types ────────────────────────────────────────────────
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
    } catch {}
    setSaving(false);
  }

  function field(key: keyof AutofillProfile) {
    return {
      value: (profile[key] as string) || "",
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setProfile(p => ({ ...p, [key]: e.target.value })),
    };
  }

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

  // ─── Extension download ──────────────────────────────────
  function downloadExtension() {
    const instructions = `HOW TO INSTALL JobstuffsAI AutoApply Chrome Extension
======================================================

1. Download the "jobstuffs-extension.zip" file and extract it to a folder
   (or use the folder directly if you received an unzipped folder)

2. Open Chrome and go to: chrome://extensions/

3. Enable "Developer mode" (toggle in the top-right corner)

4. Click "Load unpacked"

5. Select the extracted "chrome-extension" folder

6. The JobstuffsAI AutoApply icon will appear in your Chrome toolbar

7. Click the icon → Sign In with your JobstuffsAI credentials

8. Visit any job portal (LinkedIn Easy Apply, Greenhouse, Lever, Workday, Indeed, etc.)

9. A blue "AutoFill" button will appear on the page
   - Click it to auto-fill all form fields
   - The AI generates tailored cover letters and answers custom questions
   - All new company questions are saved to your Q&A bank here

SUPPORTED PORTALS
─────────────────
✓ LinkedIn Easy Apply
✓ Greenhouse (boards.greenhouse.io)
✓ Lever (jobs.lever.co)
✓ Workday (*.workday.com, *.myworkdayjobs.com)
✓ Indeed
✓ SmartRecruiters
✓ BambooHR
✓ JobVite
✓ Recruitee
✓ Any portal at careers.*, jobs.*, apply.*

WHAT IT FILLS
─────────────
• Name, Email, Phone, Address, City, State, Zip, Country
• LinkedIn URL, GitHub URL, Portfolio/Website
• Current Job Title, Current Company
• Years of Experience, Desired Salary
• Notice Period / Start Date
• Work Authorization / Visa Status
• Cover Letter (AI-generated, tailored to the specific job)
• Custom company questions (answered by AI, saved to Q&A bank)
• Resume fields (uses your default resume from JobstuffsAI)

For support: jobstuffs.site/contact
`;
    const blob = new Blob([instructions], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "JobstuffsAI-Extension-Install-Guide.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 p-4 pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-950">
          <Package className="h-7 w-7 text-blue-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">AutoFill Profile</h1>
          <p className="text-muted-foreground text-sm">
            Your data used by the AutoApply Chrome extension to fill job applications
          </p>
        </div>
        <Button onClick={downloadExtension} variant="outline" className="ml-auto gap-2">
          <Download className="h-4 w-4" /> Install Extension
        </Button>
      </div>

      {/* Extension guide banner */}
      <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-900">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-3">
            <BookOpen className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
            <div className="text-sm text-blue-800 dark:text-blue-300">
              <span className="font-semibold">How it works:</span> Fill in your profile below → Install the Chrome extension →
              Visit any job portal → Click the blue <strong>AutoFill</strong> button → The extension fills all fields instantly.
              Custom company questions are answered by AI and saved to your Q&amp;A bank for reuse.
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
              <CardTitle className="text-base flex items-center gap-2"><Briefcase className="h-4 w-4" /> Job & Experience</CardTitle>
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
                <Label className="flex items-center gap-1"><Shield className="h-3.5 w-3.5" /> Authorization Status</Label>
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
                <Switch
                  checked={profile.requireSponsorship}
                  onCheckedChange={v => setProfile(p => ({ ...p, requireSponsorship: v }))}
                />
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium text-sm">Willing to Relocate?</div>
                  <div className="text-xs text-muted-foreground">Open to moving for the right role?</div>
                </div>
                <Switch
                  checked={profile.willingToRelocate}
                  onCheckedChange={v => setProfile(p => ({ ...p, willingToRelocate: v }))}
                />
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
            <p className="text-sm text-muted-foreground">
              Company-specific questions and your answers. These are reused automatically across portals.
            </p>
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
                <p className="text-xs text-muted-foreground mt-1">
                  When you use AutoFill on a portal, new questions are automatically answered by AI and saved here.
                </p>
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
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingQA(qa)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => setDeleteQA(qa)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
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

      {/* Delete confirmation */}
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
