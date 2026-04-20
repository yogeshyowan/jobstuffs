import { useState } from "react";
import { Code2, Sparkles, Loader2, Copy, Check, Search, Lightbulb, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface BooleanResult {
  linkedin: { query: string; explanation: string };
  google: { query: string; explanation: string };
  github: { query: string; explanation: string };
  stackoverflow: { query: string; explanation: string };
  semanticVariants: string[];
  keywordAliases: Array<{ skill: string; aliases: string[] }>;
  tips: string[];
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs shrink-0" onClick={() => {
      navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000);
    }}>
      {copied ? <><Check className="h-3 w-3" />Copied</> : <><Copy className="h-3 w-3" />Copy</>}
    </Button>
  );
}

function QueryBlock({ platform, query, explanation }: { platform: string; query: string; explanation: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Search className="h-4 w-4 text-amber-500" />{platform}
          </span>
          <CopyBtn text={query} />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="bg-slate-950 dark:bg-slate-900 text-green-400 rounded-lg p-3 font-mono text-xs leading-relaxed break-all">{query}</div>
        <button onClick={() => setExpanded(e => !e)} className="text-xs text-primary hover:underline">
          {expanded ? "Hide explanation" : "How this query works →"}
        </button>
        {expanded && <p className="text-xs text-muted-foreground leading-relaxed">{explanation}</p>}
      </CardContent>
    </Card>
  );
}

export default function RecruiterBooleanSearch() {
  const [jobTitle, setJobTitle] = useState("");
  const [mustHaveSkills, setMustHaveSkills] = useState("");
  const [niceToHaveSkills, setNiceToHaveSkills] = useState("");
  const [location, setLocation] = useState("");
  const [excludeKeywords, setExcludeKeywords] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BooleanResult | null>(null);

  async function generate() {
    if (!jobTitle || !mustHaveSkills) { toast.error("Job title and required skills are needed"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await fetch(`${API}/api/ai/recruiter/boolean-search`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobTitle, mustHaveSkills, niceToHaveSkills, location, excludeKeywords }),
      });
      const data = await res.json() as BooleanResult;
      if (!res.ok) throw new Error((data as { error?: string }).error);
      setResult(data);
      toast.success("Boolean search strings generated");
    } catch { toast.error("Generation failed. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-sm">
          <Code2 className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">BooleanSearchAI</h1>
          <p className="text-sm text-muted-foreground">AI-generated Boolean strings for LinkedIn, Google X-Ray, GitHub, Stack Overflow (HireEZ-inspired)</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="grid md:grid-cols-2 gap-3">
            <Input placeholder="Job title * (e.g. Senior Backend Engineer)" value={jobTitle} onChange={e => setJobTitle(e.target.value)} />
            <Input placeholder="Location (e.g. London, Remote, US)" value={location} onChange={e => setLocation(e.target.value)} />
            <Input placeholder="Must-have skills * (e.g. Python, AWS, Kubernetes)" value={mustHaveSkills} onChange={e => setMustHaveSkills(e.target.value)} />
            <Input placeholder="Nice-to-have skills (e.g. Terraform, Go)" value={niceToHaveSkills} onChange={e => setNiceToHaveSkills(e.target.value)} />
            <Input placeholder="Exclude keywords (e.g. junior, intern, freelance)" value={excludeKeywords} onChange={e => setExcludeKeywords(e.target.value)} className="md:col-span-2" />
          </div>
          <Button onClick={generate} disabled={loading || !jobTitle || !mustHaveSkills} className="w-full gap-2 h-10 bg-amber-600 hover:bg-amber-700">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" />Generating…</> : <><Code2 className="h-4 w-4" />Generate Boolean Search Strings</>}
          </Button>
        </CardContent>
      </Card>

      {result && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Search Strings — {jobTitle}</h2>
            <Button variant="outline" size="sm" onClick={() => setResult(null)} className="gap-1.5"><RotateCcw className="h-3.5 w-3.5" />New Search</Button>
          </div>

          <QueryBlock platform="LinkedIn People Search" query={result.linkedin.query} explanation={result.linkedin.explanation} />
          <QueryBlock platform="Google X-Ray Search" query={result.google.query} explanation={result.google.explanation} />
          <QueryBlock platform="GitHub People Search" query={result.github.query} explanation={result.github.explanation} />
          <QueryBlock platform="Stack Overflow Talent" query={result.stackoverflow.query} explanation={result.stackoverflow.explanation} />

          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Alternative Role Titles to Search</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {result.semanticVariants.map((v, i) => (
                  <Badge key={i} variant="outline" className="cursor-pointer hover:bg-primary/10" onClick={() => { navigator.clipboard.writeText(v); toast.success("Copied"); }}>
                    {v}
                  </Badge>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Lightbulb className="h-4 w-4 text-amber-500" />Pro Tips</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {result.tips.map((t, i) => <div key={i} className="text-sm flex gap-2"><span className="text-amber-500 font-bold shrink-0">→</span>{t}</div>)}
              </CardContent>
            </Card>
          </div>

          {result.keywordAliases.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Keyword Synonyms to Expand Coverage</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {result.keywordAliases.map((ka, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <Badge className="shrink-0">{ka.skill}</Badge>
                    <div className="flex flex-wrap gap-1.5">
                      {ka.aliases.map((a, j) => <Badge key={j} variant="outline" className="text-xs">{a}</Badge>)}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
