import { useState } from "react";
import { Bot, Sparkles, Loader2, Copy, Check, MessageSquare, Calendar, HelpCircle, ChevronDown, ChevronUp, RotateCcw, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ChatResult {
  welcomeMessage: string;
  screeningQuestions: Array<{ question: string; purpose: string; goodAnswer: string; dealbreaker: boolean }>;
  schedulingMessage: string;
  rejectionMessage: string;
  advanceMessage: string;
  faqBank: Array<{ question: string; answer: string }>;
  automationTips: string[];
}

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => {
      navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000);
    }}>
      {copied ? <><Check className="h-3 w-3" />Copied</> : <><Copy className="h-3 w-3" />{label}</>}
    </Button>
  );
}

type Tab = "screening" | "messages" | "faq" | "tips";

export default function RecruiterChat() {
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [requirements, setRequirements] = useState("");
  const [culture, setCulture] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ChatResult | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("screening");
  const [expanded, setExpanded] = useState<number | null>(null);

  async function generate() {
    if (!jobTitle) { toast.error("Job title is required"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/recruiter/recruit-chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle, company, requirements, culture }),
      });
      const data = await res.json() as ChatResult;
      if (!res.ok) throw new Error((data as { error?: string }).error);
      setResult(data);
      toast.success("Chatbot script generated");
    } catch { toast.error("Generation failed. Please try again."); }
    finally { setLoading(false); }
  }

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "screening", label: "Screening Q&A",    icon: <MessageSquare className="h-3.5 w-3.5" /> },
    { id: "messages",  label: "Messages",          icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: "faq",       label: "FAQ Bank",          icon: <HelpCircle className="h-3.5 w-3.5" /> },
    { id: "tips",      label: "Automation Tips",   icon: <Sparkles className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-600 flex items-center justify-center shadow-sm">
          <Bot className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">RecruitChatAI</h1>
          <p className="text-sm text-muted-foreground">AI chatbot scripts for candidate screening · interview scheduling · high-volume recruiting (XOR-inspired)</p>
        </div>
      </div>

      {!result ? (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-3">
            <Input placeholder="Job title *" value={jobTitle} onChange={e => setJobTitle(e.target.value)} />
            <Input placeholder="Company name" value={company} onChange={e => setCompany(e.target.value)} />
            <Textarea placeholder="Key requirements (experience, skills, must-haves)" value={requirements} onChange={e => setRequirements(e.target.value)} rows={3} className="text-sm resize-none" />
            <Textarea placeholder="Company culture (fast-paced, remote-first, collaborative…)" value={culture} onChange={e => setCulture(e.target.value)} rows={3} className="text-sm resize-none" />
          </div>
          <Button onClick={generate} disabled={loading || !jobTitle} className="w-full gap-2 h-11 bg-cyan-600 hover:bg-cyan-700 text-base">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Building chatbot script…</> : <><Bot className="h-4 w-4" />Generate Chatbot Script</>}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Chatbot Script — {jobTitle}</h2>
            <Button variant="outline" size="sm" onClick={() => setResult(null)} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />New Script</Button>
          </div>

          <Card className="border-cyan-200 bg-cyan-50/50 dark:bg-cyan-950/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between">
                <span>Welcome Message</span>
                <CopyBtn text={result.welcomeMessage} />
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-background rounded-lg p-3 text-sm leading-relaxed border">{result.welcomeMessage}</div>
            </CardContent>
          </Card>

          <div className="flex border-b">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium border-b-2 transition-colors ${activeTab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
                {t.icon}{t.label}
              </button>
            ))}
          </div>

          {activeTab === "screening" && (
            <div className="space-y-3">
              {result.screeningQuestions.map((q, i) => (
                <Card key={i} className={q.dealbreaker ? "border-red-200 dark:border-red-900" : ""}>
                  <button className="w-full text-left" onClick={() => setExpanded(expanded === i ? null : i)}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <span className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono shrink-0">Q{i+1}</span>
                          {q.question}
                          {q.dealbreaker && <Badge variant="destructive" className="text-[10px] shrink-0">Dealbreaker</Badge>}
                        </span>
                        {expanded === i ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
                      </CardTitle>
                    </CardHeader>
                  </button>
                  {expanded === i && (
                    <CardContent className="pt-0 space-y-2">
                      <div className="grid md:grid-cols-2 gap-2 text-xs">
                        <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-2.5">
                          <span className="font-semibold text-blue-700 dark:text-blue-300">Purpose: </span>{q.purpose}
                        </div>
                        <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-2.5">
                          <span className="font-semibold text-green-700 dark:text-green-300">Good answer: </span>{q.goodAnswer}
                        </div>
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}

          {activeTab === "messages" && (
            <div className="space-y-4">
              {[
                { label: "Interview Scheduling", text: result.schedulingMessage, color: "green" },
                { label: "Advance to Next Stage", text: result.advanceMessage, color: "blue" },
                { label: "Kind Rejection", text: result.rejectionMessage, color: "amber" },
              ].map((m, i) => (
                <Card key={i}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center justify-between">
                      <span>{m.label}</span>
                      <CopyBtn text={m.text} />
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted/40 rounded-lg p-3 text-sm leading-relaxed">{m.text}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {activeTab === "faq" && (
            <div className="space-y-2">
              {result.faqBank.map((faq, i) => (
                <Card key={i}>
                  <button className="w-full text-left" onClick={() => setExpanded(expanded === i+100 ? null : i+100)}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center justify-between">
                        <span className="flex items-center gap-2"><HelpCircle className="h-3.5 w-3.5 text-cyan-500 shrink-0" />{faq.question}</span>
                        {expanded === i+100 ? <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
                      </CardTitle>
                    </CardHeader>
                  </button>
                  {expanded === i+100 && (
                    <CardContent className="pt-0">
                      <div className="bg-muted/40 rounded-lg p-3 text-sm">{faq.answer}</div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}

          {activeTab === "tips" && (
            <div className="space-y-2">
              {result.automationTips.map((tip, i) => (
                <div key={i} className="flex gap-3 p-3 bg-cyan-50 dark:bg-cyan-950/30 rounded-lg border border-cyan-200 dark:border-cyan-800 text-sm">
                  <span className="font-bold text-cyan-600 shrink-0">{i+1}.</span>{tip}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
