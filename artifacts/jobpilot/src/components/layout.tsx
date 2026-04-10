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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ThemeToggle } from "./theme-toggle";

const NAV_ITEMS = [
  { href: "/",                 label: "Home",              icon: LayoutDashboard },
  { href: "/ai-search",        label: "FindJobsAI",        icon: Sparkles,         highlight: true },
  { href: "/jobs",             label: "FindCandidatesAI",  icon: UserSearch,        highlight: true },
  { href: "/skills",           label: "FindSkillGapsAI",   icon: Brain,             highlight: true },
  { href: "/resume-adjust",    label: "ResumeAdjustAI",    icon: Wand2,             highlight: true },
  { href: "/resume-builder",   label: "ResumeBuilderAI",   icon: PenLine,           highlight: true },
  { href: "/interview-faq-ai", label: "InterviewFAQAI",    icon: MessageSquareText, highlight: true },
  { href: "/contacts",         label: "AI Network Search", icon: Network,           highlight: true },
  { href: "/applications",     label: "Applications",      icon: KanbanSquare },
  { href: "/resumes",          label: "Resumes",           icon: FileText },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location]);

  return (
    <div className="flex min-h-screen w-full bg-background flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-card h-screen sticky top-0">
        <Link href="/">
          <div className="flex h-14 items-center px-4 border-b font-bold text-lg text-primary tracking-tight cursor-pointer hover:bg-primary/5 transition-colors">
            <Wand2 className="mr-2 h-5 w-5" />
            JobstuffsAI
          </div>
        </Link>
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : item.highlight && !isActive
                      ? "text-primary hover:bg-primary/10"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                  data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                  {item.highlight && !isActive && (
                    <span className="ml-auto text-[9px] bg-primary/20 text-primary rounded px-1 py-0.5 font-bold shrink-0">AI</span>
                  )}
                </div>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
              JP
            </div>
            <div className="text-sm font-medium">User</div>
          </div>
          <ThemeToggle />
        </div>
      </aside>

      {/* Mobile Header & Main Content */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <header className="md:hidden flex h-14 items-center justify-between px-4 border-b bg-card sticky top-0 z-30">
          <Link href="/">
            <div className="flex items-center gap-2 font-bold text-primary tracking-tight cursor-pointer">
              <Wand2 className="h-5 w-5" />
              JobstuffsAI
            </div>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-64 p-0">
                <div className="flex h-14 items-center px-4 border-b font-bold text-lg text-primary tracking-tight">
                  <Wand2 className="mr-2 h-5 w-5" />
                  JobstuffsAI
                </div>
                <nav className="p-4 space-y-0.5">
                  {NAV_ITEMS.map((item) => {
                    const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                    return (
                      <Link key={item.href} href={item.href}>
                        <div
                          className={`flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors cursor-pointer ${
                            isActive
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : item.highlight && !isActive
                              ? "text-primary hover:bg-primary/10"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          }`}
                        >
                          <item.icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                          {item.highlight && !isActive && (
                            <span className="ml-auto text-[9px] bg-primary/20 text-primary rounded px-1 py-0.5 font-bold shrink-0">AI</span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-background p-4 md:p-6 lg:p-8 relative">
          <div className="max-w-6xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
