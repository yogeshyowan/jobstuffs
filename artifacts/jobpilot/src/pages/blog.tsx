import { Link } from "wouter";
import { Calendar, Clock, ArrowRight, Tag } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const POSTS = [
  {
    slug: "ai-resume-tailoring-guide",
    title: "How to Use AI to Tailor Your Resume for Every Job Application",
    excerpt: "Generic resumes get ignored. Here's a step-by-step guide to using ResumeAdjustAI to customise your resume for each role — and why it dramatically increases your callback rate.",
    category: "Resume Tips",
    date: "8 April 2026",
    readTime: "6 min read",
    color: "bg-blue-500",
    featured: true,
  },
  {
    slug: "skill-gap-analysis",
    title: "Skill Gap Analysis: The One Step Most Job Seekers Skip",
    excerpt: "Applying without knowing your gaps is like driving blindfolded. We break down how to run a skill gap analysis before every application and why it changes your preparation strategy completely.",
    category: "Career Strategy",
    date: "5 April 2026",
    readTime: "5 min read",
    color: "bg-amber-500",
    featured: true,
  },
  {
    slug: "boolean-search-recruiters",
    title: "Boolean Search for Recruiters: How to Find the Perfect Candidate in 2026",
    excerpt: "Advanced Boolean search has evolved. AI can now generate complex search strings in seconds. Learn how FindCandidatesAI builds them for you and how to refine them for niche roles.",
    category: "Recruiter Tools",
    date: "2 April 2026",
    readTime: "7 min read",
    color: "bg-purple-500",
    featured: false,
  },
  {
    slug: "interview-prep-with-ai",
    title: "Stop Guessing Interview Questions — Use AI to Predict Them",
    excerpt: "Interviewers are more predictable than you think. We explore how AI analyses job descriptions to surface the questions you're most likely to face — and how to craft standout answers.",
    category: "Interview Prep",
    date: "29 March 2026",
    readTime: "8 min read",
    color: "bg-teal-500",
    featured: false,
  },
  {
    slug: "ats-resume-guide",
    title: "ATS Optimisation: Why Your Perfect Resume Gets Rejected Before a Human Reads It",
    excerpt: "75% of resumes are rejected by ATS before a recruiter ever sees them. Here's exactly how ATS systems work and how to format your resume to pass every filter.",
    category: "Resume Tips",
    date: "25 March 2026",
    readTime: "9 min read",
    color: "bg-green-500",
    featured: false,
  },
  {
    slug: "networking-for-introverts",
    title: "Networking for Introverts: A Data-Driven Approach That Actually Works",
    excerpt: "Most networking advice is designed for extroverts. We share an alternative strategy using warm outreach, structured follow-ups, and AI-assisted connection management — no awkward small talk required.",
    category: "Networking",
    date: "20 March 2026",
    readTime: "6 min read",
    color: "bg-pink-500",
    featured: false,
  },
  {
    slug: "career-change-2026",
    title: "Career Change in 2026: How to Make the Leap With AI on Your Side",
    excerpt: "Changing industries is harder than it looks — but not as hard as most people think. We outline a realistic 90-day career change plan using JobStuffs AI tools from skill mapping to first interview.",
    category: "Career Strategy",
    date: "15 March 2026",
    readTime: "10 min read",
    color: "bg-indigo-500",
    featured: false,
  },
  {
    slug: "cover-letter-mistakes",
    title: "7 Cover Letter Mistakes That Kill Your Application Instantly",
    excerpt: "Most cover letters make the same critical errors. Learn the seven most common mistakes — and how AI can help you write a letter that actually makes recruiters stop scrolling.",
    category: "Resume Tips",
    date: "10 March 2026",
    readTime: "5 min read",
    color: "bg-rose-500",
    featured: false,
  },
];

const CATEGORIES = ["All", "Resume Tips", "Career Strategy", "Interview Prep", "Recruiter Tools", "Networking"];

export default function Blog() {
  const featured = POSTS.filter(p => p.featured);
  const rest = POSTS.filter(p => !p.featured);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Career Insights</h1>
        <p className="text-muted-foreground">Expert guides, strategies, and tips to accelerate your job search and hiring process.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map(cat => (
          <Badge key={cat} variant={cat === "All" ? "default" : "secondary"} className="cursor-pointer hover:bg-primary hover:text-primary-foreground transition-colors text-xs">
            {cat}
          </Badge>
        ))}
      </div>

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Featured</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {featured.map(post => (
            <Card key={post.slug} className="group hover:shadow-lg transition-shadow cursor-pointer">
              <CardContent className="p-6 space-y-4">
                <div className={`w-12 h-1 rounded-full ${post.color}`} />
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary" className="text-[10px]">
                    <Tag className="h-2.5 w-2.5 mr-1" />{post.category}
                  </Badge>
                </div>
                <h3 className="text-lg font-bold leading-snug group-hover:text-primary transition-colors">
                  {post.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{post.excerpt}</p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{post.date}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{post.readTime}</span>
                  </div>
                  <span className="flex items-center gap-1 text-primary font-medium group-hover:gap-2 transition-all">
                    Read <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">More Articles</h2>
        <div className="space-y-3">
          {rest.map(post => (
            <Card key={post.slug} className="group hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  <div className={`w-1 rounded-full self-stretch ${post.color} shrink-0`} />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="secondary" className="text-[10px]">
                        <Tag className="h-2.5 w-2.5 mr-1" />{post.category}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{post.date} · {post.readTime}</span>
                    </div>
                    <h3 className="font-semibold text-sm leading-snug group-hover:text-primary transition-colors">{post.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{post.excerpt}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0 mt-1" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="text-center p-8 bg-primary/5 rounded-2xl border">
        <h2 className="text-xl font-bold mb-2">Never miss a career insight</h2>
        <p className="text-muted-foreground text-sm mb-4">Join our newsletter for weekly tips on job search, AI tools, and career growth.</p>
        <div className="flex gap-2 max-w-sm mx-auto">
          <input type="email" placeholder="your@email.com"
            className="flex-1 px-3 py-2 text-sm border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary" />
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors whitespace-nowrap">
            Subscribe
          </button>
        </div>
      </div>
    </div>
  );
}
