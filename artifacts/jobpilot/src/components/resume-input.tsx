import { useState, useRef, useCallback } from "react";
import { Upload, FileText, BookOpen, X, Loader2, HardDrive, Link, ExternalLink, AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");

interface SavedResume {
  id: number;
  fullName?: string;
  email?: string;
  summary?: string;
  skills?: string[];
  experience?: Array<{ title: string; company: string; duration: string; description: string }>;
  education?: Array<{ degree: string; institution: string; year?: string }>;
  location?: string;
  phone?: string;
  isDefault?: boolean;
}

type Tab = "paste" | "upload" | "saved" | "url";

interface ResumeInputProps {
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  rows?: number;
  label?: string;
  required?: boolean;
}

function savedResumeToText(r: SavedResume): string {
  const lines: string[] = [];
  if (r.fullName) lines.push(r.fullName);
  const contact = [r.email, r.phone, r.location].filter(Boolean).join(" | ");
  if (contact) lines.push(contact);
  lines.push("");
  if (r.summary) {
    lines.push("PROFESSIONAL SUMMARY");
    lines.push(r.summary);
    lines.push("");
  }
  if (r.skills?.length) {
    const skillsArr = Array.isArray(r.skills) ? r.skills : String(r.skills).split(",").map((s: string) => s.trim()).filter(Boolean);
    lines.push("SKILLS");
    lines.push(skillsArr.join(", "));
    lines.push("");
  }
  if (r.experience?.length) {
    lines.push("WORK EXPERIENCE");
    for (const exp of r.experience) {
      lines.push(`${exp.title} — ${exp.company} (${exp.duration})`);
      if (exp.description) lines.push(exp.description);
    }
    lines.push("");
  }
  if (r.education?.length) {
    lines.push("EDUCATION");
    for (const edu of r.education) {
      lines.push(`${edu.degree} — ${edu.institution}${edu.year ? ` (${edu.year})` : ""}`);
    }
  }
  return lines.join("\n").trim();
}

export function ResumeInput({
  value,
  onChange,
  placeholder = "John Smith\njohn@email.com | (555) 000-0000 | City, State\n\nPROFESSIONAL SUMMARY\nResults-driven professional...\n\nSKILLS\nPython, SQL, React...\n\nWORK EXPERIENCE\nSenior Engineer — Acme Corp (2021–Present)\n• Built...",
  rows = 12,
  label = "Resume",
  required = false,
}: ResumeInputProps) {
  const [tab, setTab] = useState<Tab>("paste");
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [savedResumes, setSavedResumes] = useState<SavedResume[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [profileUrl, setProfileUrl] = useState("");
  const [urlFetching, setUrlFetching] = useState(false);
  const [urlResult, setUrlResult] = useState<{ success: boolean; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadSavedResumes = useCallback(async () => {
    if (savedLoaded) return;
    setLoadingSaved(true);
    try {
      const res = await fetch(`${API}/api/resumes`);
      if (res.ok) {
        const data = (await res.json()) as SavedResume[];
        setSavedResumes(Array.isArray(data) ? data : []);
        setSavedLoaded(true);
      }
    } catch {
    } finally {
      setLoadingSaved(false);
    }
  }, [savedLoaded]);

  async function handleFile(file: File) {
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "text/plain",
    ];
    if (!allowed.includes(file.type) && !file.name.match(/\.(pdf|docx|doc|txt)$/i)) {
      toast.error("Please upload a PDF, Word (.docx/.doc), or plain text (.txt) file.");
      return;
    }
    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: fd });
      if (!res.ok) throw new Error("Upload failed");
      const data = (await res.json()) as { text?: string; resumeText?: string };
      const extracted = data.text ?? data.resumeText ?? "";
      if (!extracted.trim()) throw new Error("Could not extract text from file");
      onChange(extracted);
      setTab("paste");
      toast.success(`Resume extracted from ${file.name}`);
    } catch {
      toast.error("Failed to extract text from file. Try a different file or paste directly.");
    } finally {
      setIsUploading(false);
    }
  }

  function onFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  function onDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(true);
  }

  function onDragLeave() {
    setIsDragging(false);
  }

  async function handleFetchUrl() {
    if (!profileUrl.trim()) return;
    setUrlFetching(true);
    setUrlResult(null);
    try {
      const res = await fetch(`${API}/api/ai/fetch-profile-text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: profileUrl.trim() }),
      });
      const data = (await res.json()) as { success: boolean; text?: string; error?: string };
      if (data.success && data.text) {
        onChange(data.text);
        setTab("paste");
        setUrlResult({ success: true, message: "Profile text imported! Review and edit below." });
        toast.success("Profile imported from URL");
      } else {
        setUrlResult({ success: false, message: data.error ?? "Could not import from this URL" });
      }
    } catch {
      setUrlResult({ success: false, message: "Failed to reach the page — it may require login" });
    } finally {
      setUrlFetching(false);
    }
  }

  const isLinkedIn = profileUrl.includes("linkedin.com");
  const isNaukri   = profileUrl.includes("naukri.com");

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "paste",  label: "Paste Text",      icon: <FileText className="h-3.5 w-3.5" /> },
    { id: "upload", label: "Upload File",     icon: <Upload className="h-3.5 w-3.5" /> },
    { id: "saved",  label: "My Resumes",      icon: <BookOpen className="h-3.5 w-3.5" /> },
    { id: "url",    label: "LinkedIn / Naukri", icon: <Link className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-2">
      {label && (
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-foreground">
            {label}{required && <span className="text-red-500 ml-0.5">*</span>}
          </label>
          {value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
            >
              <X className="h-3 w-3" /> Clear
            </button>
          )}
        </div>
      )}

      <div className="border rounded-lg overflow-hidden bg-card">
        <div className="flex border-b bg-muted/40 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                if (t.id === "saved") loadSavedResumes();
              }}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors flex-1 justify-center whitespace-nowrap
                ${tab === t.id
                  ? "bg-background text-foreground border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
                }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {tab === "paste" && (
          <div className="p-0">
            <Textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              rows={rows}
              className="border-0 rounded-none focus-visible:ring-0 resize-none font-mono text-xs leading-relaxed"
            />
            {value && (
              <div className="px-3 py-1.5 border-t bg-muted/30 text-xs text-muted-foreground">
                {value.split(/\s+/).filter(Boolean).length} words · {value.length} characters
              </div>
            )}
          </div>
        )}

        {tab === "upload" && (
          <div className="p-4">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.txt"
              className="hidden"
              onChange={onFileInput}
            />
            <div
              onDrop={onDrop}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer
                ${isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/30 hover:border-primary/50 hover:bg-muted/30"}`}
              onClick={() => fileInputRef.current?.click()}
            >
              {isUploading ? (
                <div className="flex flex-col items-center gap-3">
                  <Loader2 className="h-8 w-8 text-primary animate-spin" />
                  <p className="text-sm font-medium">Extracting text from file…</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <Upload className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Drop your resume here</p>
                    <p className="text-xs text-muted-foreground mt-1">or click to browse</p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    {["PDF", "DOCX", "DOC", "TXT"].map((ext) => (
                      <span key={ext} className="text-xs bg-muted px-2 py-0.5 rounded font-mono">{ext}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2 p-3 bg-muted/30 rounded-lg border border-dashed border-muted-foreground/20">
              <HardDrive className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <div className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">Google Drive / OneDrive?</span>{" "}
                Download your resume as PDF or DOCX first, then upload it here.
              </div>
            </div>

            {value && (
              <div className="mt-3 p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg">
                <p className="text-xs font-medium text-green-800 dark:text-green-200">
                  ✓ Resume extracted — {value.split(/\s+/).filter(Boolean).length} words
                </p>
                <button
                  type="button"
                  onClick={() => setTab("paste")}
                  className="text-xs text-green-700 dark:text-green-300 underline mt-0.5"
                >
                  Review & edit text →
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "saved" && (
          <div className="p-3 min-h-[120px]">
            {loadingSaved ? (
              <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading saved resumes…
              </div>
            ) : savedResumes.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No saved resumes yet.</p>
                <p className="text-xs mt-1">Upload or paste your resume first to save it.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {savedResumes.map((resume) => (
                  <button
                    key={resume.id}
                    type="button"
                    onClick={() => {
                      onChange(savedResumeToText(resume));
                      setTab("paste");
                      toast.success(`Loaded: ${resume.fullName ?? "Resume"}`);
                    }}
                    className="w-full text-left p-3 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium">{resume.fullName ?? "Untitled Resume"}</p>
                        {resume.email && <p className="text-xs text-muted-foreground">{resume.email}</p>}
                        {resume.skills?.length ? (
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                            {(() => {
                              const skills = Array.isArray(resume.skills)
                                ? resume.skills
                                : String(resume.skills).split(",").map((s: string) => s.trim()).filter(Boolean);
                              return skills.slice(0, 5).join(", ") + (skills.length > 5 ? "…" : "");
                            })()}
                          </p>
                        ) : null}
                      </div>
                      {resume.isDefault && (
                        <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Default</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "url" && (
          <div className="p-4 space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Paste your LinkedIn or Naukri profile URL</label>
              <div className="flex gap-2">
                <Input
                  value={profileUrl}
                  onChange={e => { setProfileUrl(e.target.value); setUrlResult(null); }}
                  placeholder="https://www.linkedin.com/in/yourname  or  https://www.naukri.com/mnjuser/profile"
                  className="text-sm"
                  onKeyDown={e => e.key === "Enter" && handleFetchUrl()}
                />
                <Button
                  type="button"
                  onClick={handleFetchUrl}
                  disabled={!profileUrl.trim() || urlFetching}
                  size="sm"
                  className="shrink-0"
                >
                  {urlFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Import"}
                </Button>
              </div>
              {profileUrl && (
                <a
                  href={profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary underline"
                >
                  <ExternalLink className="h-3 w-3" /> Open profile in new tab
                </a>
              )}
            </div>

            {urlResult && (
              <div className={`flex items-start gap-2 p-3 rounded-lg text-sm ${urlResult.success ? "bg-green-50 dark:bg-green-950/30 text-green-800 dark:text-green-200" : "bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200"}`}>
                {urlResult.success
                  ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  : <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />}
                <span>{urlResult.message}</span>
              </div>
            )}

            {!urlResult && (
              <div className="space-y-3">
                {isLinkedIn && (
                  <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                    <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-1">LinkedIn tip</p>
                    <p className="text-xs text-blue-600 dark:text-blue-400">
                      If auto-import is blocked, go to your LinkedIn profile → <strong>More</strong> → <strong>Save to PDF</strong>, then upload that PDF using the Upload tab.
                    </p>
                  </div>
                )}
                {isNaukri && (
                  <div className="p-3 bg-orange-50 dark:bg-orange-950/30 rounded-lg border border-orange-200 dark:border-orange-800">
                    <p className="text-xs font-semibold text-orange-700 dark:text-orange-300 mb-1">Naukri tip</p>
                    <p className="text-xs text-orange-600 dark:text-orange-400">
                      If auto-import is blocked, login to Naukri → <strong>My Profile</strong> → <strong>Download Resume</strong>, then upload the PDF here.
                    </p>
                  </div>
                )}
                {!isLinkedIn && !isNaukri && (
                  <div className="p-3 bg-muted/40 rounded-lg text-xs text-muted-foreground space-y-1">
                    <p className="font-medium text-foreground">Supported sources:</p>
                    <p>• <strong>LinkedIn</strong> — paste your public profile URL (e.g. linkedin.com/in/yourname)</p>
                    <p>• <strong>Naukri</strong> — paste your profile or resume URL</p>
                    <p className="text-xs mt-1 text-muted-foreground/70">Note: Some pages require login and cannot be imported automatically. Follow the download tips if import fails.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
