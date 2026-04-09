import { useState } from "react";
import { useListApplications, useCreateApplication, useUpdateApplication, useDeleteApplication, getListApplicationsQueryKey, useListJobs, useListResumes } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, KanbanSquare, Trash2, ArrowUpRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under Review",
  interview_scheduled: "Interview Scheduled",
  offered: "Offered",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
  submitted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  under_review: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  interview_scheduled: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  offered: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  withdrawn: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
};

export default function Applications() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: applications, isLoading } = useListApplications(
    { status: statusFilter || undefined },
    { query: { queryKey: getListApplicationsQueryKey({ status: statusFilter || undefined }) } }
  );
  const { data: jobs } = useListJobs();
  const { data: resumes } = useListResumes();

  const createApp = useCreateApplication({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
        setIsCreateOpen(false);
        toast({ title: "Application created" });
      },
    },
  });

  const updateApp = useUpdateApplication({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
        toast({ title: "Application updated" });
      },
    },
  });

  const deleteApp = useDeleteApplication({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListApplicationsQueryKey() });
        toast({ title: "Application removed" });
      },
    },
  });

  const [form, setForm] = useState({ jobId: "", resumeId: "", coverLetter: "", notes: "" });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Applications</h1>
          <p className="text-muted-foreground">Track your application pipeline</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={(v) => { setIsCreateOpen(v); if (!v) setForm({ jobId: "", resumeId: "", coverLetter: "", notes: "" }); }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-application"><Plus className="h-4 w-4 mr-2" /> New Application</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Create Application</DialogTitle></DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label>Job *</Label>
                <Select value={form.jobId} onValueChange={(v) => setForm({ ...form, jobId: v })}>
                  <SelectTrigger data-testid="select-app-job"><SelectValue placeholder="Select a job" /></SelectTrigger>
                  <SelectContent>
                    {jobs?.map((j) => <SelectItem key={j.id} value={String(j.id)}>{j.title} - {j.company}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Resume</Label>
                <Select value={form.resumeId} onValueChange={(v) => setForm({ ...form, resumeId: v })}>
                  <SelectTrigger><SelectValue placeholder="Select a resume (optional)" /></SelectTrigger>
                  <SelectContent>
                    {resumes?.map((r) => <SelectItem key={r.id} value={String(r.id)}>{r.title}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Cover Letter</Label>
                <Textarea value={form.coverLetter} onChange={(e) => setForm({ ...form, coverLetter: e.target.value })} rows={4} data-testid="input-cover-letter" />
              </div>
              <div className="grid gap-2">
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
              </div>
              <Button
                onClick={() => createApp.mutate({ data: { jobId: Number(form.jobId), resumeId: form.resumeId ? Number(form.resumeId) : null, coverLetter: form.coverLetter, notes: form.notes } })}
                disabled={!form.jobId || createApp.isPending}
                data-testid="button-submit-application"
              >
                {createApp.isPending ? "Creating..." : "Create Application"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[200px]" data-testid="select-app-status-filter">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : applications && applications.length > 0 ? (
        <div className="space-y-3">
          {applications.map((app) => (
            <Card key={app.id} className="hover-elevate" data-testid={`card-application-${app.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-semibold truncate">{app.jobTitle || "Untitled Job"}</h3>
                      <Badge variant="outline" className={STATUS_COLORS[app.status]}>{STATUS_LABELS[app.status] || app.status}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{app.company}</p>
                    {app.notes && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{app.notes}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={app.status}
                      onValueChange={(v) => updateApp.mutate({ id: app.id, data: { status: v as any, appliedAt: v === "submitted" ? new Date().toISOString() : undefined } })}
                    >
                      <SelectTrigger className="w-[160px] h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(STATUS_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => deleteApp.mutate({ id: app.id })}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                  {app.appliedAt && <span>Applied {format(new Date(app.appliedAt), "MMM d, yyyy")}</span>}
                  <span>Created {format(new Date(app.createdAt), "MMM d, yyyy")}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center">
          <div className="text-muted-foreground space-y-2">
            <KanbanSquare className="h-12 w-12 mx-auto opacity-20" />
            <p className="text-lg font-medium">No applications yet</p>
            <p className="text-sm">Start tracking your job applications</p>
          </div>
        </Card>
      )}
    </div>
  );
}
