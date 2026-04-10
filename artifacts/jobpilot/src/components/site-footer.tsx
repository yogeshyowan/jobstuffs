import { Link } from "wouter";
import { Wand2, Twitter, Linkedin, Github } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t bg-card mt-auto">
      <div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <Link href="/">
              <div className="flex items-center gap-2 text-primary font-bold cursor-pointer">
                <Wand2 className="h-4 w-4" />
                JobstuffsAI
              </div>
            </Link>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Your AI career command center. Find jobs, tailor resumes, prep for interviews, and hire smarter — all in one place.
            </p>
            <div className="flex gap-3 pt-1">
              <a href="https://twitter.com" target="_blank" rel="noopener noreferrer"
                className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors">
                <Twitter className="h-3.5 w-3.5" />
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer"
                className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors">
                <Linkedin className="h-3.5 w-3.5" />
              </a>
              <a href="https://github.com" target="_blank" rel="noopener noreferrer"
                className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors">
                <Github className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">AI Tools</h4>
            <ul className="space-y-2 text-xs">
              {[
                { href: "/ai-search", label: "FindJobsAI" },
                { href: "/jobs", label: "FindCandidatesAI" },
                { href: "/skills", label: "FindSkillGapsAI" },
                { href: "/resume-adjust", label: "ResumeAdjustAI" },
                { href: "/resume-builder", label: "ResumeBuilderAI" },
                { href: "/interview-faq-ai", label: "InterviewFAQAI" },
                { href: "/contacts", label: "AI Network Search" },
              ].map(item => (
                <li key={item.href}>
                  <Link href={item.href}>
                    <span className="text-muted-foreground hover:text-primary cursor-pointer transition-colors">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resources</h4>
            <ul className="space-y-2 text-xs">
              {[
                { href: "/blog", label: "Career Blog" },
                { href: "/testimonials", label: "User Reviews" },
                { href: "/contact", label: "Contact Us" },
                { href: "/applications", label: "Applications Tracker" },
                { href: "/resumes", label: "Resume Manager" },
              ].map(item => (
                <li key={item.href}>
                  <Link href={item.href}>
                    <span className="text-muted-foreground hover:text-primary cursor-pointer transition-colors">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Legal</h4>
            <ul className="space-y-2 text-xs">
              {[
                { href: "/privacy", label: "Privacy Policy" },
                { href: "/terms", label: "Terms & Conditions" },
                { href: "/service-terms", label: "Service Terms" },
              ].map(item => (
                <li key={item.href}>
                  <Link href={item.href}>
                    <span className="text-muted-foreground hover:text-primary cursor-pointer transition-colors">{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <p>© {new Date().getFullYear()} JobStuffs AI. All rights reserved.</p>
          <p>Powered by AI — built for humans.</p>
        </div>
      </div>
    </footer>
  );
}
