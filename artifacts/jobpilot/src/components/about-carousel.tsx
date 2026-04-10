import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, Rocket, Wand2, Brain, UserSearch, MessageSquareText, Network, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

const SLIDES = [
  {
    id: 1,
    tag: "Welcome to JobStuffs AI",
    headline: "Tailor. Apply. Succeed.",
    body: "Stop rewriting resumes manually. JobStuffs AI is your end-to-end job intelligence platform — built to give job seekers and recruiters an unfair advantage.",
    cta: { label: "Explore the Tools", href: "#tools" },
    icon: Rocket,
    from: "#1e3a8a",
    to: "#3b82f6",
    accent: "#93c5fd",
    number: "01",
  },
  {
    id: 2,
    tag: "ResumeAdjustAI · ResumeBuilderAI",
    headline: "Resumes That Actually Get Interviews",
    body: "Build a professional resume from scratch or auto-tailor your existing one to any job posting. AI rewrites your bullet points, writes your summary, and optimises for ATS — in seconds.",
    cta: { label: "Try ResumeBuilderAI", href: "/resume-builder" },
    icon: Wand2,
    from: "#064e3b",
    to: "#16a34a",
    accent: "#86efac",
    number: "02",
  },
  {
    id: 3,
    tag: "FindSkillGapsAI",
    headline: "Know Your Gaps. Fix Them Fast.",
    body: "Upload your resume and any job description. Get an instant gap report with your matching score, missing skills, and a personalised upskill roadmap — before you even apply.",
    cta: { label: "Analyse My Skills", href: "/skills" },
    icon: Brain,
    from: "#78350f",
    to: "#d97706",
    accent: "#fde68a",
    number: "03",
  },
  {
    id: 4,
    tag: "FindCandidatesAI",
    headline: "Recruiters: Find the Right Hire Instantly",
    body: "Paste a job description and let AI extract role requirements, generate Boolean search strings, and surface candidates across LinkedIn, Naukri, GitHub, and more — all in one click.",
    cta: { label: "Search Candidates", href: "/jobs" },
    icon: UserSearch,
    from: "#3b0764",
    to: "#7c3aed",
    accent: "#c4b5fd",
    number: "04",
  },
  {
    id: 5,
    tag: "InterviewFAQAI",
    headline: "Walk In Prepared. Walk Out Confident.",
    body: "Upload your resume and the JD. AI identifies the exact skills the interviewer will probe, generates the most likely questions, and gives you model answers — tailored specifically to you.",
    cta: { label: "Prep for Interview", href: "/interview-faq-ai" },
    icon: MessageSquareText,
    from: "#134e4a",
    to: "#0d9488",
    accent: "#99f6e4",
    number: "05",
  },
  {
    id: 6,
    tag: "AI Network Search",
    headline: "Your Career Network, Organised",
    body: "Stop losing track of warm leads. Manage recruiter outreach, hiring manager connections, and referral pipelines in one place — so no opportunity slips through the cracks.",
    cta: { label: "Manage My Network", href: "/contacts" },
    icon: Network,
    from: "#831843",
    to: "#db2777",
    accent: "#fbcfe8",
    number: "06",
  },
  {
    id: 7,
    tag: "Your Career Command Centre",
    headline: "Smarter Hiring Starts Here",
    body: "Whether you're a job seeker or a recruiter, JobStuffs AI puts powerful AI tools at your fingertips — so you can move faster, smarter, and with more confidence than everyone else.",
    cta: { label: "Get Started Free", href: "/ai-search" },
    icon: Sparkles,
    from: "#1e1b4b",
    to: "#4f46e5",
    accent: "#a5b4fc",
    number: "07",
  },
];

export function AboutCarousel() {
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState<"left" | "right">("right");

  const goTo = useCallback((idx: number, dir: "left" | "right" = "right") => {
    if (animating) return;
    setDirection(dir);
    setAnimating(true);
    setTimeout(() => {
      setCurrent(idx);
      setAnimating(false);
    }, 300);
  }, [animating]);

  const next = useCallback(() => {
    goTo((current + 1) % SLIDES.length, "right");
  }, [current, goTo]);

  const prev = useCallback(() => {
    goTo((current - 1 + SLIDES.length) % SLIDES.length, "left");
  }, [current, goTo]);

  useEffect(() => {
    const timer = setInterval(next, 5500);
    return () => clearInterval(timer);
  }, [next]);

  const slide = SLIDES[current];
  const IconComp = slide.icon;

  return (
    <div className="relative rounded-2xl overflow-hidden shadow-xl select-none" style={{ minHeight: 340 }}>
      {/* Slide background */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{ background: `linear-gradient(135deg, ${slide.from} 0%, ${slide.to} 100%)`, opacity: animating ? 0 : 1 }}
      />

      {/* Decorative circles */}
      <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full opacity-10" style={{ background: slide.accent }} />
      <div className="absolute -bottom-20 -left-10 w-48 h-48 rounded-full opacity-10" style={{ background: slide.accent }} />

      {/* Content */}
      <div
        className="relative z-10 flex flex-col md:flex-row items-center gap-8 p-8 md:p-10 transition-all duration-300"
        style={{ opacity: animating ? 0 : 1, transform: animating ? `translateX(${direction === "right" ? "24px" : "-24px"})` : "translateX(0)" }}
      >
        {/* Icon + number */}
        <div className="flex-shrink-0 flex flex-col items-center gap-3">
          <div className="w-24 h-24 rounded-2xl flex items-center justify-center shadow-lg" style={{ background: `${slide.accent}22`, border: `2px solid ${slide.accent}44` }}>
            <IconComp style={{ color: slide.accent }} className="w-12 h-12" />
          </div>
          <span className="text-5xl font-black opacity-20 text-white leading-none">{slide.number}</span>
        </div>

        {/* Text */}
        <div className="flex-1 text-white text-center md:text-left">
          <p className="text-xs font-bold tracking-widest uppercase mb-2 opacity-70" style={{ color: slide.accent }}>{slide.tag}</p>
          <h2 className="text-2xl md:text-3xl font-extrabold leading-tight mb-3">{slide.headline}</h2>
          <p className="text-sm md:text-base opacity-85 leading-relaxed mb-5 max-w-xl">{slide.body}</p>
          <Link href={slide.cta.href}>
            <button
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm transition-all hover:scale-105 active:scale-95 shadow-md"
              style={{ background: slide.accent, color: slide.from }}
            >
              {slide.cta.label} →
            </button>
          </Link>
        </div>
      </div>

      {/* Controls */}
      <div className="absolute bottom-4 right-4 flex items-center gap-2 z-20">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full text-white hover:bg-white/20"
          onClick={prev}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="flex gap-1.5">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i, i > current ? "right" : "left")}
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: i === current ? 20 : 6,
                background: i === current ? slide.accent : "rgba(255,255,255,0.4)",
              }}
            />
          ))}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full text-white hover:bg-white/20"
          onClick={next}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10 z-20">
        <div
          className="h-full transition-none"
          style={{
            width: `${((current + 1) / SLIDES.length) * 100}%`,
            background: slide.accent,
            transition: "width 5.5s linear",
          }}
        />
      </div>
    </div>
  );
}
