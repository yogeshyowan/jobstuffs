import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  UserSearch,
  FileText,
  KanbanSquare,
  Network,
  MessageSquareText,
  Wand2,
  Sparkles,
  Menu,
  Brain,
  PenLine,
  LogIn,
  LogOut,
  Zap,
  RefreshCw,
  Package,
  ShieldCheck,
  Video,
  BrainCircuit,
  Users,
  Code2,
  Bot,
  BarChart3,
  Compass,
  Briefcase,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "./theme-toggle";
import { SiteFooter } from "./site-footer";
import { useAuth } from "@/hooks/use-auth";

type Mode = "jobseeker" | "recruiter";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  highlight?: boolean;
  subtitle?: string;
}

const JOB_SEEKER_ITEMS: NavItem[] = [
  { href: "/",                 label: "Home",              icon: LayoutDashboard },
  { href: "/ai-search",        label: "FindJobsAI",        icon: Sparkles,          highlight: true },
  { href: "/auto-apply",       label: "AutoApplyAI",       icon: Zap,               highlight: true },
  { href: "/loop-apply",       label: "LoopApplyAI",       icon: RefreshCw,         highlight: true },
  { href: "/autofill-profile", label: "AutoFill Profile",  icon: Package },
  { href: "/zapier-setup",     label: "Zapier Automation", icon: Zap },
  { href: "/skills",           label: "FindSkillGapsAI",   icon: Brain,             highlight: true },
  { href: "/ats-check",        label: "ATSCheckAI",        icon: ShieldCheck,       highlight: true },
  { href: "/resume-adjust",    label: "ResumeAdjustAI",    icon: Wand2,             highlight: true },
  { href: "/resume-builder",   label: "ResumeBuilderAI",   icon: PenLine,           highlight: true },
  { href: "/interview-faq-ai", label: "InterviewFAQAI",    icon: MessageSquareText, highlight: true },
  { href: "/contacts",         label: "AI Network Search", icon: Network,           highlight: true },
  { href: "/applications",     label: "Applications",      icon: KanbanSquare },
  { href: "/resumes",          label: "Resumes",           icon: FileText },
];

const RECRUITER_ITEMS: NavItem[] = [
  { href: "/recruiter/find-candidates", label: "FindCandidatesAI",  icon: UserSearch, highlight: true },
  { href: "/recruiter/video-interview",  label: "VideoInterviewAI",   icon: Video,        highlight: true, subtitle: "HireVue" },
  { href: "/recruiter/assess",           label: "CandidateAssessAI",  icon: BrainCircuit, highlight: true, subtitle: "Pymetrics" },
  { href: "/recruiter/source",           label: "CandidateSourceAI",  icon: Users,        highlight: true, subtitle: "Fetcher" },
  { href: "/recruiter/boolean-search",   label: "BooleanSearchAI",    icon: Code2,        highlight: true, subtitle: "HireEZ" },
  { href: "/recruiter/chat",             label: "RecruitChatAI",      icon: Bot,          highlight: true, subtitle: "XOR" },
  { href: "/recruiter/talent-analytics", label: "TalentAnalyticsAI",  icon: BarChart3,    highlight: true, subtitle: "SeekOut" },
  { href: "/recruiter/workforce-plan",   label: "WorkforcePlanAI",    icon: Compass,      highlight: true, subtitle: "Eightfold AI" },
];

const RECRUITER_PREFIXES = ["/recruiter/"];

function detectMode(path: string): Mode | null {
  if (RECRUITER_PREFIXES.some(p => path.startsWith(p))) return "recruiter";
  if (path === "/" || JOB_SEEKER_ITEMS.some(i => i.href !== "/" && path.startsWith(i.href))) return "jobseeker";
  return null;
}

function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <div className="flex rounded-xl overflow-hidden border bg-muted/40 p-1 gap-1">
      <button
        onClick={() => onChange("jobseeker")}
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
          mode === "jobseeker"
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <UserRound className="h-3.5 w-3.5 shrink-0" />
        Job Seeker
      </button>
      <button
        onClick={() => onChange("recruiter")}
        className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
          mode === "recruiter"
            ? "bg-orange-500 text-white shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <Briefcase className="h-3.5 w-3.5 shrink-0" />
        Recruiter
      </button>
    </div>
  );
}

