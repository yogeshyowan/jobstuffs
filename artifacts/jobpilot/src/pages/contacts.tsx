import { useState } from "react";
import { useListContacts, useCreateContact, useUpdateContact, useDeleteContact, getListContactsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Plus, Users, Trash2, Pencil, Mail, Phone, Linkedin, Building2, Clock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const RELATIONSHIP_LABELS: Record<string, string> = {
  recruiter: "Recruiter",
  hiring_manager: "Hiring Manager",
  referral: "Referral",
  connection: "Connection",
  other: "Other",
};

const RELATIONSHIP_COLORS: Record<string, string> = {
  recruiter: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  hiring_manager: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  referral: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  connection: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  other: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
};

export default function Contacts() {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: contacts, isLoading } = useListContacts();

  const createContact = useCreateContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        setIsCreateOpen(false);
        toast({ title: "Contact added" });
      },
    },
  });

  const updateContact = useUpdateContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        setEditingId(null);
        toast({ title: "Contact updated" });
      },
    },
  });

  const deleteContact = useDeleteContact({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey() });
        toast({ title: "Contact removed" });
      },
    },
  });

  const emptyForm = { name: "", title: "", company: "", email: "", phone: "", linkedinUrl: "", notes: "", relationship: "other" };
  const [form, setForm] = useState(emptyForm);

  const openEdit = (c: any) => {
    setForm({
      name: c.name, title: c.title, company: c.company, email: c.email,
      phone: c.phone, linkedinUrl: c.linkedinUrl, notes: c.notes, relationship: c.relationship,
    });
    setEditingId(c.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Network</h1>
          <p className="text-muted-foreground">Manage your recruiter and professional contacts</p>
        </div>
        <Dialog open={isCreateOpen || editingId !== null} onOpenChange={(v) => { if (!v) { setIsCreateOpen(false); setEditingId(null); setForm(emptyForm); } else setIsCreateOpen(true); }}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-contact"><Plus className="h-4 w-4 mr-2" /> Add Contact</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editingId ? "Edit Contact" : "Add Contact"}</DialogTitle></DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Name *</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="input-contact-name" />
                </div>
                <div className="grid gap-2">
                  <Label>Company *</Label>
                  <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} data-testid="input-contact-company" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Title</Label>
                  <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Engineering Recruiter" />
                </div>
                <div className="grid gap-2">
                  <Label>Relationship</Label>
                  <Select value={form.relationship} onValueChange={(v) => setForm({ ...form, relationship: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(RELATIONSHIP_LABELS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Email</Label>
                  <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" />
                </div>
                <div className="grid gap-2">
                  <Label>Phone</Label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
              </div>
              <div className="grid gap-2">
                <Label>LinkedIn URL</Label>
                <Input value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} placeholder="https://linkedin.com/in/..." />
              </div>
              <div className="grid gap-2">
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
              </div>
              <Button
                onClick={() => {
                  if (editingId) {
                    updateContact.mutate({ id: editingId, data: form as any });
                  } else {
                    createContact.mutate({ data: form as any });
                  }
                }}
                disabled={!form.name || !form.company || createContact.isPending || updateContact.isPending}
                data-testid="button-submit-contact"
              >
                {(createContact.isPending || updateContact.isPending) ? "Saving..." : editingId ? "Update" : "Add Contact"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : contacts && contacts.length > 0 ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {contacts.map((contact) => (
            <Card key={contact.id} className="hover-elevate" data-testid={`card-contact-${contact.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-base">{contact.name}</CardTitle>
                    {contact.title && <p className="text-sm text-muted-foreground">{contact.title}</p>}
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(contact)}>
                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteContact.mutate({ id: contact.id })}>
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={RELATIONSHIP_COLORS[contact.relationship]}>{RELATIONSHIP_LABELS[contact.relationship]}</Badge>
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Building2 className="h-3.5 w-3.5 shrink-0" /> {contact.company}
                  </div>
                  {contact.email && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      <a href={`mailto:${contact.email}`} className="hover:text-primary truncate">{contact.email}</a>
                    </div>
                  )}
                  {contact.linkedinUrl && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Linkedin className="h-3.5 w-3.5 shrink-0" />
                      <a href={contact.linkedinUrl} target="_blank" rel="noopener noreferrer" className="hover:text-primary truncate">LinkedIn Profile</a>
                    </div>
                  )}
                </div>
                {contact.lastContactedAt && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" /> Last contacted {format(new Date(contact.lastContactedAt), "MMM d, yyyy")}
                  </div>
                )}
                {contact.notes && <p className="text-xs text-muted-foreground line-clamp-2">{contact.notes}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-12 text-center">
          <div className="text-muted-foreground space-y-2">
            <Users className="h-12 w-12 mx-auto opacity-20" />
            <p className="text-lg font-medium">No contacts yet</p>
            <p className="text-sm">Start building your professional network</p>
          </div>
        </Card>
      )}
    </div>
  );
}
