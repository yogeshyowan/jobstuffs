import { useGetDashboardSummary, useGetRecentActivity, useGetApplicationStats, useGetUpcomingInterviews } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Briefcase, KanbanSquare, FileText, Calendar, Activity,
  Sparkles, UserSearch, Brain, MessageSquareText, Network,
  ArrowRight, Wand2, PenLine,
} from "lucide-react";
import { AboutCarousel } from "@/components/about-carousel";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

const AI_TOOLS = [
  {
    href: "/ai-search",
    label: "FindJobsAI",
    description: "Upload your resume → AI finds matching jobs → tailor your resume & cover letter for each role",
    icon: Sparkles,
    gradient: "from-blue-500 to-indigo-600",
    bgLight: "bg-blue-50 dark:bg-blue-950/30",
    iconColor: "text-blue-600 dark:text-blue-400",
    badgeColor: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300",
  },
  {
    href: "/jobs",
    label: "FindCandidatesAI",
    description: "Paste or upload a JD → AI extracts role requirements → instant search across LinkedIn, Naukri, GitHub",
    icon: UserSearch,
    gradient: "from-violet-500 to-purple-600",
    bgLight: "bg-violet-50 dark:bg-violet-950/30",
    iconColor: "text-violet-600 dark:text-violet-400",
    badgeColor: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300",
  },
  {
    href: "/skills",
    label: "FindSkillGapsAI",
    description: "Compare your resume against any job → get a gap report with missing skills and upskill recommendations",
    icon: Brain,
    gradient: "from-amber-500 to-orange-600",
    bgLight: "bg-amber-50 dark:bg-amber-950/30",
    iconColor: "text-amber-600 dark:text-amber-400",
    badgeColor: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
  },
  {
    href: "/resume-adjust",
    label: "ResumeAdjustAI",
    description: "Upload your resume + a job description → AI rewrites and tailors your resume to the role → download as PDF or Word",
    icon: Wand2,
    gradient: "from-emerald-500 to-green-600",
    bgLight: "bg-emerald-50 dark:bg-emerald-950/30",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    badgeColor: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
  },
  {
    href: "/resume-builder",
    label: "ResumeBuilderAI",
    description: "Fill in your details → AI writes your summary & polishes every bullet point → choose from 5 templates, 7 colours & 3 spacing styles → download as PDF or Word",
    icon: PenLine,
    gradient: "from-indigo-500 to-blue-600",
    bgLight: "bg-indigo-50 dark:bg-indigo-950/30",
    iconColor: "text-indigo-600 dark:text-indigo-400",
    badgeColor: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300",
  },
  {
    href: "/interview-faq-ai",
    label: "InterviewFAQAI",
    description: "Upload your resume + JD → AI identifies skill gaps and generates personalised interview Q&As with model answers",
    icon: MessageSquareText,
    gradient: "from-teal-500 to-cyan-600",
    bgLight: "bg-teal-50 dark:bg-teal-950/30",
    iconColor: "text-teal-600 dark:text-teal-400",
    badgeColor: "bg-teal-100 text-teal-700 dark:bg-teal-900/50 dark:text-teal-300",
  },
  {
    href: "/contacts",
    label: "AI Network Search",
    description: "Build and manage your recruiter & hiring manager network — track outreach, warm leads, and referrals",
    icon: Network,
    gradient: "from-pink-500 to-rose-600",
    bgLight: "bg-pink-50 dark:bg-pink-950/30",
    iconColor: "text-pink-600 dark:text-pink-400",
    badgeColor: "bg-pink-100 text-pink-700 dark:bg-pink-900/50 dark:text-pink-300",
  },
  {
    href: "/applications",
    label: "Applications",
    description: "Track every job you've applied to — manage your ATS pipeline from draft to offer in one place",
    icon: KanbanSquare,
    gradient: "from-rose-500 to-pink-600",
    bgLight: "bg-rose-50 dark:bg-rose-950/30",
    iconColor: "text-rose-600 dark:text-rose-400",
    badgeColor: "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300",
  },
];

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary }       = useGetDashboardSummary();
  const { data: activity, isLoading: isLoadingActivity }     = useGetRecentActivity();
  const { data: stats, isLoading: isLoadingStats }           = useGetApplicationStats();
  const { data: interviews, isLoading: isLoadingInterviews } = useGetUpcomingInterviews();

  return (
    <div className="space-y-8">

      {/* ── Hero ──────────────────────────────────────────────── */}
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Welcome to JobstuffsAI</h1>
        <p className="text-muted-foreground text-base">
          Your AI career command center — everything you need to find, apply for, and land your next role.
        </p>
      </div>

      {/* ── About Carousel ────────────────────────────────────── */}
      <AboutCarousel />

      {/* ── AI Tools Grid ─────────────────────────────────────── */}
      <div>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          AI-Powered Tools
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AI_TOOLS.map((tool) => {
            const IconComp = tool.icon;
            return (
              <Link key={tool.href} href={tool.href}>
                <div className={`group relative rounded-xl border p-5 cursor-pointer transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${tool.bgLight} hover:border-primary/30`}>
                  <div className="flex items-start gap-4">
                    <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tool.gradient} flex items-center justify-center shrink-0 shadow-sm`}>
                      <IconComp className="h-5 w-5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-sm leading-tight">{tool.label}</h3>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wide shrink-0 ${tool.badgeColor}`}>
                          AI
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                        {tool.description}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end">
                    <span className={`text-xs font-medium flex items-center gap-1 ${tool.iconColor} opacity-0 group-hover:opacity-100 transition-opacity`}>
                      Open <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* ── Stats Row ─────────────────────────────────────────── */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Your Progress</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Jobs Saved</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
                <div className="text-2xl font-bold">{summary?.totalJobs || 0}</div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Applications</CardTitle>
              <KanbanSquare className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
                <div className="text-2xl font-bold">{summary?.activeApplications || 0}</div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Interviews</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
                <div className="text-2xl font-bold">{summary?.interviewsScheduled || 0}</div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Resumes</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoadingSummary ? <Skeleton className="h-8 w-16" /> : (
                <div className="text-2xl font-bold">{summary?.offersReceived || 0}</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── Pipeline + Activity ───────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Application Pipeline</CardTitle>
            <CardDescription>Your current application status distribution</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-5 w-full" />)}
              </div>
            ) : (
              <div className="space-y-3">
                {[
                  { label: "Draft",        value: stats?.draft,             color: "bg-muted-foreground/40" },
                  { label: "Submitted",    value: stats?.submitted,         color: "bg-blue-400" },
                  { label: "Under Review", value: stats?.underReview,       color: "bg-blue-500" },
                  { label: "Interviewing", value: stats?.interviewScheduled, color: "bg-purple-500" },
                  { label: "Offered",      value: stats?.offered,           color: "bg-green-500" },
                ].map(({ label, value, color }) => {
                  const total = (stats?.draft || 0) + (stats?.submitted || 0) + (stats?.underReview || 0) + (stats?.interviewScheduled || 0) + (stats?.offered || 0);
                  const pct   = total > 0 ? Math.round(((value || 0) / total) * 100) : 0;
                  return (
                    <div key={label} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground font-medium">{label}</span>
                        <span className="font-semibold">{value || 0}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="col-span-3 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Interviews</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingInterviews ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : interviews && interviews.length > 0 ? (
                <div className="space-y-3">
                  {interviews.map((interview) => (
                    <div key={interview.id} className="flex flex-col gap-0.5 border-l-2 border-primary pl-3 py-1">
                      <div className="font-medium text-sm">{interview.jobTitle}</div>
                      <div className="text-xs text-muted-foreground flex justify-between">
                        <span>{interview.company}</span>
                        <span>{format(new Date(interview.interviewDate), "MMM d, h:mm a")}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-6">No upcoming interviews</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingActivity ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : activity && activity.length > 0 ? (
                <div className="space-y-3">
                  {activity.slice(0, 5).map((act) => (
                    <div key={act.id} className="flex items-start gap-3 text-sm">
                      <div className="mt-0.5 rounded-full p-1 bg-primary/10 text-primary shrink-0">
                        <Activity className="h-3 w-3" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium leading-none truncate">{act.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{act.description}</p>
                      </div>
                      <div className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                        {format(new Date(act.createdAt), "MMM d")}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-6">No recent activity</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
