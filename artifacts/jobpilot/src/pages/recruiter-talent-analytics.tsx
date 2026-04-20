import { useState } from "react";
import { BarChart3, Sparkles, Loader2, TrendingUp, Users, Target, AlertTriangle, RotateCcw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface AnalyticsResult {
  skillGapScore: number;
  criticalGaps: Array<{ skill: string; urgency: string; talentAvailability: string; avgSalary: string }>;
  diversityInsights: { currentScore: number; benchmarkScore: number; recommendations: string[] };
  hiringPriorities: Array<{ role: string; rationale: string; timeToHire: string; suggestedCount: number }>;
  marketInsights: string[];
  retentionRisks: string[];
  quickWins: string[];
}

const URGENCY_COLOR: Record<string, string> = {
  Critical: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  High: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  Medium: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
};
const AVAIL_COLOR: Record<string, string> = {
  Scarce: "text-red-600", Moderate: "text-amber-600", Abundant: "text-green-600",
};

export default function RecruiterTalentAnalytics() {
  const [currentSkills, setCurrentSkills] = useState("");
  const [targetSkills, setTargetSkills] = useState("");
  const [teamSize, setTeamSize] = useState("");
  const [industry, setIndustry] = useState("");
  const [diversityGoals, setDiversityGoals] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalyticsResult | null>(null);

  async function analyze() {
    if (!currentSkills || !targetSkills) { toast.error("Current and target skills are required"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/recruiter/talent-analytics`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentSkills, targetSkills, teamSize, industry, diversityGoals }),
      });
      const data = await res.json() as AnalyticsResult;
      if (!res.ok) throw new Error((data as { error?: string }).error);
      setResult(data);
      toast.success("Analytics generated");
    } catch { toast.error("Analysis failed. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center shadow-sm">
          <BarChart3 className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">TalentAnalyticsAI</h1>
          <p className="text-sm text-muted-foreground">Skill gap analysis · diversity hiring · workforce intelligence · market insights (SeekOut-inspired)</p>
        </div>
      </div>

      {!result ? (
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Textarea placeholder="Current team skills (e.g. React, Node.js, Python, SQL, Docker, 2 PMs, 1 Designer)" value={currentSkills} onChange={e => setCurrentSkills(e.target.value)} rows={4} className="text-sm resize-none" />
              <Textarea placeholder="Target skills needed for business goals (e.g. Kubernetes, Rust, Data Science, ML Engineering)" value={targetSkills} onChange={e => setTargetSkills(e.target.value)} rows={4} className="text-sm resize-none" />
            </div>
            <div className="space-y-3">
              <Input placeholder="Team size (e.g. 25 engineers)" value={teamSize} onChange={e => setTeamSize(e.target.value)} />
              <Input placeholder="Industry (e.g. FinTech, HealthTech, SaaS)" value={industry} onChange={e => setIndustry(e.target.value)} />
              <Textarea placeholder="Diversity goals (e.g. increase women in engineering to 40%, hire more underrepresented backgrounds)" value={diversityGoals} onChange={e => setDiversityGoals(e.target.value)} rows={4} className="text-sm resize-none" />
            </div>
          </div>
          <Button onClick={analyze} disabled={loading || !currentSkills || !targetSkills} className="w-full gap-2 h-11 bg-rose-600 hover:bg-rose-700 text-base">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Analyzing talent landscape…</> : <><BarChart3 className="h-4 w-4" />Generate Talent Analytics</>}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Talent Analytics Report</h2>
            <Button variant="outline" size="sm" onClick={() => setResult(null)} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />New Analysis</Button>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <Card className="text-center">
              <CardContent className="pt-6 space-y-2">
                <div className="text-5xl font-black text-rose-600">{result.skillGapScore}</div>
                <div className="text-sm text-muted-foreground">Skill Gap Score</div>
                <div className="text-xs text-muted-foreground">{result.skillGapScore < 30 ? "✓ Low gap" : result.skillGapScore < 60 ? "⚠ Moderate gap" : "🚨 High gap"}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Users className="h-4 w-4 text-rose-500" />Diversity Score</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Current</span>
                  <span className="font-bold">{result.diversityInsights.currentScore}/100</span>
                </div>
                <Progress value={result.diversityInsights.currentScore} className="h-2" />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Industry benchmark: {result.diversityInsights.benchmarkScore}</span>
                  <span className={result.diversityInsights.currentScore >= result.diversityInsights.benchmarkScore ? "text-green-600" : "text-amber-600"}>
                    {result.diversityInsights.currentScore >= result.diversityInsights.benchmarkScore ? "Above avg" : "Below avg"}
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Zap className="h-4 w-4 text-amber-500" />Quick Wins</CardTitle></CardHeader>
              <CardContent className="space-y-1.5">
                {result.quickWins.map((w, i) => <div key={i} className="text-xs flex gap-1.5"><span className="text-amber-500 font-bold shrink-0">→</span>{w}</div>)}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-red-500" />Critical Skill Gaps</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {result.criticalGaps.map((gap, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-muted/40 rounded-lg">
                    <span className="font-semibold text-sm flex-1">{gap.skill}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${URGENCY_COLOR[gap.urgency] ?? "bg-muted"}`}>{gap.urgency}</span>
                    <span className={`text-xs font-medium ${AVAIL_COLOR[gap.talentAvailability] ?? ""}`}>{gap.talentAvailability} talent</span>
                    <span className="text-xs text-muted-foreground">{gap.avgSalary}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Target className="h-4 w-4 text-blue-500" />Hiring Priorities</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {result.hiringPriorities.map((h, i) => (
                <div key={i} className="p-3 border rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-sm">{h.role}</span>
                    <div className="flex gap-2">
                      <Badge variant="outline" className="text-xs">{h.suggestedCount} hire{h.suggestedCount > 1 ? "s" : ""}</Badge>
                      <Badge variant="outline" className="text-xs">{h.timeToHire}</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">{h.rationale}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue-500" />Market Insights</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {result.marketInsights.map((m, i) => <div key={i} className="text-sm flex gap-2"><span className="text-blue-500 font-bold shrink-0">•</span>{m}</div>)}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-500" />Retention Risks</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {result.retentionRisks.map((r, i) => <div key={i} className="text-sm flex gap-2"><span className="text-amber-500 font-bold shrink-0">⚠</span>{r}</div>)}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Diversity Recommendations</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {result.diversityInsights.recommendations.map((r, i) => <div key={i} className="text-sm flex gap-2"><span className="text-rose-500 font-bold shrink-0">{i+1}.</span>{r}</div>)}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
