import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Zap, Copy, Check, RefreshCw, AlertCircle, ChevronDown, ChevronRight,
  Plug, ArrowRight, Table2, Mail, Clock, Rss, ExternalLink, Shield,
  BookOpen, CheckCircle2, FileText, Star,
} from "lucide-react";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");
const TOKEN_KEY = "jobstuffs_token";

const AUTO_APPLY_ENDPOINT = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/webhooks/auto-apply`;
const LOOP_APPLY_ENDPOINT = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/webhooks/loop-apply`;

const TRIGGERS = [
  { icon: Table2, label: "Google Sheets — New Row", desc: "Paste jobs into a Google Sheet. Each new row triggers AutoApply." },
  { icon: Mail,   label: "Gmail — New Job Alert Email", desc: "Job alert emails from LinkedIn, Indeed, or Google Jobs → AutoApply." },
  { icon: Rss,    label: "RSS Feed — New Job Posting", desc: "Connect an Indeed / LinkedIn / company RSS feed directly." },
  { icon: Clock,  label: "Schedule — Daily / Weekly Batch", desc: "Run LoopApply on a cron schedule with a fixed list of target jobs." },
];

const BROWSER_NOTE = [
  { name: "Chrome",  note: "No extra setup — Zapier works from any browser or directly from your Zap dashboard." },
  { name: "Edge",    note: "Same as Chrome — Edge also supports the Zapier dashboard without any changes." },
  { name: "Firefox", note: "Fully supported — open zapier.com in Firefox and follow the same steps." },
  { name: "Opera",   note: "Fully supported — Zapier is browser-agnostic; Opera works exactly the same." },
];