function NavRow({ item, location, isRecruiter }: { item: NavItem; location: string; isRecruiter: boolean }) {
  const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));

  const activeClass = isRecruiter
    ? "bg-orange-500 text-white shadow-sm"
    : "bg-primary text-primary-foreground shadow-sm";

  const highlightClass = isRecruiter
    ? "text-orange-700 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30"
    : "text-primary hover:bg-primary/10";

  const inactiveClass = "text-muted-foreground hover:bg-muted hover:text-foreground";

  return (
    <Link href={item.href}>
      <div
        className={`flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
          isActive ? activeClass : item.highlight ? highlightClass : inactiveClass
        }`}
        data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
      >
        <item.icon className="h-4 w-4 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="truncate text-xs font-semibold leading-snug">{item.label}</div>
          {item.subtitle && !isActive && (
            <div className="text-[10px] opacity-50 truncate leading-none mt-0.5">{item.subtitle}</div>
          )}
        </div>
        {item.highlight && !isActive && (
          <span className={`text-[9px] rounded px-1 py-0.5 font-bold shrink-0 ${
            isRecruiter
              ? "bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-300"
              : "bg-primary/15 text-primary"
          }`}>AI</span>
        )}
      </div>
    </Link>
  );
}

function NavList({ location, mode, onModeChange }: { location: string; mode: Mode; onModeChange: (m: Mode) => void }) {
  const isRecruiter = mode === "recruiter";
  const items = isRecruiter ? RECRUITER_ITEMS : JOB_SEEKER_ITEMS;

  return (
    <div className="space-y-1">
      <ModeToggle mode={mode} onChange={onModeChange} />

      <div className="pt-2">
        <div className={`px-3 py-1 text-[9px] font-bold uppercase tracking-widest ${
          isRecruiter ? "text-orange-500" : "text-primary"
        }`}>
          {isRecruiter ? "Recruiter Tools" : "Job Seeker Tools"}
        </div>
      </div>

      <div className="space-y-0.5">
        {items.map(item => (
          <NavRow key={item.href} item={item} location={location} isRecruiter={isRecruiter} />
        ))}
      </div>
    </div>
  );
}

function UserPanel() {
  const { user, logout } = useAuth();

  if (!user) {
    return (
      <div className="flex gap-2">
        <Link href="/login" className="flex-1">
          <Button variant="outline" size="sm" className="w-full text-xs gap-1.5">
            <LogIn className="h-3.5 w-3.5" />
            Sign in
          </Button>
        </Link>
        <Link href="/signup" className="flex-1">
          <Button size="sm" className="w-full text-xs gap-1.5">Sign up</Button>
        </Link>
      </div>
    );
  }

  const initials = user.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
        {initials}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{user.name}</div>
        <div className="text-xs text-muted-foreground truncate">{user.email}</div>
      </div>
      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={logout} title="Sign out">
        <LogOut className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [mode, setMode] = useState<Mode>(() => {
    const detected = detectMode(location);
    if (detected) return detected;
    try { return (localStorage.getItem("jobstuffs-mode") as Mode) ?? "jobseeker"; } catch { return "jobseeker"; }
  });

  useEffect(() => {
    const detected = detectMode(location);
    if (detected) setMode(detected);
  }, [location]);

  function handleModeChange(m: Mode) {
    setMode(m);
    try { localStorage.setItem("jobstuffs-mode", m); } catch { /* noop */ }
    if (m === "recruiter" && !location.startsWith("/recruiter/")) {
      window.location.href = "/recruiter/video-interview";
    }
    if (m === "jobseeker" && location.startsWith("/recruiter/")) {
      window.location.href = "/";
    }
  }

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  const sidebar = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b">
        <Link href="/">
          <div className="flex items-center gap-2 cursor-pointer">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg">JobstuffsAI</span>
          </div>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <NavList location={location} mode={mode} onModeChange={handleModeChange} />
      </div>

      <div className="p-3 border-t space-y-3">
        <UserPanel />
        <ThemeToggle />
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden md:flex flex-col w-56 shrink-0 border-r bg-card">
        {sidebar}
      </aside>

      <div className="flex flex-col flex-1 min-w-0">
        <header className="md:hidden flex items-center gap-3 p-3 border-b bg-card">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="h-9 w-9">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-64">
              {sidebar}
            </SheetContent>
          </Sheet>
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer">
              <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
                <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
              </div>
              <span className="font-bold">JobstuffsAI</span>
            </div>
          </Link>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </main>

        <SiteFooter />
      </div>
    </div>
  );
}
