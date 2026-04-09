import { useState } from "react";
import { useListResumes, useCreateResume, useUpdateResume, useDeleteResume, getListResumesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Plus, FileText, Star, Trash2, Pencil, Copy } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function Resumes() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: resumes, isLoading } = useListResumes();

  const createResume = useCreateResume({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListResumesQueryKey() });
        setIsCreateOpen(false);
        toast({ title: "Resume created" });
      },
    },
  });

  const updateResume = useUpdateResume({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListResumesQueryKey() });
        setEditingId(null);
        toast({ title: "Resume updated" });
      },
    },
  });

  const deleteResume = useDeleteResume({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListResumesQueryKey() });
        toast({ title: "Resume deleted" });
      },
    },
  });

  const emptyForm = {
    title: "", fullName: "", email: "", phone: "", location: "",
    summary: "", experience: "", education: "", skills: "", certifications: "", isDefault: false,
  };
  const [form, setForm] = useState(emptyForm);

  const openEdit = (r: any) => {
    setForm({
      title: r.title, fullName: r.fullName, email: r.email, phone: r.phone,
      location: r.location, summary: r.summary, experience: r.experience,
      education: r.education, skills: r.skills, certifications: r.certifications,
      isDefault: r.isDefault,
    });
    setEditingId(r.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Resumes</h1>
          <p className="text-muted-foreground">Manage and customize your resumes</p>
        </div>
        <Dialog open={isCreateOpen || editingId !== null} onOpenChange={(v) => { if (!v) { setIsCreateOpen(false); setEditingId(null); setForm(emptyForm); } else setIsCreateOpen(true); }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-resume"><Plus className="h-4 w-4 mr-2" /> New Resume</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editingId ? "Edit Resume" : "Create Resume"}</DialogTitle></DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-2">
                <Label>Resume Title *</Label>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Software Engineer Resume" data-testid="input-resume-title" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Full Name *</Label>
                  <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} data-testid="input-resume-name" />
                </div>
                <div className="grid gap-2">
                  <Label>Email *</Label>
                  <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" data-testid="input-resume-email" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Phone</Label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="grid gap-2">
                  <Label>Location</Label>
                  <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Summary *</Label>
                <Textarea value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} rows={3} data-testid="input-resume-summary" />
              </div>
              <div className="grid gap-2">
                <Label>Experience *</Label>
                <Textarea value={form.experience} onChange={(e) => setForm({ ...form, experience: e.target.value })} rows={4} data-testid="input-resume-experience" />
              </div>
              <div className="grid gap-2">
                <Label>Education *</Label>
                <Textarea value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} rows={2} data-testid="input-resume-education" />
              </div>
              <div className="grid gap-2">
                <Label>Skills * (comma separated)</Label>
                <Textarea value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} rows={2} placeholder="React, TypeScript, Node.js" data-testid="input-resume-skills" />
              </div>
              <div className="grid gap-2">
                <Label>Certifications</Label>
                <Textarea value={form.certifications} onChange={(e) => setForm({ ...form, certifications: e.target.value })} rows={2} />
              </div>
              <div className="flex items-center gap-3">
                <Switch checked={form.isDefault} onCheckedChange={(v) => setForm({ ...form, isDefault: v })} />
                <Label>Set as default resume</Label>
              </div>
              <Button
                onClick={() => {
                  if (editingId) {
                    updateResume.mutate({ id: editingId, data: form as any });
                  } else {
                    createResume.mutate({ data: form as any });
                  }
                }}
                disabled={!form.title || !form.fullName || !form.summary || !form.experience || !form.education || !form.skills || createResume.isPending || updateResume.isPending}
                data-testid="button-submit-resume"
              >
                {(createResume.isPending || updateResume.isPending) ? "Saving..." : editingId ? "Update" : "Create"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : resumes && resumes.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2">
          {resumes.map((resume) => (
            <Card key={resume.id} className="hover-elevate" data-testid={`card-resume-${resume.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{resume.title}</CardTitle>
                      {resume.isDefault && <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20"><Star className="h-3 w-3 mr-1" /> Default</Badge>}
                    </div>
                    <CardDescription>{resume.fullName} | {resume.email}</CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(resume)}>
                      <Pencil className="h-4 w-4 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => deleteResume.mutate({ id: resume.id })}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground line-clamp-2">{resume.summary}</p>
                <div className="flex flex-wrap gap-1.5">
                  {resume.skills.split(",").slice(0, 5).map((skill, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">{skill.trim()}</Badge>
                  ))}
                  {resume.skills.split(",").length > 5 && <Badge variant="secondary" className="text-xs">+{resume.skills.split(",").length - 5}</Badge>}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{resume.location}</span>
                  <span>Updated {format(new Date(resume.updatedAt), "MMM d, yyyy")}</span>
                </div>
                {resume.tailoredForJobId && (
                  <Badge variant="outline" className="text-xs">Tailored for Job #{resume.tailoredForJobId}</Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center">
          <div className="text-muted-foreground space-y-2">
            <FileText className="h-12 w-12 mx-auto opacity-20" />
            <p className="text-lg font-medium">No resumes yet</p>
            <p className="text-sm">Create your first resume to get started</p>
          </div>
        </Card>
      )}
    </div>
  );
}
