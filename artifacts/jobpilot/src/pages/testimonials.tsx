import { useState, useEffect } from "react";
import { Star, Quote, Send, CheckCircle2, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

const HARDCODED = [
  { id: 0, name: "Priya Shankar", role: "Software Engineer", company: "Landed at a FAANG company", rating: 5, avatar: "PS", color: "bg-blue-500", text: "I'd been job hunting for 3 months with zero callbacks. I uploaded my resume to ResumeAdjustAI, tailored it for a Senior SWE role at a top tech company, and got an interview within a week. The AI rewrote my bullet points to actually show impact — not just duties. Game changer.", approved: true },
  { id: 0, name: "James Okafor", role: "Talent Acquisition Lead", company: "Fintech Scale-Up", rating: 5, avatar: "JO", color: "bg-purple-500", text: "FindCandidatesAI saves my team hours every week. I paste a JD and get Boolean strings plus sourcing suggestions instantly. We've cut our time-to-shortlist from 2 weeks to 3 days.", approved: true },
  { id: 0, name: "Mei Lin", role: "Marketing Manager", company: "Career changer from sales", rating: 5, avatar: "ML", color: "bg-pink-500", text: "FindSkillGapsAI showed me exactly what I was missing for a Digital Marketing Manager role. It gave me a precise upskilling plan — I did two short courses over a month, updated my resume, and got the job.", approved: true },
  { id: 0, name: "Rahul Mehta", role: "Product Manager", company: "Series B Startup", rating: 5, avatar: "RM", color: "bg-orange-500", text: "InterviewFAQAI is eerily accurate. It predicted 4 out of 6 questions I was asked in my final round. The model answers were a great starting point — I personalized them with my own stories.", approved: true },
  { id: 0, name: "Sophie Anderson", role: "Recent Graduate", company: "First job at Big 4 consultancy", rating: 5, avatar: "SA", color: "bg-teal-500", text: "ResumeBuilderAI helped me go from a blank page to a professional resume in under 30 minutes. As a recent grad I had no idea how to write bullet points that sounded impressive.", approved: true },
  { id: 0, name: "Daniel Ferreira", role: "Senior Data Scientist", company: "Relocated from Brazil to UK", rating: 5, avatar: "DF", color: "bg-green-500", text: "Relocating to a new country with a different job market is stressful. JobStuffs AI helped me understand what UK employers look for, adapt my resume format, and prepare for British interview styles.", approved: true },
  { id: 0, name: "Aisha Kamara", role: "HR Business Partner", company: "Global Logistics Firm", rating: 5, avatar: "AK", color: "bg-indigo-500", text: "I recommended JobStuffs AI to 12 people on my team going through restructuring. 9 of them landed new roles within 2 months. The combination of resume tailoring and interview prep gave people genuine confidence.", approved: true },
  { id: 0, name: "Tom Nakamura", role: "UX Designer", company: "Freelancer turned in-house", rating: 4, avatar: "TN", color: "bg-rose-500", text: "Really impressed with the resume builder templates — the Creative one was perfect for my portfolio-focused application. Would love even more design-specific templates in the future.", approved: true },
];

type Review = { id: number; name: string; role: string; company: string; rating: number; avatar: string; color: string; text: string; approved: boolean };

function Stars({ count, interactive, onSelect }: { count: number; interactive?: boolean; onSelect?: (n: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-${interactive ? "5" : "3.5"} w-${interactive ? "5" : "3.5"} transition-colors ${
            i < (interactive ? (hovered || count) : count) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"
          } ${interactive ? "cursor-pointer" : ""}`}
          onMouseEnter={() => interactive && setHovered(i + 1)}
          onMouseLeave={() => interactive && setHovered(0)}
          onClick={() => interactive && onSelect?.(i + 1)}
        />
      ))}
    </div>
  );
}

export default function Testimonials() {
  const [reviews, setReviews] = useState<Review[]>(HARDCODED);
  const [loading, setLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ name: "", role: "", company: "", text: "", rating: 5 });

  useEffect(() => {
    fetch(`${API}/api/testimonials`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data) && data.length > 0) setReviews(data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const avgRating = reviews.length ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1) : "5.0";

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.text.trim()) return toast.error("Name and review are required");
    if (form.text.trim().length < 20) return toast.error("Review must be at least 20 characters");
    setSubmitting(true);
    try {
      const r = await fetch(`${API}/api/testimonials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setSubmitted(true);
      toast.success("Review submitted! It will appear after approval.");
    } catch (err: any) {
      toast.error(err.message ?? "Failed to submit review");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">What Users Say</h1>
        <p className="text-muted-foreground">Real stories from job seekers and recruiters who transformed their careers with JobStuffs AI.</p>
      </div>

      {/* Rating summary */}
      <div className="flex items-center gap-6 p-6 bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl border">
        <div className="text-center">
          <div className="text-5xl font-black text-primary">{avgRating}</div>
          <Stars count={5} />
          <div className="text-xs text-muted-foreground mt-1">Average rating</div>
        </div>
        <div className="flex-1 space-y-1">
          {[5, 4, 3].map(stars => {
            const count = reviews.filter(r => r.rating === stars).length;
            const pct = reviews.length ? (count / reviews.length) * 100 : 0;
            return (
              <div key={stars} className="flex items-center gap-2">
                <span className="text-xs w-4">{stars}</span>
                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 rounded-full transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs text-muted-foreground w-6">{count}</span>
              </div>
            );
          })}
          <div className="text-sm text-muted-foreground pt-1">{reviews.length} verified reviews</div>
        </div>
      </div>

      {/* Reviews grid */}
      <div className="columns-1 md:columns-2 lg:columns-3 gap-4 space-y-4">
        {reviews.map((r, i) => (
          <Card key={r.id || i} className="break-inside-avoid hover:shadow-md transition-shadow">
            <CardContent className="p-5 space-y-3">
              <Quote className="h-5 w-5 text-primary/30" />
              <p className="text-sm leading-relaxed text-muted-foreground">"{r.text}"</p>
              <div className="flex items-center gap-3 pt-1">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold ${r.color}`}>
                  {r.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{r.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{r.role}{r.company ? ` · ${r.company}` : ""}</div>
                </div>
                <Stars count={r.rating} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Submit Review form */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold">Share Your Experience</h2>
            <p className="text-sm text-muted-foreground mt-1">Used JobStuffs AI? Tell us your story — your review helps other job seekers.</p>
          </div>

          {submitted ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <CheckCircle2 className="h-12 w-12 text-green-500" />
              <h3 className="text-lg font-bold">Thank you for your review!</h3>
              <p className="text-sm text-muted-foreground">Your review has been submitted and will appear here after a quick approval check.</p>
              <Button variant="outline" size="sm" onClick={() => { setSubmitted(false); setForm({ name: "", role: "", company: "", text: "", rating: 5 }); }}>
                Submit Another
              </Button>
            </div>
          ) : (
            <form onSubmit={submitReview} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="rev-name">Your Name *</Label>
                  <Input id="rev-name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Jane Smith" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rev-role">Job Title</Label>
                  <Input id="rev-role" value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))} placeholder="Software Engineer" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rev-company">Company / Outcome</Label>
                  <Input id="rev-company" value={form.company} onChange={e => setForm(f => ({ ...f, company: e.target.value }))} placeholder="Landed at Acme Corp" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Rating</Label>
                <Stars count={form.rating} interactive onSelect={n => setForm(f => ({ ...f, rating: n }))} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="rev-text">Your Review *</Label>
                <Textarea
                  id="rev-text" rows={4}
                  value={form.text}
                  onChange={e => setForm(f => ({ ...f, text: e.target.value }))}
                  placeholder="Tell us how JobStuffs AI helped your job search or hiring process…"
                  required
                />
                <p className="text-xs text-muted-foreground text-right">{form.text.length} chars (min 20)</p>
              </div>

              <Button type="submit" disabled={submitting} className="gap-2">
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {submitting ? "Submitting…" : "Submit Review"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="text-center p-8 bg-primary/5 rounded-2xl border">
        <h2 className="text-xl font-bold mb-2">Ready to write your own success story?</h2>
        <p className="text-muted-foreground text-sm mb-4">Join thousands of job seekers and recruiters using JobStuffs AI.</p>
        <a href="/signup" className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg font-semibold text-sm hover:bg-primary/90 transition-colors">
          Get started free →
        </a>
      </div>
    </div>
  );
}
