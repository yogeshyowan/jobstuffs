import { useState } from "react";
import { Video, Sparkles, Loader2, User, Briefcase, ThumbsUp, AlertCircle, Star, ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface VideoResult {
  scores: { communication: number; confidence: number; relevance: number; leadership: number; overall: number };
  recommendation: string;
  recommendationReason: string;
  strengths: string[];
  concerns: string[];
  highlights: string[];
  nextSteps: string[];
}

function ScoreBar({ label, score, color }: { label: string; score: number; color: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-bold" style={{ color }}>{score}/100</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${score}%`, background: color }} />
      </div>
    </div>
  );
}

function RecBadge({ rec }: { rec: string }) {
  const map: Record<string, string> = {
    "Strong Hire": "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
    "Hire": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
    "Consider": "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    "Pass": "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  };
  return <span className={`px-3 py-1.5 rounded-full text-sm font-bold ${map[rec] ?? "bg-muted"}`}>{rec}</span>;
}

export default function RecruiterVideoInterview() {
  const [transcript, setTranscript] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VideoResult | null>(null);
  const [openSection, setOpenSection] = useState<string | null>(null);

  async function analyze() {
    if (!transcript.trim()) { toast.error("Paste the interview transcript first"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/recruiter/video-interview`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript, jobDescription, candidateName, jobTitle }),
      });
      const data = await res.json() as VideoResult;
      if (!res.ok) throw new Error((data as { error?: string }).error);
      setResult(data);
      toast.success("Analysis complete");
    } catch { toast.error("Analysis failed. Please try again."); }
    finally { setLoading(false); }
  }

  const scoreColors = ["#3b82f6", "#10b981", "#8b5cf6", "#f59e0b"];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-sm">
          <Video className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">VideoInterviewAI</h1>
          <p className="text-sm text-muted-foreground">AI-driven interview analysis · Score communication, confidence, and job fit (powered by HireVue concepts)</p>
        </div>
      </div>

      {!result ? (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><User className="h-4 w-4" />Candidate Details</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <Input placeholder="Candidate name" value={candidateName} onChange={e => setCandidateName(e.target.value)} />
                <Input placeholder="Job title (e.g. Senior Software Engineer)" value={jobTitle} onChange={e => setJobTitle(e.target.value)} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Briefcase className="h-4 w-4" />Job Description <span className="text-xs font-normal text-muted-foreground">(optional)</span></CardTitle></CardHeader>
              <CardContent>
                <Textarea placeholder="Paste the job description for better relevance scoring…" value={jobDescription} onChange={e => setJobDescription(e.target.value)} rows={5} className="text-sm resize-none" />
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Interview Transcript *</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                placeholder={"Interviewer: Tell me about yourself.\nCandidate: I have 5 years of experience in...\n\nInterviewer: Describe a challenge you faced.\nCandidate: In my previous role..."}
                value={transcript} onChange={e => setTranscript(e.target.value)}
                rows={14} className="text-sm font-mono resize-none"
              />
              <p className="text-xs text-muted-foreground">{transcript.split(/\s+/).filter(Boolean).length} words · Tip: copy from video platform auto-captions</p>
            </CardContent>
          </Card>
          <div className="md:col-span-2">
            <Button onClick={analyze} disabled={loading || !transcript.trim()} className="w-full gap-2 h-11 bg-blue-600 hover:bg-blue-700 text-base">
              {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Analyzing Interview…</> : <><Sparkles className="h-4 w-4" />Analyze Interview</>}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">{candidateName || "Candidate"} — Interview Report</h2>
              <p className="text-sm text-muted-foreground">{jobTitle}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setResult(null)} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />New Analysis</Button>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <Card className="md:col-span-1">
              <CardContent className="pt-6 flex flex-col items-center gap-4">
                <div className="text-center">
                  <div className="text-5xl font-black text-blue-600">{result.scores.overall}</div>
                  <div className="text-sm text-muted-foreground mt-1">Overall Score</div>
                </div>
                <RecBadge rec={result.recommendation} />
                <p className="text-xs text-center text-muted-foreground leading-relaxed">{result.recommendationReason}</p>
              </CardContent>
            </Card>
            <Card className="md:col-span-2">
              <CardHeader className="pb-3"><CardTitle className="text-base">Score Breakdown</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {(["communication","confidence","relevance","leadership"] as const).map((k, i) => (
                  <ScoreBar key={k} label={k.charAt(0).toUpperCase()+k.slice(1)} score={result.scores[k]} color={scoreColors[i]} />
                ))}
              </CardContent>
            </Card>
          </div>

          {([
            { key: "strengths", label: "Strengths", icon: <ThumbsUp className="h-4 w-4 text-green-500" />, color: "green" },
            { key: "concerns",  label: "Concerns",  icon: <AlertCircle className="h-4 w-4 text-amber-500" />, color: "amber" },
            { key: "highlights",label: "Best Moments", icon: <Star className="h-4 w-4 text-blue-500" />, color: "blue" },
            { key: "nextSteps", label: "Next Steps", icon: <Sparkles className="h-4 w-4 text-purple-500" />, color: "purple" },
          ] as const).map(({ key, label, icon, color }) => (
            <Card key={key}>
              <button className="w-full" onClick={() => setOpenSection(openSection === key ? null : key)}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center justify-between">
                    <span className="flex items-center gap-2">{icon}{label} ({(result[key as keyof VideoResult] as string[]).length})</span>
                    {openSection === key ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </CardTitle>
                </CardHeader>
              </button>
              {openSection === key && (
                <CardContent className="pt-0 space-y-2">
                  {(result[key as keyof VideoResult] as string[]).map((item, i) => (
                    <div key={i} className={`flex gap-2 p-3 rounded-lg bg-${color}-50 dark:bg-${color}-950/20 text-sm`}>
                      <span className={`font-bold text-${color}-600 shrink-0`}>{i+1}.</span>
                      <span>{item}</span>
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
