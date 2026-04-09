import { useState } from "react";
import { useListInterviewPreps, useCreateInterviewPrep, useUpdateInterviewPrep, useDeleteInterviewPrep, getListInterviewPrepsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Plus, MessageSquare, Trash2, CheckCircle2, Circle, ChevronDown, ChevronUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const TYPE_LABELS: Record<string, string> = {
  behavioral: "Behavioral",
  technical: "Technical",
  system_design: "System Design",
  case_study: "Case Study",
  general: "General",
};

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  medium: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  hard: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function Interviews() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: preps, isLoading } = useListInterviewPreps();

  const createPrep = useCreateInterviewPrep({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInterviewPrepsQueryKey() });
        setIsCreateOpen(false);
        toast({ title: "Question added" });
      },
    },
  });

  const updatePrep = useUpdateInterviewPrep({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInterviewPrepsQueryKey() });
        toast({ title: "Updated" });
      },
    },
  });

  const deletePrep = useDeleteInterviewPrep({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInterviewPrepsQueryKey() });
        toast({ title: "Question removed" });
      },
    },
  });

  const emptyForm = { type: "behavioral", question: "", answer: "", difficulty: "medium", category: "", notes: "" };
  const [form, setForm] = useState(emptyForm);

  const filteredPreps = preps?.filter(p => !typeFilter || p.type === typeFilter) ?? [];
  const practicedCount = preps?.filter(p => p.practiced).length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Interview Prep</h1>
          <p className="text-muted-foreground">
            {preps ? `${practicedCount} of ${preps.length} questions practiced` : "Practice makes perfect"}
          </p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={(v) => { setIsCreateOpen(v); if (!v) setForm(emptyForm); }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-question"><Plus className="h-4 w-4 mr-2" /> Add Question</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Add Interview Question</DialogTitle></DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Type *</Label>
                  <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(TYPE_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Difficulty</Label>
                  <Select value={form.difficulty} onValueChange={(v) => setForm({ ...form, difficulty: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">Easy</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="hard">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Category</Label>
                <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Teamwork, Algorithms" />
              </div>
              <div className="grid gap-2">
                <Label>Question *</Label>
                <Textarea value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} rows={2} data-testid="input-question" />
              </div>
              <div className="grid gap-2">
                <Label>Answer / Notes</Label>
                <Textarea value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} rows={4} placeholder="Write your prepared answer..." />
              </div>
              <Button
                onClick={() => createPrep.mutate({ data: form as any })}
                disabled={!form.question || !form.type || createPrep.isPending}
                data-testid="button-submit-question"
              >
                {createPrep.isPending ? "Adding..." : "Add Question"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button variant={!typeFilter ? "default" : "outline"} size="sm" onClick={() => setTypeFilter("")}>All</Button>
        {Object.entries(TYPE_LABELS).map(([k, v]) => (
          <Button key={k} variant={typeFilter === k ? "default" : "outline"} size="sm" onClick={() => setTypeFilter(k)}>{v}</Button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}
        </div>
      ) : filteredPreps.length > 0 ? (
        <div className="space-y-3">
          {filteredPreps.map((prep) => (
            <Card key={prep.id} className="hover-elevate" data-testid={`card-prep-${prep.id}`}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <button
                    className="mt-0.5 shrink-0"
                    onClick={() => updatePrep.mutate({ id: prep.id, data: { practiced: !prep.practiced } })}
                    data-testid={`button-toggle-practiced-${prep.id}`}
                  >
                    {prep.practiced ? (
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                    ) : (
                      <Circle className="h-5 w-5 text-muted-foreground" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button className="text-left flex-1" onClick={() => setExpandedId(expandedId === prep.id ? null : prep.id)}>
                        <p className={`font-medium text-sm ${prep.practiced ? "line-through text-muted-foreground" : ""}`}>{prep.question}</p>
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge variant="outline" className="text-xs">{TYPE_LABELS[prep.type]}</Badge>
                        <Badge variant="outline" className={`text-xs ${DIFFICULTY_COLORS[prep.difficulty]}`}>{prep.difficulty}</Badge>
                        {prep.category && <Badge variant="secondary" className="text-xs">{prep.category}</Badge>}
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setExpandedId(expandedId === prep.id ? null : prep.id)}>
                          {expandedId === prep.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deletePrep.mutate({ id: prep.id })}>
                          <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                        </Button>
                      </div>
                    </div>
                    {expandedId === prep.id && prep.answer && (
                      <div className="mt-3 p-3 bg-muted rounded-md">
                        <p className="text-sm whitespace-pre-wrap">{prep.answer}</p>
                        {prep.notes && <p className="text-xs text-muted-foreground mt-2 italic">{prep.notes}</p>}
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center">
          <div className="text-muted-foreground space-y-2">
            <MessageSquare className="h-12 w-12 mx-auto opacity-20" />
            <p className="text-lg font-medium">No questions yet</p>
            <p className="text-sm">Add interview questions to start practicing</p>
          </div>
        </Card>
      )}
    </div>
  );
}
