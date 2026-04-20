import { useState } from "react";
import { Compass, Sparkles, Loader2, TrendingUp, AlertTriangle, GitBranch, Calendar, Shield, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface WorkforceResult {
  workforceReadinessScore: number;
  careerPaths: Array<{ currentRole: string; nextRole: string; skills: string[]; timeline: string; successProbability: number }>;
  criticalHires: Array<{ role: string; priority: string; rationale: string; impact: string }>;
  successionRisks: Array<{ role: string; riskLevel: string; recommendation: string }>;
  skillBuildingPlan: Array<{ skill: string; approach: string; timeline: string; cost: string }>;
  strategicRecommendations: string[];
  milestones: Array<{ month: number; action: string; expectedOutcome: string }>;
  riskAlerts: string[];
}

const PRIORITY_COLOR: Record<string, string> = {
  Immediate: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  Q1: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300",
  Q2: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  Q3: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
};
const APPROACH_COLOR: Record<string, string> = {
  Hire: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  Train: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  Partner: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
};

type Tab = "careers" | "hires" | "plan" | "milestones";

export default function RecruiterWorkforcePlan() {
  const [teamComposition, setTeamComposition] = useState("");
  const [businessGoals, setBusinessGoals] = useState("");
  const [headcount, setHeadcount] = useState("");
  const [timeframe, setTimeframe] = useState("12 months");
  const [budget, setBudget] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WorkforceResult | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("careers");

  async function generate() {
    if (!teamComposition || !businessGoals) { toast.error("Team composition and business goals are required"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/recruiter/workforce-plan`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamComposition, businessGoals, headcount, timeframe, budget }),
      });
      const data = await res.json() as WorkforceResult;
      if (!res.ok) throw new Error((data as { error?: string }).error);
      setResult(data);
      toast.success("Workforce plan generated");
    } catch { toast.error("Generation failed. Please try again."); }
    finally { setLoading(false); }
  }

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "careers",    label: "Career Paths",     icon: <GitBranch className="h-3.5 w-3.5" /> },
    { id: "hires",      label: "Critical Hires",   icon: <TrendingUp className="h-3.5 w-3.5" /> },
    { id: "plan",       label: "Skill Build Plan", icon: <Shield className="h-3.5 w-3.5" /> },
    { id: "milestones", label: "Milestones",       icon: <Calendar className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-sm">
          <Compass className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">WorkforcePlanAI</h1>
          <p className="text-sm text-muted-foreground">Predictive talent intelligence · career pathing · succession planning · strategic workforce (Eightfold AI-inspired)</p>
        </div>
      </div>

      {!result ? (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Textarea
                placeholder={"Team composition:\n• 8 engineers (React, Python, SQL)\n• 2 PMs, 1 designer\n• 1 data analyst\n• Avg tenure: 2.5 years"}
                value={teamComposition} onChange={e => setTeamComposition(e.target.value)} rows={6} className="text-sm resize-none"
              />
              <Textarea
                placeholder={"Business goals:\n• Launch mobile app in Q2\n• Enter European market\n• Scale to $10M ARR\n• Build ML recommendation engine"}
                value={businessGoals} onChange={e => setBusinessGoals(e.target.value)} rows={5} className="text-sm resize-none"
              />
            </div>
            <div className="space-y-3">
              <Input placeholder="Timeframe (e.g. 12 months, 18 months)" value={timeframe} onChange={e => setTimeframe(e.target.value)} />
              <Input placeholder="Headcount budget (e.g. 5 new hires, open)" value={headcount} onChange={e => setHeadcount(e.target.value)} />
              <Input placeholder="Budget level (Low / Medium / High)" value={budget} onChange={e => setBudget(e.target.value)} />
              <div className="p-3 bg-violet-50 dark:bg-violet-950/30 rounded-lg border border-violet-200 dark:border-violet-900 text-xs text-violet-800 dark:text-violet-200">
                <span className="font-semibold">What you'll get:</span> Career progression paths for each role, prioritized hiring roadmap, skill build vs hire vs partner decisions, succession risks, and a month-by-month action plan.
              </div>
            </div>
          </div>
          <Button onClick={generate} disabled={loading || !teamComposition || !businessGoals} className="w-full gap-2 h-11 bg-violet-600 hover:bg-violet-700 text-base">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Building workforce strategy…</> : <><Compass className="h-4 w-4" />Generate Workforce Plan</>}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Workforce Strategy — {timeframe}</h2>
            <Button variant="outline" size="sm" onClick={() => setResult(null)} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />New Plan</Button>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <Card className="text-center">
              <CardContent className="pt-6 space-y-2">
                <div className="text-5xl font-black text-violet-600">{result.workforceReadinessScore}</div>
                <div className="text-sm text-muted-foreground">Workforce Readiness</div>
                <div className="text-xs">{result.workforceReadinessScore >= 70 ? "✓ On track" : result.workforceReadinessScore >= 40 ? "⚠ Gaps to address" : "🚨 Significant gaps"}</div>
              </CardContent>
            </Card>
            <Card className="md:col-span-2">
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-red-500" />Risk Alerts</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {result.riskAlerts.map((r, i) => (
                  <div key={i} className="flex gap-2 p-2.5 bg-red-50 dark:bg-red-950/30 rounded-lg text-sm border border-red-200 dark:border-red-900">
                    <AlertTriangle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />{r}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Strategic Recommendations</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {result.strategicRecommendations.map((r, i) => (
                <div key={i} className="flex gap-3 p-3 bg-violet-50 dark:bg-violet-950/20 rounded-lg text-sm">
                  <span className="font-bold text-violet-600 shrink-0">{i+1}.</span>{r}
                </div>
              ))}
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

          {activeTab === "careers" && (
            <div className="space-y-3">
              {result.careerPaths.map((cp, i) => (
                <Card key={i}>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Badge variant="outline">{cp.currentRole}</Badge>
                      <span className="text-muted-foreground">→</span>
                      <Badge className="bg-violet-600">{cp.nextRole}</Badge>
                      <span className="text-xs text-muted-foreground ml-auto">{cp.timeline}</span>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Success probability</span>
                        <span className="font-bold text-foreground">{cp.successProbability}%</span>
                      </div>
                      <Progress value={cp.successProbability} className="h-1.5" />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {cp.skills.map((s, j) => <Badge key={j} variant="secondary" className="text-xs">{s}</Badge>)}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {activeTab === "hires" && (
            <div className="space-y-3">
              {result.criticalHires.map((h, i) => (
                <Card key={i}>
                  <CardContent className="pt-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{h.role}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PRIORITY_COLOR[h.priority] ?? "bg-muted"}`}>{h.priority}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{h.rationale}</p>
                    <div className="text-xs text-blue-600 dark:text-blue-400 font-medium">Impact: {h.impact}</div>
                  </CardContent>
                </Card>
              ))}
              {result.successionRisks.length > 0 && (
                <Card className="border-amber-200 dark:border-amber-900">
                  <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" />Succession Risks</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {result.successionRisks.map((r, i) => (
                      <div key={i} className="p-2.5 bg-amber-50 dark:bg-amber-950/30 rounded-lg text-sm">
                        <span className="font-semibold">{r.role}</span>
                        <Badge className="ml-2 text-xs" variant={r.riskLevel === "High" ? "destructive" : "secondary"}>{r.riskLevel}</Badge>
                        <p className="text-xs text-muted-foreground mt-1">{r.recommendation}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {activeTab === "plan" && (
            <div className="space-y-2">
              {result.skillBuildingPlan.map((s, i) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-muted/40 rounded-lg">
                  <span className="font-semibold text-sm flex-1">{s.skill}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${APPROACH_COLOR[s.approach] ?? "bg-muted"}`}>{s.approach}</span>
                  <span className="text-xs text-muted-foreground">{s.timeline}</span>
                  <Badge variant="outline" className="text-xs">{s.cost} cost</Badge>
                </div>
              ))}
            </div>
          )}

          {activeTab === "milestones" && (
            <div className="relative space-y-3 pl-6 before:absolute before:left-2 before:top-3 before:bottom-3 before:w-0.5 before:bg-border">
              {result.milestones.map((m, i) => (
                <div key={i} className="relative">
                  <div className="absolute -left-6 w-4 h-4 rounded-full bg-violet-600 border-2 border-background top-1" />
                  <div className="p-3 bg-muted/40 rounded-lg space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs shrink-0">Month {m.month}</Badge>
                      <span className="font-semibold text-sm">{m.action}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{m.expectedOutcome}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
