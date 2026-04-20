import { useState } from "react";
import { Users, Sparkles, Loader2, Copy, Check, Linkedin, Mail, Search, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface SourceResult {
  linkedinInMail: { subject: string; body: string };
  coldEmail: { subject: string; body: string };
  followUpEmail: { subject: string; body: string };
  booleanQuery: string;
  sourcingTips: string[];
  targetPlatforms: string[];
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => {
      navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000);
    }}>
      {copied ? <><Check className="h-3 w-3" />Copied</> : <><Copy className="h-3 w-3" />Copy</>}
    </Button>
  );
}

function MessageCard({ icon, label, subject, body }: { icon: React.ReactNode; label: string; subject: string; body: string }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">{icon}{label}</span>
          <CopyBtn text={`Subject: ${subject}\n\n${body}`} />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="bg-muted/50 rounded-lg px-3 py-2">
          <span className="text-xs text-muted-foreground font-medium">Subject: </span>
          <span className="text-xs font-medium">{subject}</span>
        </div>
        <div className="bg-muted/30 rounded-lg px-3 py-3 text-sm leading-relaxed whitespace-pre-wrap">{body}</div>
      </CardContent>
    </Card>
  );
}

export default function RecruiterSource() {
  const [jobTitle, setJobTitle] = useState("");
  const [skills, setSkills] = useState("");
  const [company, setCompany] = useState("");
  const [valueProp, setValueProp] = useState("");
  const [senderName, setSenderName] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SourceResult | null>(null);
  const [activeTab, setActiveTab] = useState<"linkedin"|"email"|"followup">("linkedin");

  async function generate() {
    if (!jobTitle.trim()) { toast.error("Job title is required"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/recruiter/source-outreach`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle, skills, company, valueProp, senderName }),
      });
      const data = await res.json() as SourceResult;
      if (!res.ok) throw new Error((data as { error?: string }).error);
      setResult(data);
      toast.success("Outreach messages generated");
    } catch { toast.error("Generation failed. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center shadow-sm">
          <Users className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">CandidateSourceAI</h1>
          <p className="text-sm text-muted-foreground">Automated outreach · personalized InMails · Boolean sourcing queries (Fetcher-inspired)</p>
        </div>
      </div>

      {!result ? (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Input placeholder="Job title *" value={jobTitle} onChange={e => setJobTitle(e.target.value)} />
              <Input placeholder="Company name" value={company} onChange={e => setCompany(e.target.value)} />
              <Input placeholder="Your name (sender)" value={senderName} onChange={e => setSenderName(e.target.value)} />
            </div>
            <div className="space-y-3">
              <Textarea placeholder="Required skills (comma-separated)" value={skills} onChange={e => setSkills(e.target.value)} rows={3} className="text-sm resize-none" />
              <Textarea placeholder="Value proposition — why join? (equity, mission, growth, perks…)" value={valueProp} onChange={e => setValueProp(e.target.value)} rows={3} className="text-sm resize-none" />
            </div>
          </div>
          <Button onClick={generate} disabled={loading || !jobTitle.trim()} className="w-full gap-2 h-11 bg-sky-600 hover:bg-sky-700 text-base">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Generating outreach…</> : <><Sparkles className="h-4 w-4" />Generate Outreach Messages</>}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Outreach Kit — {jobTitle}</h2>
            <Button variant="outline" size="sm" onClick={() => setResult(null)} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />New</Button>
          </div>

          <div className="flex gap-2 border-b pb-0">
            {[
              { id: "linkedin" as const, label: "LinkedIn InMail" },
              { id: "email" as const, label: "Cold Email" },
              { id: "followup" as const, label: "Follow-up" },
            ].map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === "linkedin" && (
            <MessageCard icon={<Linkedin className="h-4 w-4 text-blue-600" />} label="LinkedIn InMail" subject={result.linkedinInMail.subject} body={result.linkedinInMail.body} />
          )}
          {activeTab === "email" && (
            <MessageCard icon={<Mail className="h-4 w-4 text-blue-500" />} label="Cold Email" subject={result.coldEmail.subject} body={result.coldEmail.body} />
          )}
          {activeTab === "followup" && (
            <MessageCard icon={<Mail className="h-4 w-4 text-amber-500" />} label="Follow-up Email" subject={result.followUpEmail.subject} body={result.followUpEmail.body} />
          )}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-2"><Search className="h-4 w-4 text-sky-500" />Boolean Sourcing Query</span>
                <CopyBtn text={result.booleanQuery} />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-muted rounded-lg p-3 font-mono text-xs leading-relaxed break-all">{result.booleanQuery}</div>
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Best Platforms to Source</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {result.targetPlatforms.map((p, i) => <Badge key={i} variant="secondary">{p}</Badge>)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Sourcing Tips</CardTitle></CardHeader>
              <CardContent className="space-y-1.5">
                {result.sourcingTips.map((t, i) => <div key={i} className="text-sm flex gap-2"><span className="text-sky-500 font-bold shrink-0">{i+1}.</span>{t}</div>)}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
