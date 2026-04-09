import { useGetDashboardSummary, useGetRecentActivity, useGetApplicationStats, useGetUpcomingInterviews } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, KanbanSquare, FileText, Users, Calendar, ArrowRight, Activity } from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary();
  const { data: activity, isLoading: isLoadingActivity } = useGetRecentActivity();
  const { data: stats, isLoading: isLoadingStats } = useGetApplicationStats();
  const { data: interviews, isLoading: isLoadingInterviews } = useGetUpcomingInterviews();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back. Here's an overview of your job search.</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Jobs Saved</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{summary?.totalJobs || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Applications</CardTitle>
            <KanbanSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{summary?.activeApplications || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Interviews Scheduled</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{summary?.interviewsScheduled || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card className="hover-elevate">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Offers Received</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{summary?.offersReceived || 0}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Main Content Area */}
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Application Pipeline</CardTitle>
            <CardDescription>Your current application status distribution</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingStats ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-muted-foreground">Draft</span>
                  <span>{stats?.draft || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-muted-foreground">Submitted</span>
                  <span>{stats?.submitted || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-blue-500">Under Review</span>
                  <span>{stats?.underReview || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-purple-500">Interviewing</span>
                  <span>{stats?.interviewScheduled || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-green-500">Offered</span>
                  <span>{stats?.offered || 0}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sidebar Content Area */}
        <div className="col-span-3 space-y-4">
          {/* Upcoming Interviews */}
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
                <div className="space-y-4">
                  {interviews.map((interview) => (
                    <div key={interview.id} className="flex flex-col gap-1 border-l-2 border-primary pl-3 py-1">
                      <div className="font-medium text-sm">{interview.jobTitle}</div>
                      <div className="text-xs text-muted-foreground flex justify-between">
                        <span>{interview.company}</span>
                        <span>{format(new Date(interview.interviewDate), "MMM d, h:mm a")}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-4">
                  No upcoming interviews
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingActivity ? (
                <div className="space-y-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : activity && activity.length > 0 ? (
                <div className="space-y-4">
                  {activity.slice(0, 5).map((act) => (
                    <div key={act.id} className="flex items-start gap-3 text-sm">
                      <div className="mt-0.5 rounded-full p-1 bg-primary/10 text-primary">
                        <Activity className="h-3 w-3" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium leading-none">{act.title}</p>
                        <p className="text-xs text-muted-foreground mt-1">{act.description}</p>
                      </div>
                      <div className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(act.createdAt), "MMM d")}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-4">
                  No recent activity
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
