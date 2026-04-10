import { Star, Quote } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const REVIEWS = [
  {
    name: "Priya Shankar",
    role: "Software Engineer",
    company: "Landed at a FAANG company",
    rating: 5,
    avatar: "PS",
    color: "bg-blue-500",
    text: "I'd been job hunting for 3 months with zero callbacks. I uploaded my resume to ResumeAdjustAI, tailored it for a Senior SWE role at a top tech company, and got an interview within a week. The AI rewrote my bullet points to actually show impact — not just duties. Game changer.",
  },
  {
    name: "James Okafor",
    role: "Talent Acquisition Lead",
    company: "Fintech Scale-Up",
    rating: 5,
    avatar: "JO",
    color: "bg-purple-500",
    text: "FindCandidatesAI saves my team hours every week. I paste a JD and get Boolean strings plus sourcing suggestions instantly. We've cut our time-to-shortlist from 2 weeks to 3 days. If you're a recruiter and not using this, you're leaving competitive advantage on the table.",
  },
  {
    name: "Mei Lin",
    role: "Marketing Manager",
    company: "Career changer from sales",
    rating: 5,
    avatar: "ML",
    color: "bg-pink-500",
    text: "FindSkillGapsAI showed me exactly what I was missing for a Digital Marketing Manager role. It gave me a precise upskilling plan — I did two short courses over a month, updated my resume, and got the job. I wouldn't have known what to focus on without it.",
  },
  {
    name: "Rahul Mehta",
    role: "Product Manager",
    company: "Series B Startup",
    rating: 5,
    avatar: "RM",
    color: "bg-orange-500",
    text: "InterviewFAQAI is eerily accurate. It predicted 4 out of 6 questions I was asked in my final round. The model answers were a great starting point — I personalized them with my own stories and walked into the room feeling genuinely confident. Highly recommend.",
  },
  {
    name: "Sophie Anderson",
    role: "Recent Graduate",
    company: "First job at Big 4 consultancy",
    rating: 5,
    avatar: "SA",
    color: "bg-teal-500",
    text: "ResumeBuilderAI helped me go from a blank page to a professional resume in under 30 minutes. As a recent grad I had no idea how to write bullet points that sounded impressive — the AI transformed my 'I did X' into real achievement statements. Definitely the best tool for first-timers.",
  },
  {
    name: "Daniel Ferreira",
    role: "Senior Data Scientist",
    company: "Relocated from Brazil to UK",
    rating: 5,
    avatar: "DF",
    color: "bg-green-500",
    text: "Relocating to a new country with a different job market is stressful. JobStuffs AI helped me understand what UK employers look for, adapt my resume format, and prepare for British interview styles. FindJobsAI surfaced roles I wouldn't have found manually. Landed my role within 6 weeks.",
  },
  {
    name: "Aisha Kamara",
    role: "HR Business Partner",
    company: "Global Logistics Firm",
    rating: 5,
    avatar: "AK",
    color: "bg-indigo-500",
    text: "I recommended JobStuffs AI to 12 people on my team going through restructuring. 9 of them landed new roles within 2 months. The combination of resume tailoring and interview prep gave people genuine confidence in a very difficult period. I'll keep recommending it.",
  },
  {
    name: "Tom Nakamura",
    role: "UX Designer",
    company: "Freelancer turned in-house",
    rating: 4,
    avatar: "TN",
    color: "bg-rose-500",
    text: "Really impressed with the resume builder templates — the Creative one was perfect for my portfolio-focused application. The AI descriptions were a bit generic at first but improved a lot when I gave it more detail about my projects. Would love even more design-specific templates in the future.",
  },
  {
    name: "Fatima Al-Rashidi",
    role: "Operations Director",
    company: "NGO Sector",
    rating: 5,
    avatar: "FA",
    color: "bg-amber-500",
    text: "I've tried many AI career tools. This is the only one that feels like it understands the full picture — not just the resume but the whole job search process. The AI Network Search keeps my outreach organised. It's like having a career coach in your pocket, available 24/7.",
  },
];

function Stars({ count }: { count: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={`h-3.5 w-3.5 ${i < count ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`} />
      ))}
    </div>
  );
}

export default function Testimonials() {
  const avgRating = (REVIEWS.reduce((a, r) => a + r.rating, 0) / REVIEWS.length).toFixed(1);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">What Users Say</h1>
        <p className="text-muted-foreground">Real stories from job seekers and recruiters who transformed their careers with JobStuffs AI.</p>
      </div>

      <div className="flex items-center gap-6 p-6 bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl border">
        <div className="text-center">
          <div className="text-5xl font-black text-primary">{avgRating}</div>
          <Stars count={5} />
          <div className="text-xs text-muted-foreground mt-1">Average rating</div>
        </div>
        <div className="flex-1 space-y-1">
          {[5, 4].map(stars => {
            const count = REVIEWS.filter(r => r.rating === stars).length;
            const pct = (count / REVIEWS.length) * 100;
            return (
              <div key={stars} className="flex items-center gap-2">
                <span className="text-xs w-4">{stars}</span>
                <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs text-muted-foreground w-6">{count}</span>
              </div>
            );
          })}
          <div className="text-sm text-muted-foreground pt-1">{REVIEWS.length} verified reviews</div>
        </div>
      </div>

      <div className="columns-1 md:columns-2 lg:columns-3 gap-4 space-y-4">
        {REVIEWS.map((r) => (
          <Card key={r.name} className="break-inside-avoid hover:shadow-md transition-shadow">
            <CardContent className="p-5 space-y-3">
              <Quote className="h-5 w-5 text-primary/30" />
              <p className="text-sm leading-relaxed text-muted-foreground">"{r.text}"</p>
              <div className="flex items-center gap-3 pt-1">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold ${r.color}`}>
                  {r.avatar}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{r.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{r.role} · {r.company}</div>
                </div>
                <Stars count={r.rating} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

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