function CopyField({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  function copy() {
    navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }
  return (
    <div className="space-y-1">
      {label && <Label className="text-xs text-muted-foreground">{label}</Label>}
      <div className="flex gap-2">
        <Input readOnly value={value} className="font-mono text-xs bg-muted" />
        <Button size="icon" variant="outline" onClick={copy} className="shrink-0 h-9 w-9">
          {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(n === 1);
  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <span className="flex items-center justify-center h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold shrink-0">{n}</span>
        <span className="font-medium text-sm flex-1">{title}</span>
        {open ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && <div className="px-4 pb-4 pt-1 space-y-3 border-t bg-muted/20">{children}</div>}
    </div>
  );
}

const PUBLISH_ENDPOINT = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/publish/blog`;
const TESTIMONIALS_ENDPOINT = `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/api/testimonials`;

export default function ZapierSetup() {
  const [webhookToken, setWebhookToken] = useState<string>("");
  const [publishToken, setPublishToken] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    const tk = localStorage.getItem(TOKEN_KEY);
    if (tk) { setLoggedIn(true); fetchToken(tk); }
  }, []);

  async function fetchToken(tk?: string) {
    const t = tk ?? localStorage.getItem(TOKEN_KEY);
    if (!t) { toast.error("Please log in first"); return; }
    setLoading(true);
    try {
      const [wh, pub] = await Promise.all([
        fetch(`${API}/api/webhooks/token`, { headers: { Authorization: `Bearer ${t}` } }).then(r => r.json()),
        fetch(`${API}/api/publish/token`, { headers: { Authorization: `Bearer ${t}` } }).then(r => r.json()),
      ]);
      if (wh.webhookToken) setWebhookToken(wh.webhookToken);
      if (pub.publishToken) setPublishToken(pub.publishToken);
    } catch { toast.error("Could not load tokens"); }
    setLoading(false);
  }

  const autoApplyPayload = JSON.stringify({
    jobTitle: "Software Engineer",
    company: "Acme Corp",
    jobDescription: "Paste the full job description here...",
    jobUrl: "https://jobs.acme.com/abc",
    jobLocation: "New York, NY",
  }, null, 2);

  const loopApplyPayload = JSON.stringify({
    jobs: [
      { jobTitle: "Frontend Developer", company: "TechCorp", jobDescription: "Job description text...", jobLocation: "Remote" },
      { jobTitle: "React Engineer", company: "StartupXYZ", jobDescription: "Job description text...", jobLocation: "San Francisco, CA" },
    ],
  }, null, 2);

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-xl bg-orange-100 dark:bg-orange-950">
          <Zap className="h-7 w-7 text-orange-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Zapier Automation</h1>
          <p className="text-muted-foreground text-sm">
            Connect Zapier to auto-trigger <strong>AutoApplyAI</strong> and <strong>LoopApplyAI</strong> from any source
          </p>
        </div>
        <Badge className="ml-auto bg-orange-500 text-white shrink-0">Beta</Badge>
      </div>

      {/* How it works */}
      <Card className="border-orange-200 bg-orange-50 dark:bg-orange-950/20 dark:border-orange-900">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-3">
            <BookOpen className="h-5 w-5 text-orange-500 mt-0.5 shrink-0" />
            <div className="text-sm text-orange-800 dark:text-orange-300 space-y-1">
              <p className="font-semibold">How it works</p>
              <p>
                Zapier acts as the trigger layer — it watches for new job postings (Google Sheets, RSS, Gmail, etc.) and
                sends them to your personal webhook URL below. JobstuffsAI receives the job, generates a tailored cover
                letter using your Autofill Profile + saved resume, and saves the application automatically.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Supported triggers */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Plug className="h-4 w-4" /> Supported Zapier Triggers
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TRIGGERS.map(({ icon: Icon, label, desc }) => (
            <div key={label} className="flex items-start gap-2.5 p-3 rounded-lg border bg-muted/30">
              <Icon className="h-4 w-4 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Webhook credentials */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Shield className="h-4 w-4" /> Your Webhook Credentials
          </CardTitle>
          <CardDescription>Use these in Zapier's "Webhooks by Zapier" action — they're unique to your account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!loggedIn && (
            <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Please <a href="/login" className="underline font-medium">log in</a> to view your webhook token.
            </div>
          )}
          {loggedIn && !webhookToken && (
            <Button onClick={() => fetchToken()} disabled={loading} className="gap-2">
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              {loading ? "Loading..." : "Generate Webhook Token"}
            </Button>
          )}
          {webhookToken && (
            <div className="space-y-3">
              <CopyField label="AutoApply Webhook URL" value={AUTO_APPLY_ENDPOINT} />
              <CopyField label="LoopApply Webhook URL" value={LOOP_APPLY_ENDPOINT} />
              <CopyField label="Webhook Token (x-webhook-token header)" value={webhookToken} />
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                Token loaded — this never expires. Keep it secret.
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Blog Publish Webhook */}
      <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-900">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4 text-blue-500" /> Blog Publish URL
          </CardTitle>
          <CardDescription>
            POST to this URL from any blog writer tool, CMS, or Zapier workflow to publish articles directly to your <a href="/blog" className="underline">Career Insights</a> page.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!loggedIn && (
            <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Please <a href="/login" className="underline font-medium">log in</a> to view your publish token.
            </div>
          )}
          {loggedIn && publishToken && (
            <div className="space-y-3">
              <CopyField label="Blog Publish URL (POST)" value={PUBLISH_ENDPOINT} />
              <CopyField label="Publish Token (x-publish-token header)" value={publishToken} />
              <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Example POST body</p>
                <pre className="text-xs font-mono text-foreground overflow-x-auto whitespace-pre-wrap">{JSON.stringify({
                  publishToken: "your_publish_token",
                  title: "How to Write a Standout Resume in 2026",
                  excerpt: "Short description shown on the blog listing page...",
                  content: "Full article content in plain text or markdown...",
                  author: "Jane Smith",
                  category: "Resume Tips",
                  featured: false,
                  readTime: "5 min read",
                }, null, 2)}</pre>
              </div>
              <div className="text-xs text-muted-foreground space-y-1">
                <p><strong>Required:</strong> <code className="bg-muted px-1 rounded">title</code></p>
                <p><strong>Optional:</strong> <code className="bg-muted px-1 rounded">excerpt</code>, <code className="bg-muted px-1 rounded">content</code>, <code className="bg-muted px-1 rounded">author</code>, <code className="bg-muted px-1 rounded">category</code>, <code className="bg-muted px-1 rounded">featured</code>, <code className="bg-muted px-1 rounded">tags</code>, <code className="bg-muted px-1 rounded">imageUrl</code>, <code className="bg-muted px-1 rounded">slug</code>, <code className="bg-muted px-1 rounded">readTime</code></p>
                <p className="flex items-center gap-1 text-green-600"><CheckCircle2 className="h-3.5 w-3.5" /> Posts appear instantly on <a href="/blog" className="underline">/blog</a></p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reviews / Testimonials URL */}
      <Card className="border-yellow-200 bg-yellow-50/50 dark:bg-yellow-950/20 dark:border-yellow-900">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Star className="h-4 w-4 text-yellow-500" /> Reviews & Testimonials
          </CardTitle>
          <CardDescription>
            Users submit reviews directly from the <a href="/testimonials" className="underline">Testimonials page</a>. You can also POST to the API to add reviews programmatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CopyField label="Submit Review URL (POST — no token required)" value={TESTIMONIALS_ENDPOINT} />
          <div className="rounded-lg border bg-muted/50 p-3 space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Example POST body</p>
            <pre className="text-xs font-mono text-foreground overflow-x-auto whitespace-pre-wrap">{JSON.stringify({
              name: "Jane Smith",
              role: "Software Engineer",
              company: "Landed at Acme Corp",
              rating: 5,
              text: "JobstuffsAI helped me land my dream role in just 3 weeks...",
            }, null, 2)}</pre>
          </div>
          <div className="text-xs text-muted-foreground space-y-1">
            <p><strong>Required:</strong> <code className="bg-muted px-1 rounded">name</code>, <code className="bg-muted px-1 rounded">text</code> (min 20 chars)</p>
            <p><strong>Optional:</strong> <code className="bg-muted px-1 rounded">role</code>, <code className="bg-muted px-1 rounded">company</code>, <code className="bg-muted px-1 rounded">rating</code> (1-5)</p>
            <p className="flex items-center gap-1 text-amber-600"><AlertCircle className="h-3.5 w-3.5" /> Reviews need admin approval before appearing — use <code className="bg-muted px-1 rounded">PATCH /api/testimonials/:id/approve</code> with your auth token.</p>
          </div>
        </CardContent>
      </Card>

      {/* AutoApply Zap setup */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Zap className="h-4 w-4 text-orange-500" />
            Set Up AutoApply Zap (1 job at a time)
          </CardTitle>
          <CardDescription>Best for: Google Sheets, Gmail job alerts, RSS feeds</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Step n={1} title='In Zapier, click "Create Zap"'>
            <p className="text-sm text-muted-foreground">
              Go to <a href="https://zapier.com" target="_blank" rel="noopener noreferrer" className="text-primary underline inline-flex items-center gap-1">zapier.com <ExternalLink className="h-3 w-3" /></a> and click <strong>+ Create → Zap</strong>. Works in Chrome, Edge, Firefox, and Opera.
            </p>
          </Step>
          <Step n={2} title="Choose your trigger (e.g. Google Sheets — New Spreadsheet Row)">
            <p className="text-sm text-muted-foreground">
              Popular triggers: <strong>Google Sheets › New Row</strong>, <strong>Gmail › New Email matching search</strong>,
              <strong> RSS by Zapier › New Item in Feed</strong>. Connect your account and set up the trigger fields.
            </p>
          </Step>
          <Step n={3} title='Add Action: "Webhooks by Zapier → POST"'>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>Search for <strong>Webhooks by Zapier</strong> and choose <strong>POST</strong>.</p>
              <ul className="list-disc pl-4 space-y-1">
                <li><strong>URL:</strong> paste your <em>AutoApply Webhook URL</em> above</li>
                <li><strong>Payload Type:</strong> JSON</li>
                <li><strong>Headers:</strong> <code className="bg-muted px-1 rounded text-xs">x-webhook-token</code> → paste your Webhook Token</li>
              </ul>
            </div>
          </Step>
          <Step n={4} title="Map Zapier fields to the JSON body">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Set the <strong>Data</strong> fields (map them from your trigger step):</p>
              <pre className="text-xs bg-muted rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">{autoApplyPayload}</pre>
              <p className="text-xs text-muted-foreground">All fields except <code>jobTitle</code>, <code>company</code>, and <code>jobDescription</code> are optional.</p>
            </div>
          </Step>
          <Step n={5} title='Test & turn on the Zap'>
            <p className="text-sm text-muted-foreground">
              Click <strong>Test step</strong>. You should see <code className="bg-muted px-1 rounded text-xs">"success": true</code> in the response.
              Then turn the Zap on — every new job row/email/RSS item will now auto-apply.
            </p>
          </Step>
        </CardContent>
      </Card>

      {/* LoopApply Zap setup */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-blue-500" />
            Set Up LoopApply Zap (batch — up to 10 jobs)
          </CardTitle>
          <CardDescription>Best for: Scheduled daily/weekly batches, pre-curated job lists</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Step n={1} title='Create a new Zap with trigger: "Schedule by Zapier"'>
            <p className="text-sm text-muted-foreground">
              Choose <strong>Schedule by Zapier › Every Day</strong> (or Every Week). Pick a time that suits you.
            </p>
          </Step>
          <Step n={2} title='Add Action: "Webhooks by Zapier → POST"'>
            <div className="space-y-2 text-sm text-muted-foreground">
              <ul className="list-disc pl-4 space-y-1">
                <li><strong>URL:</strong> paste your <em>LoopApply Webhook URL</em> above</li>
                <li><strong>Payload Type:</strong> JSON</li>
                <li><strong>Headers:</strong> <code className="bg-muted px-1 rounded text-xs">x-webhook-token</code> → paste your Webhook Token</li>
              </ul>
            </div>
          </Step>
          <Step n={3} title="Set the Data body with your job list">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Send an array of up to 10 jobs:</p>
              <pre className="text-xs bg-muted rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">{loopApplyPayload}</pre>
            </div>
          </Step>
          <Step n={4} title='Test & turn on'>
            <p className="text-sm text-muted-foreground">
              Test — you'll see <code className="bg-muted px-1 rounded text-xs">"applied": 2, "total": 2</code> in the response.
              Turn the Zap on and it runs automatically on your schedule.
            </p>
          </Step>
        </CardContent>
      </Card>

      {/* Browser support */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-green-500" /> Browser Support
          </CardTitle>
          <CardDescription>Zapier's dashboard works on all major browsers — the webhook calls are server-to-server so your browser doesn't matter at runtime.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {BROWSER_NOTE.map(({ name, note }) => (
            <div key={name} className="rounded-lg border p-3 space-y-1">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                <span className="font-semibold text-sm">{name}</span>
              </div>
              <p className="text-xs text-muted-foreground">{note}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Response reference */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">API Response Reference</CardTitle>
          <CardDescription>What JobstuffsAI returns after each webhook call</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1.5">AutoApply response</p>
            <pre className="text-xs bg-muted rounded-lg p-3">{`{
  "success": true,
  "applicationId": 42,
  "jobId": 17,
  "matchScore": 81,
  "coverLetter": "..."
}`}</pre>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1.5">LoopApply response</p>
            <pre className="text-xs bg-muted rounded-lg p-3">{`{
  "success": true,
  "total": 3,
  "applied": 3,
  "skipped": 0,
  "results": [...]
}`}</pre>
          </div>
        </CardContent>
      </Card>

      {/* CTA */}
      <div className="flex items-center gap-3">
        <a href="https://zapier.com/apps/webhook/integrations" target="_blank" rel="noopener noreferrer">
          <Button className="gap-2 bg-orange-500 hover:bg-orange-600 text-white">
            <ExternalLink className="h-4 w-4" /> Open Zapier
          </Button>
        </a>
        <a href="/autofill-profile">
          <Button variant="outline" className="gap-2">
            <ArrowRight className="h-4 w-4" /> Set Up Autofill Profile First
          </Button>
        </a>
      </div>
    </div>
  );
}
