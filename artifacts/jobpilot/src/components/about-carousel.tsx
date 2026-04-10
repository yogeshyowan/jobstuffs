import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, Rocket, Wand2, Brain, UserSearch, MessageSquareText, Network, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

/* ─── Infographic Components ─────────────────────────────────────── */

function Infographic1({ accent }: { accent: string }) {
  return (
    <div className="flex flex-col items-center gap-2 w-44">
      {[
        { emoji: "📄", label: "Your Resume" },
        { emoji: "🤖", label: "AI Analyses" },
        { emoji: "✅", label: "Perfect Match" },
      ].map((item, i) => (
        <div key={i} className="flex flex-col items-center">
          <div className="w-36 h-11 rounded-xl flex items-center gap-2.5 px-3 text-sm font-semibold"
            style={{ background: `${accent}18`, border: `1px solid ${accent}40`, color: accent }}>
            <span className="text-lg">{item.emoji}</span>
            <span className="text-xs">{item.label}</span>
          </div>
          {i < 2 && <div className="text-xl leading-none" style={{ color: accent }}>↓</div>}
        </div>
      ))}
    </div>
  );
}

function Infographic2({ accent }: { accent: string }) {
  const skills = [
    { name: "React", pct: 90, match: true },
    { name: "TypeScript", pct: 80, match: true },
    { name: "AWS", pct: 35, match: false },
    { name: "Docker", pct: 20, match: false },
  ];
  return (
    <div className="w-44 space-y-1.5">
      <div className="text-xs font-bold mb-2" style={{ color: accent }}>ATS Match Score</div>
      <div className="flex items-end gap-2 mb-3">
        <span className="text-3xl font-black text-white leading-none">94</span>
        <span className="text-lg text-white/60 mb-0.5">%</span>
        <span className="text-xs ml-1 mb-1" style={{ color: accent }}>↑ from 41%</span>
      </div>
      {skills.map(s => (
        <div key={s.name} className="space-y-0.5">
          <div className="flex justify-between text-[10px]" style={{ color: accent }}>
            <span>{s.name}</span>
            <span>{s.match ? "✓" : "✗"}</span>
          </div>
          <div className="h-1.5 rounded-full" style={{ background: `${accent}20` }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${s.pct}%`, background: s.match ? accent : "#ef444488" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Infographic3({ accent }: { accent: string }) {
  const skills = [
    { name: "Leadership",   have: true  },
    { name: "AWS",          have: false },
    { name: "React",        have: true  },
    { name: "Docker",       have: false },
    { name: "SQL",          have: true  },
    { name: "Kubernetes",   have: false },
  ];
  return (
    <div className="w-44">
      <div className="text-xs font-bold mb-2" style={{ color: accent }}>Skill Gap Report</div>
      <div className="grid grid-cols-2 gap-1">
        {skills.map(s => (
          <div key={s.name} className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-medium"
            style={{ background: s.have ? `${accent}20` : "#ef444420", border: `1px solid ${s.have ? accent + "44" : "#ef444444"}`, color: s.have ? accent : "#ef4444" }}>
            <span>{s.have ? "✓" : "✗"}</span>
            <span className="truncate">{s.name}</span>
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2">
        <div className="flex items-center gap-1 text-[9px]" style={{ color: accent }}><span className="w-2 h-2 rounded-full inline-block" style={{ background: accent }} /> 3 matched</div>
        <div className="flex items-center gap-1 text-[9px] text-red-400"><span className="w-2 h-2 rounded-full inline-block bg-red-400" /> 3 missing</div>
      </div>
    </div>
  );
}

function Infographic4({ accent }: { accent: string }) {
  const candidates = [
    { name: "Alex M.", score: 97, role: "Full Stack Dev" },
    { name: "Priya S.", score: 94, role: "React Engineer" },
    { name: "Jordan K.", score: 88, role: "Frontend Lead" },
  ];
  return (
    <div className="w-44 space-y-1.5">
      <div className="px-2 py-1.5 rounded-lg text-[9px] font-mono mb-2"
        style={{ background: `${accent}15`, border: `1px solid ${accent}30`, color: accent }}>
        "React" AND ("Node" OR "Python") AND "5+ years"
      </div>
      {candidates.map((c, i) => (
        <div key={i} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg"
          style={{ background: `${accent}15`, border: `1px solid ${accent}25` }}>
          <div>
            <div className="text-[10px] font-bold text-white">{c.name}</div>
            <div className="text-[9px]" style={{ color: accent }}>{c.role}</div>
          </div>
          <div className="text-xs font-black" style={{ color: accent }}>{c.score}%</div>
        </div>
      ))}
    </div>
  );
}

function Infographic5({ accent }: { accent: string }) {
  const faqs = [
    "Tell me about yourself",
    "Why this role?",
    "Biggest weakness?",
    "Where in 5 years?",
  ];
  return (
    <div className="w-44 space-y-1.5">
      <div className="text-xs font-bold mb-1.5" style={{ color: accent }}>4 AI-Generated FAQs</div>
      {faqs.map((q, i) => (
        <div key={i} className="px-2.5 py-1.5 rounded-lg"
          style={{ background: `${accent}15`, border: `1px solid ${accent}30` }}>
          <div className="text-[9px] font-semibold" style={{ color: accent }}>Q{i + 1}.</div>
          <div className="text-[9px] text-white/80 leading-snug">{q}</div>
        </div>
      ))}
    </div>
  );
}

function Infographic6({ accent }: { accent: string }) {
  const nodes = [
    { label: "You",       x: 88,  y: 88,  size: 28, main: true },
    { label: "HR Mgr",   x: 20,  y: 25,  size: 20 },
    { label: "CTO",      x: 156, y: 25,  size: 20 },
    { label: "Recruiter",x: 8,   y: 110, size: 18 },
    { label: "Dev Lead", x: 162, y: 110, size: 18 },
    { label: "Referral", x: 78,  y: 158, size: 18 },
  ];
  const edges = [[0,1],[0,2],[0,3],[0,4],[0,5],[1,3],[2,4]];
  return (
    <div className="w-44 flex flex-col items-center gap-1">
      <div className="text-xs font-bold" style={{ color: accent }}>Your Network</div>
      <svg viewBox="0 0 180 185" className="w-40 h-40">
        {edges.map(([a,b],i) => (
          <line key={i} x1={nodes[a].x} y1={nodes[a].y} x2={nodes[b].x} y2={nodes[b].y}
            stroke={accent} strokeWidth="1" strokeOpacity="0.35" />
        ))}
        {nodes.map((n, i) => (
          <g key={i}>
            <circle cx={n.x} cy={n.y} r={n.size / 2}
              fill={n.main ? accent : `${accent}30`}
              stroke={accent} strokeWidth={n.main ? 2 : 1} strokeOpacity={n.main ? 1 : 0.5} />
            <text x={n.x} y={n.y + n.size / 2 + 9} textAnchor="middle" fontSize="7.5"
              fill={accent} fillOpacity="0.85" fontWeight={n.main ? "700" : "500"}>{n.label}</text>
          </g>
        ))}
      </svg>
      <div className="text-[9px]" style={{ color: accent }}>5 connections tracked</div>
    </div>
  );
}

function Infographic7({ accent }: { accent: string }) {
  const stats = [
    { value: "8",   label: "AI Tools" },
    { value: "5",   label: "Templates" },
    { value: "7+",  label: "Job Boards" },
    { value: "100%", label: "AI-Powered" },
  ];
  return (
    <div className="w-44 space-y-2">
      <div className="text-xs font-bold mb-1" style={{ color: accent }}>What's Inside</div>
      <div className="grid grid-cols-2 gap-1.5">
        {stats.map(s => (
          <div key={s.label} className="flex flex-col items-center py-2 rounded-xl"
            style={{ background: `${accent}15`, border: `1px solid ${accent}30` }}>
            <span className="text-xl font-black leading-none" style={{ color: accent }}>{s.value}</span>
            <span className="text-[9px] text-white/65 mt-0.5 text-center leading-tight">{s.label}</span>
          </div>
        ))}
      </div>
      <div className="text-center px-2 py-1.5 rounded-lg text-[10px] font-semibold"
        style={{ background: accent, color: "#1e1b4b" }}>
        jobstuffs.site
      </div>
    </div>
  );
}

const INFOGRAPHICS = [Infographic1, Infographic2, Infographic3, Infographic4, Infographic5, Infographic6, Infographic7];

/* ─── Slide Data ─────────────────────────────────────────────────── */

const SLIDES = [
  {
    id: 1,
    tag: "Welcome to JobStuffs AI",
    headline: "Tailor. Apply. Succeed.",
    body: "Stop rewriting resumes manually. JobStuffs AI is your end-to-end job intelligence platform — built to give job seekers and recruiters an unfair advantage.",
    cta: { label: "Explore the Tools", href: "#tools" },
    icon: Rocket,
    from: "#1e3a8a", to: "#3b82f6", accent: "#93c5fd", number: "01",
  },
  {
    id: 2,
    tag: "ResumeAdjustAI · ResumeBuilderAI",
    headline: "Resumes That Actually Get Interviews",
    body: "Build a professional resume from scratch or auto-tailor your existing one to any job posting. AI rewrites your bullet points, writes your summary, and optimises for ATS — in seconds.",
    cta: { label: "Try ResumeBuilderAI", href: "/resume-builder" },
    icon: Wand2,
    from: "#064e3b", to: "#16a34a", accent: "#86efac", number: "02",
  },
  {
    id: 3,
    tag: "FindSkillGapsAI",
    headline: "Know Your Gaps. Fix Them Fast.",
    body: "Upload your resume and any job description. Get an instant gap report with your matching score, missing skills, and a personalised upskill roadmap — before you even apply.",
    cta: { label: "Analyse My Skills", href: "/skills" },
    icon: Brain,
    from: "#78350f", to: "#d97706", accent: "#fde68a", number: "03",
  },
  {
    id: 4,
    tag: "FindCandidatesAI",
    headline: "Recruiters: Find the Right Hire Instantly",
    body: "Paste a job description and let AI extract role requirements, generate Boolean search strings, and surface candidates across LinkedIn, Naukri, GitHub, and more — all in one click.",
    cta: { label: "Search Candidates", href: "/jobs" },
    icon: UserSearch,
    from: "#3b0764", to: "#7c3aed", accent: "#c4b5fd", number: "04",
  },
  {
    id: 5,
    tag: "InterviewFAQAI",
    headline: "Walk In Prepared. Walk Out Confident.",
    body: "Upload your resume and the JD. AI identifies the exact skills the interviewer will probe, generates the most likely questions, and gives you model answers — tailored specifically to you.",
    cta: { label: "Prep for Interview", href: "/interview-faq-ai" },
    icon: MessageSquareText,
    from: "#134e4a", to: "#0d9488", accent: "#99f6e4", number: "05",
  },
  {
    id: 6,
    tag: "AI Network Search",
    headline: "Your Career Network, Organised",
    body: "Stop losing track of warm leads. Manage recruiter outreach, hiring manager connections, and referral pipelines in one place — so no opportunity slips through the cracks.",
    cta: { label: "Manage My Network", href: "/contacts" },
    icon: Network,
    from: "#831843", to: "#db2777", accent: "#fbcfe8", number: "06",
  },
  {
    id: 7,
    tag: "Your Career Command Centre",
    headline: "Smarter Hiring Starts Here",
    body: "Whether you're a job seeker or a recruiter, JobStuffs AI puts powerful AI tools at your fingertips — so you can move faster, smarter, and with more confidence than everyone else.",
    cta: { label: "Get Started Free", href: "/ai-search" },
    icon: Sparkles,
    from: "#1e1b4b", to: "#4f46e5", accent: "#a5b4fc", number: "07",
  },
];

/* ─── Carousel ───────────────────────────────────────────────────── */

export function AboutCarousel() {
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState<"left" | "right">("right");

  const goTo = useCallback((idx: number, dir: "left" | "right" = "right") => {
    if (animating) return;
    setDirection(dir);
    setAnimating(true);
    setTimeout(() => { setCurrent(idx); setAnimating(false); }, 280);
  }, [animating]);

  const next = useCallback(() => goTo((current + 1) % SLIDES.length, "right"), [current, goTo]);
  const prev = useCallback(() => goTo((current - 1 + SLIDES.length) % SLIDES.length, "left"), [current, goTo]);

  useEffect(() => {
    const t = setInterval(next, 5500);
    return () => clearInterval(t);
  }, [next]);

  const slide = SLIDES[current];
  const IconComp = slide.icon;
  const InfographicComp = INFOGRAPHICS[current];

  return (
    <div className="relative rounded-2xl overflow-hidden shadow-xl select-none" style={{ minHeight: 300 }}>
      {/* Background */}
      <div className="absolute inset-0 transition-opacity duration-300"
        style={{ background: `linear-gradient(135deg, ${slide.from} 0%, ${slide.to} 100%)`, opacity: animating ? 0 : 1 }} />

      {/* Decorative blobs */}
      <div className="absolute -top-16 -right-20 w-72 h-72 rounded-full opacity-[0.08]" style={{ background: slide.accent }} />
      <div className="absolute -bottom-20 left-0 w-56 h-56 rounded-full opacity-[0.06]" style={{ background: slide.accent }} />

      {/* Content row */}
      <div
        className="relative z-10 flex flex-col md:flex-row items-center gap-6 p-7 md:p-9 transition-all duration-280"
        style={{ opacity: animating ? 0 : 1, transform: animating ? `translateX(${direction === "right" ? "20px" : "-20px"})` : "translateX(0)" }}
      >
        {/* Left: icon + number */}
        <div className="flex-shrink-0 flex flex-col items-center gap-2">
          <div className="w-20 h-20 rounded-2xl flex items-center justify-center shadow-lg"
            style={{ background: `${slide.accent}1a`, border: `2px solid ${slide.accent}35` }}>
            <IconComp style={{ color: slide.accent }} className="w-10 h-10" />
          </div>
          <span className="text-4xl font-black opacity-20 text-white leading-none">{slide.number}</span>
        </div>

        {/* Middle: text */}
        <div className="flex-1 text-white text-center md:text-left min-w-0">
          <p className="text-[10px] font-bold tracking-widest uppercase mb-2 opacity-70" style={{ color: slide.accent }}>{slide.tag}</p>
          <h2 className="text-xl md:text-2xl font-extrabold leading-tight mb-2.5">{slide.headline}</h2>
          <p className="text-sm opacity-85 leading-relaxed mb-4 max-w-md">{slide.body}</p>
          <Link href={slide.cta.href}>
            <button
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg font-semibold text-sm transition-all hover:scale-105 active:scale-95 shadow-md"
              style={{ background: slide.accent, color: slide.from }}
            >
              {slide.cta.label} →
            </button>
          </Link>
        </div>

        {/* Right: infographic */}
        <div className="hidden md:flex flex-shrink-0 items-center justify-center pr-2">
          <InfographicComp accent={slide.accent} />
        </div>
      </div>

      {/* Navigation controls */}
      <div className="absolute bottom-4 right-4 flex items-center gap-2 z-20">
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-white hover:bg-white/20" onClick={prev}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex gap-1.5">
          {SLIDES.map((_, i) => (
            <button key={i} onClick={() => goTo(i, i > current ? "right" : "left")}
              className="h-1.5 rounded-full transition-all duration-300"
              style={{ width: i === current ? 20 : 6, background: i === current ? slide.accent : "rgba(255,255,255,0.35)" }} />
          ))}
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-white hover:bg-white/20" onClick={next}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10 z-20">
        <div className="h-full" style={{ width: `${((current + 1) / SLIDES.length) * 100}%`, background: slide.accent, transition: "width 5.5s linear" }} />
      </div>
    </div>
  );
}
