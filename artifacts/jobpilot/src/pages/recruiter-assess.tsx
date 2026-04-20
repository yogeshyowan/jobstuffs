import { useState } from "react";
import { BrainCircuit, Sparkles, Loader2, Plus, Trash2, RotateCcw, ShieldCheck, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface AssessResult {
  traits: { leadership: number; collaboration: number; problemSolving: number; emotionalIntelligence: number; adaptability: number; decisionMaking: number };
  overallFit: number;
  biasRiskScore: number;
  biasFlags: string[];
  topStrengths: string[];
  developmentAreas: string[];
  recommendation: string;
  culturalFitNotes: string;
  summary: string;
}

const TRAIT_COLORS: Record<string, string> = {
  leadership: "#3b82f6", collaboration: "#10b981", problemSolving: "#8b5cf6",
  emotionalIntelligence: "#f59e0b", adaptability: "#ec4899", decisionMaking: "#14b8a6",
};
const TRAIT_LABELS: Record<string, string> = {
  leadership: "Leadership", collaboration: "Collaboration", problemSolving: "Problem Solving",
  emotionalIntelligence: "Emotional Intelligence", adaptability: "Adaptability", decisionMaking: "Decision Making",
};

const REC_COLORS: Record<string, string> = {
  "Strong Fit": "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  "Good Fit": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  "Moderate Fit": "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  "Poor Fit": "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
};

const DEFAULT_SCENARIOS = [
  "Describe a time you led a team through a difficult challenge. What did you do?",
  "Tell me about a conflict with a colleague. How did you resolve it?",
  "Walk me through how you approach a complex problem with incomplete information.",
  "Give an example of when you had to quickly adapt to a major change. How did you handle it?",
  "Describe a situation where you had to make a tough decision with little time. What happened?",
];

export default function RecruiterAssess() {
  const [jobRole, setJobRole] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [scenarios, setScenarios] = useState(DEFAULT_SCENARIOS.slice(0, 4));
  const [responses, setResponses] = useState<string[]>(["", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AssessResult | null>(null);

  function addScenario() {
    const next = DEFAULT_SCENARIOS[scenarios.length] ?? "Describe a situation where you demonstrated [skill]...";
    setScenarios(s => [...s, next]);
    setResponses(r => [...r, ""]);
  }

  function removeScenario(i: number) {
    setScenarios(s => s.filter((_, idx) => idx !== i));
    setResponses(r => r.filter((_, idx) => idx !== i));
  }

  async function assess() {
    const filled = responses.filter(r => r.trim().length > 10);
    if (filled.length < 2) { toast.error("Please fill at least 2 candidate responses"); return; }
    const combined = scenarios.map((q, i) => `Q${i+1}: ${q}\nA${i+1}: ${responses[i] ?? "(no response)"}`).join("\n\n");
    setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/recruiter/candidate-assess`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobRole, candidateName, responses: combined }),
      });
      const data = await res.json() as AssessResult;
      if (!res.ok) throw new Error((data as { error?: string }).error);
      setResult(data);
      toast.success("Assessment complete");
    } catch { toast.error("Assessment failed. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center shadow-sm">
          <BrainCircuit className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">CandidateAssessAI</h1>
          <p className="text-sm text-muted-foreground">Neuroscience-based soft skill evaluation · bias detection · fit scoring (Pymetrics-inspired)</p>
        </div>
      </div>

      {!result ? (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Input placeholder="Candidate name" value={candidateName} onChange={e => setCandidateName(e.target.value)} />
            <Input placeholder="Job role (e.g. Product Manager)" value={jobRole} onChange={e => setJobRole(e.target.value)} />
          </div>

          <div className="space-y-3">
            {scenarios.map((q, i) => (
              <Card key={i}>
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="text-xs font-bold text-muted-foreground bg-muted px-2 py-1 rounded mt-0.5 shrink-0">Q{i+1}</span>
                    <Input value={q} onChange={e => setScenarios(s => s.map((x, idx) => idx === i ? e.target.value : x))} className="text-sm" />
                    {scenarios.length > 2 && (
                      <button onClick={() => removeScenario(i)} className="p-1 text-muted-foreground hover:text-red-500 shrink-0">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <Textarea
                    placeholder="Paste or type the candidate's response here…"
                    value={responses[i] ?? ""} onChange={e => setResponses(r => r.map((x, idx) => idx === i ? e.target.value : x))}
                    rows={3} className="text-sm resize-none"
                  />
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={addScenario} className="gap-2"><Plus className="h-4 w-4" />Add Question</Button>
            <Button onClick={assess} disabled={loading} className="flex-1 gap-2 bg-purple-600 hover:bg-purple-700">
              {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Evaluating…</> : <><BrainCircuit className="h-4 w-4" />Run Assessment</>}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">{candidateName || "Candidate"} — Assessment Report</h2>
              <p className="text-sm text-muted-foreground">{jobRole}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setResult(null)} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />New Assessment</Button>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <Card className="text-center">
              <CardContent className="pt-6 space-y-2">
                <div className="text-5xl font-black text-purple-600">{result.overallFit}</div>
                <div className="text-sm text-muted-foreground">Overall Fit</div>
                <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${REC_COLORS[result.recommendation] ?? "bg-muted"}`}>{result.recommendation}</span>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-green-500" />Bias Risk</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Risk Score</span>
                  <span className={`font-bold ${result.biasRiskScore < 30 ? "text-green-600" : result.biasRiskScore < 60 ? "text-amber-600" : "text-red-600"}`}>{result.biasRiskScore}/100</span>
                </div>
                <Progress value={result.biasRiskScore} className="h-2" />
                {result.biasFlags.length > 0 ? (
                  <div className="space-y-1 mt-2">
                    {result.biasFlags.map((f, i) => (
                      <div key={i} className="flex gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />{f}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-green-700 dark:text-green-300 mt-2">✓ No significant bias indicators detected</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-sm">Cultural Fit</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">{result.culturalFitNotes}</p>
                <p className="text-sm mt-3 leading-relaxed">{result.summary}</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Trait Scores</CardTitle></CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-4">
              {Object.entries(result.traits).map(([k, v]) => (
                <div key={k} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{TRAIT_LABELS[k] ?? k}</span>
                    <span className="font-bold" style={{ color: TRAIT_COLORS[k] }}>{v}/100</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${v}%`, background: TRAIT_COLORS[k] }} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-sm text-green-700 dark:text-green-300">Top Strengths</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {result.topStrengths.map((s, i) => <div key={i} className="text-sm flex gap-2"><span className="text-green-500 font-bold">✓</span>{s}</div>)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-sm text-amber-700 dark:text-amber-300">Development Areas</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {result.developmentAreas.map((s, i) => <div key={i} className="text-sm flex gap-2"><span className="text-amber-500 font-bold">→</span>{s}</div>)}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
