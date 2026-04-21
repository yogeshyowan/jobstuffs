import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  User, Phone, MapPin, Linkedin, Github, Globe, Briefcase, DollarSign,
  Clock, Shield, Package, Download, Pencil, Trash2, Plus, Save,
  CheckCircle2, BookOpen, Upload, Sparkles, Loader2, FileText, X, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import JSZip from "jszip";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");
const TOKEN_KEY = "jobstuffs_token";
function token() { return localStorage.getItem(TOKEN_KEY); }

function authFetch(path: string, opts: RequestInit = {}) {
  return fetch(`${API}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}`, ...(opts.headers || {}) },
  }).then(r => r.json());
}

interface AutofillProfile {
  id?: number;
  phone: string; address: string; city: string; state: string;
  zipCode: string; country: string; linkedinUrl: string; githubUrl: string;
  portfolioUrl: string; currentTitle: string; currentCompany: string;
  yearsExperience: string; desiredSalary: string; noticePeriod: string;
  workAuthorization: string; requireSponsorship: boolean; willingToRelocate: boolean;
}

interface QAItem { id: number; question: string; answer: string; company: string; category: string; timesUsed: number; }

const EMPTY_PROFILE: AutofillProfile = {
  phone: "", address: "", city: "", state: "", zipCode: "", country: "United States",
  linkedinUrl: "", githubUrl: "", portfolioUrl: "",
  currentTitle: "", currentCompany: "", yearsExperience: "", desiredSalary: "",
  noticePeriod: "2 weeks", workAuthorization: "US Citizen / Permanent Resident",
  requireSponsorship: false, willingToRelocate: false,
};

const PROFILE_FIELD_LABELS: Record<string, string> = {
  phone: "Phone", address: "Address", city: "City", state: "State", zipCode: "Zip",
  country: "Country", linkedinUrl: "LinkedIn", githubUrl: "GitHub", portfolioUrl: "Portfolio",
  currentTitle: "Job Title", currentCompany: "Company", yearsExperience: "Years Exp.",
  desiredSalary: "Salary", noticePeriod: "Notice Period", workAuthorization: "Work Auth.",
};

export default function AutofillProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<AutofillProfile>(EMPTY_PROFILE);
  const [qaList, setQaList] = useState<QAItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editingQA, setEditingQA] = useState<QAItem | null>(null);
  const [deleteQA, setDeleteQA] = useState<QAItem | null>(null);
  const [newQ, setNewQ] = useState("");
  const [newA, setNewA] = useState("");
  const [addingQA, setAddingQA] = useState(false);
  const [loadingQA, setLoadingQA] = useState(false);

  // Resume import state
  const [importLoading, setImportLoading] = useState(false);
  const [importedFields, setImportedFields] = useState<string[]>([]);
  const [importResumeText, setImportResumeText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (user) load(); }, [user]);

  async function load() {
    try {
      const data = await authFetch("/api/autofill/profile");
      if (data.autofillProfile) setProfile({ ...EMPTY_PROFILE, ...data.autofillProfile });
    } catch {}
    try {
      const qa = await authFetch("/api/autofill/questions");
      setQaList(Array.isArray(qa) ? qa : []);
    } catch {}
  }

  async function saveProfile() {
    setSaving(true);
    try {
      await authFetch("/api/autofill/profile", { method: "PUT", body: JSON.stringify(profile) });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast.success("Profile saved");
    } catch { toast.error("Failed to save"); }
    setSaving(false);
  }

  function field(key: keyof AutofillProfile) {
    return {
      value: (profile[key] as string) || "",
      onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
        setProfile(p => ({ ...p, [key]: e.target.value })),
    };
  }

  // ─── Resume Import ────────────────────────────────────────────
  async function handleFileUpload(file: File) {
    setImportLoading(true);
    setImportedFields([]);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const uploadRes = await fetch(`${API}/api/ai/upload-resume`, { method: "POST", body: fd });
      const uploadData = await uploadRes.json() as { text?: string; error?: string };
      if (!uploadRes.ok || !uploadData.text) { toast.error(uploadData.error ?? "Failed to extract resume text"); return; }

      setImportResumeText(uploadData.text);
      await parseAndFill(uploadData.text);
    } catch { toast.error("Upload failed"); }
    finally { setImportLoading(false); }
  }

  async function parseAndFill(text: string) {
    setImportLoading(true);
    try {
      const res = await fetch(`${API}/api/ai/parse-profile-from-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText: text }),
      });
      const parsed = await res.json() as Record<string, string>;
      if (!res.ok) { toast.error(parsed["error"] ?? "Failed to parse"); return; }

      const filled: string[] = [];
      const updates: Partial<AutofillProfile> = {};

      for (const key of Object.keys(PROFILE_FIELD_LABELS) as Array<keyof AutofillProfile>) {
        const val = parsed[key as string];
        if (val && typeof val === "string" && val.trim()) {
          (updates as Record<string, string>)[key] = val.trim();
          filled.push(key);
        }
      }

      setProfile(p => ({ ...p, ...updates }));
      setImportedFields(filled);
      toast.success(`${filled.length} fields auto-filled from your resume`);
    } catch { toast.error("Parse failed"); }
    finally { setImportLoading(false); }
  }

  // ─── Q&A actions ─────────────────────────────────────────────
  async function saveQA() {
    if (!editingQA) return;
    setLoadingQA(true);
    try {
      const updated = await authFetch(`/api/autofill/questions/${editingQA.id}`, {
        method: "PUT",
        body: JSON.stringify({ question: editingQA.question, answer: editingQA.answer }),
      });
      setQaList(q => q.map(x => x.id === updated.id ? updated : x));
      setEditingQA(null);
    } catch {}
    setLoadingQA(false);
  }

  async function deleteQAItem() {
    if (!deleteQA) return;
    await authFetch(`/api/autofill/questions/${deleteQA.id}`, { method: "DELETE" });
    setQaList(q => q.filter(x => x.id !== deleteQA.id));
    setDeleteQA(null);
  }

  async function addQA() {
    if (!newQ.trim() || !newA.trim()) return;
    setLoadingQA(true);
    try {
      const created = await authFetch("/api/autofill/questions", {
        method: "POST",
        body: JSON.stringify({ question: newQ, answer: newA }),
      });
      setQaList(q => [created, ...q]);
      setNewQ(""); setNewA(""); setAddingQA(false);
    } catch {}
    setLoadingQA(false);
  }

  async function downloadExtension() {
    const apiBase = window.location.origin + import.meta.env.BASE_URL.replace(/\/$/, "");
    const zip = new JSZip();
    const folder = zip.folder("jobstuffsai-extension")!;

    // ── manifest.json ────────────────────────────────────────────────────────
    folder.file("manifest.json", JSON.stringify({
      manifest_version: 3,
      name: "JobstuffsAI AutoFill",
      version: "1.0.0",
      description: "Auto-fill and auto-submit job applications on LinkedIn, Indeed, Greenhouse, Lever, Workday, and more using your JobstuffsAI profile.",
      permissions: ["storage", "activeTab", "scripting"],
      host_permissions: [
        "*://*.linkedin.com/*", "*://*.indeed.com/*", "*://*.greenhouse.io/*",
        "*://*.lever.co/*", "*://*.myworkdayjobs.com/*", "*://*.smartrecruiters.com/*",
        "*://*.bamboohr.com/*", "*://*.recruitee.com/*", "*://*.workable.com/*",
        "*://*.ashbyhq.com/*", "*://*.jobvite.com/*", "*://*.icims.com/*",
      ],
      content_scripts: [{
        matches: [
          "*://*.linkedin.com/*", "*://*.indeed.com/*", "*://*.greenhouse.io/*",
          "*://*.lever.co/*", "*://*.myworkdayjobs.com/*", "*://*.smartrecruiters.com/*",
          "*://*.bamboohr.com/*", "*://*.recruitee.com/*", "*://*.workable.com/*",
          "*://*.ashbyhq.com/*", "*://*.jobvite.com/*", "*://*.icims.com/*",
        ],
        js: ["content.js"],
        run_at: "document_idle",
      }],
      action: { default_popup: "popup.html", default_icon: { "48": "icon.png" } },
      background: { service_worker: "background.js" },
      browser_specific_settings: { gecko: { id: "autofill@jobstuffs.site", strict_min_version: "109.0" } },
    }, null, 2));

    // ── background.js ────────────────────────────────────────────────────────
    folder.file("background.js", `
chrome.runtime.onInstalled.addListener(() => {
  console.log("JobstuffsAI AutoFill installed");
});
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "GET_PROFILE") {
    chrome.storage.local.get(["token", "profile", "autoSubmit"], (data) => {
      sendResponse(data);
    });
    return true;
  }
});
`.trim());

    // ── popup.html ────────────────────────────────────────────────────────────
    folder.file("popup.html", `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>JobstuffsAI AutoFill</title>
  <link rel="stylesheet" href="popup.css"/>
</head>
<body>
  <div class="header">
    <span class="logo">⚡</span>
    <div>
      <div class="title">JobstuffsAI AutoFill</div>
      <div id="status" class="status disconnected">Not connected</div>
    </div>
  </div>

  <div id="connect-section">
    <p class="hint">Paste your API token from JobstuffsAI to connect your profile.</p>
    <input id="token-input" type="password" placeholder="Paste your token here…"/>
    <button id="connect-btn" class="btn primary">Connect Account</button>
  </div>

  <div id="connected-section" style="display:none">
    <div class="profile-box" id="profile-box">Loading profile…</div>
    <div class="setting-row">
      <label for="auto-submit-toggle">Auto-Submit after fill</label>
      <input type="checkbox" id="auto-submit-toggle"/>
    </div>
    <div class="setting-row">
      <label for="countdown-input">Submit countdown (sec)</label>
      <input type="number" id="countdown-input" min="0" max="10" value="3" style="width:50px"/>
    </div>
    <button id="fill-btn" class="btn primary">⚡ Fill This Page</button>
    <button id="disconnect-btn" class="btn secondary">Disconnect</button>
  </div>

  <script src="popup.js"></script>
</body>
</html>`);

    // ── popup.css ──────────────────────────────────────────────────────────────
    folder.file("popup.css", `
* { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
body { width: 300px; padding: 16px; background: #fff; color: #111; }
.header { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
.logo { font-size: 24px; }
.title { font-weight: 700; font-size: 14px; }
.status { font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 99px; margin-top: 2px; display: inline-block; }
.status.connected { background: #d1fae5; color: #065f46; }
.status.disconnected { background: #fee2e2; color: #991b1b; }
.hint { font-size: 12px; color: #666; margin-bottom: 10px; }
input[type=password], input[type=text] { width: 100%; border: 1px solid #d1d5db; border-radius: 6px; padding: 7px 10px; font-size: 13px; margin-bottom: 8px; }
.btn { width: 100%; padding: 9px; border: none; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer; margin-top: 6px; }
.btn.primary { background: #4f46e5; color: #fff; }
.btn.primary:hover { background: #4338ca; }
.btn.secondary { background: #f3f4f6; color: #374151; }
.btn.secondary:hover { background: #e5e7eb; }
.profile-box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px; font-size: 12px; margin-bottom: 12px; line-height: 1.6; }
.setting-row { display: flex; align-items: center; justify-content: space-between; margin: 8px 0; font-size: 12px; }
.setting-row input[type=number] { border: 1px solid #d1d5db; border-radius: 4px; padding: 3px 6px; }
`);

    // ── popup.js ──────────────────────────────────────────────────────────────
    folder.file("popup.js", `
const API_BASE = "${apiBase}";

function $(id) { return document.getElementById(id); }

chrome.storage.local.get(["token", "profile", "autoSubmit", "countdown"], (data) => {
  if (data.token && data.profile) {
    showConnected(data.profile);
    if (data.autoSubmit) $("auto-submit-toggle").checked = true;
    if (data.countdown !== undefined) $("countdown-input").value = data.countdown;
  }
});

$("connect-btn").addEventListener("click", async () => {
  const t = $("token-input").value.trim();
  if (!t) return alert("Please paste your token.");
  $("connect-btn").textContent = "Connecting…";
  try {
    const r = await fetch(API_BASE + "/api/autofill/profile", {
      headers: { Authorization: "Bearer " + t }
    });
    if (!r.ok) throw new Error("Invalid token");
    const data = await r.json();
    chrome.storage.local.set({ token: t, profile: data }, () => {
      showConnected(data);
    });
  } catch (e) {
    alert("Could not connect: " + e.message);
    $("connect-btn").textContent = "Connect Account";
  }
});

$("disconnect-btn").addEventListener("click", () => {
  chrome.storage.local.remove(["token", "profile"], () => {
    $("connected-section").style.display = "none";
    $("connect-section").style.display = "block";
    $("status").textContent = "Not connected";
    $("status").className = "status disconnected";
  });
});

$("auto-submit-toggle").addEventListener("change", (e) => {
  chrome.storage.local.set({ autoSubmit: e.target.checked });
});

$("countdown-input").addEventListener("change", (e) => {
  chrome.storage.local.set({ countdown: Number(e.target.value) });
});

$("fill-btn").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    chrome.scripting.executeScript({
      target: { tabId: tabs[0].id },
      files: ["content.js"]
    });
    chrome.tabs.sendMessage(tabs[0].id, { type: "AUTOFILL_NOW" });
  });
});

function showConnected(data) {
  $("connect-section").style.display = "none";
  $("connected-section").style.display = "block";
  $("status").textContent = "Connected";
  $("status").className = "status connected";
  const p = data.autofillProfile || {};
  const u = data.user || {};
  $("profile-box").innerHTML =
    "<strong>" + (u.name || "Your Profile") + "</strong><br>" +
    (p.currentTitle ? "🧑‍💼 " + p.currentTitle + "<br>" : "") +
    (p.city ? "📍 " + [p.city, p.state].filter(Boolean).join(", ") + "<br>" : "") +
    (p.phone ? "📞 " + p.phone + "<br>" : "") +
    (p.linkedinUrl ? "🔗 LinkedIn connected<br>" : "") +
    (p.desiredSalary ? "💰 " + p.desiredSalary : "");
}
`);

    // ── content.js ────────────────────────────────────────────────────────────
    folder.file("content.js", `
(function() {
  "use strict";
  const API_BASE = "${apiBase}";

  // ── Field matching rules ──────────────────────────────────────────────────
  const FIELD_RULES = [
    { keys: ["first_name","firstname","first-name","fname","given_name","givenname"], profile: "firstName" },
    { keys: ["last_name","lastname","last-name","lname","surname","family_name"], profile: "lastName" },
    { keys: ["full_name","fullname","full-name","your_name","applicant_name","name"], profile: "fullName" },
    { keys: ["email","e-mail","email_address"], profile: "email", type: "email" },
    { keys: ["phone","telephone","tel","mobile","cell","phonenumber","phone_number"], profile: "phone", type: "tel" },
    { keys: ["address","street","address1","street_address"], profile: "address" },
    { keys: ["city","town"], profile: "city" },
    { keys: ["state","province","region"], profile: "state" },
    { keys: ["zip","zipcode","postal","postcode"], profile: "zipCode" },
    { keys: ["country"], profile: "country" },
    { keys: ["linkedin","linkedin_url","linkedin_profile"], profile: "linkedinUrl" },
    { keys: ["github","github_url","github_profile"], profile: "githubUrl" },
    { keys: ["portfolio","website","personal_website","portfolio_url"], profile: "portfolioUrl" },
    { keys: ["current_title","job_title","current_position","title","position"], profile: "currentTitle" },
    { keys: ["current_company","company","employer","current_employer"], profile: "currentCompany" },
    { keys: ["years_experience","experience","years_of_experience","yoe"], profile: "yearsExperience" },
    { keys: ["salary","desired_salary","expected_salary","salary_expectation"], profile: "desiredSalary" },
    { keys: ["notice","notice_period","start_date","available","availability"], profile: "noticePeriod" },
    { keys: ["work_auth","authorization","work_authorization","eligible_to_work","authorized"], profile: "workAuthorization" },
    { keys: ["sponsorship","visa_sponsorship","require_sponsorship","need_sponsorship"], profile: "sponsorshipAnswer" },
    { keys: ["relocate","relocation","willing_to_relocate","open_to_relocation"], profile: "relocationAnswer" },
    { keys: ["cover_letter","coverletter","cover"], profile: "coverLetter" },
  ];

  // ── Normalize a string key ────────────────────────────────────────────────
  function normalize(s) {
    return (s || "").toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g,"_").replace(/^_|_$/g,"");
  }

  // ── Build profile object from API data ────────────────────────────────────
  function buildProfile(data) {
    const p = data.autofillProfile || {};
    const u = data.user || {};
    const nameParts = (u.name || "").split(" ");
    return {
      firstName: nameParts[0] || "",
      lastName: nameParts.slice(1).join(" ") || "",
      fullName: u.name || "",
      email: u.email || "",
      phone: p.phone || "",
      address: p.address || "",
      city: p.city || "",
      state: p.state || "",
      zipCode: p.zipCode || "",
      country: p.country || "United States",
      linkedinUrl: p.linkedinUrl || "",
      githubUrl: p.githubUrl || "",
      portfolioUrl: p.portfolioUrl || "",
      currentTitle: p.currentTitle || "",
      currentCompany: p.currentCompany || "",
      yearsExperience: p.yearsExperience || "",
      desiredSalary: p.desiredSalary || "",
      noticePeriod: p.noticePeriod || "",
      workAuthorization: p.workAuthorization || "",
      sponsorshipAnswer: p.requireSponsorship ? "Yes" : "No",
      relocationAnswer: p.willingToRelocate ? "Yes" : "No",
      coverLetter: "",
    };
  }

  // ── Find profile key for an input element ────────────────────────────────
  function matchField(el) {
    const attrs = [el.id, el.name, el.placeholder, el.getAttribute("autocomplete"),
                   el.getAttribute("data-field"), el.getAttribute("aria-label")];
    // also check associated label text
    if (el.id) {
      const lbl = document.querySelector('label[for="' + el.id + '"]');
      if (lbl) attrs.push(lbl.textContent);
    }
    const needle = normalize(attrs.filter(Boolean).join(" "));
    for (const rule of FIELD_RULES) {
      if (rule.keys.some(k => needle.includes(k))) return rule.profile;
      if (rule.type === el.type) return rule.profile;
    }
    return null;
  }

  // ── Set value on an input and trigger React/Vue/Angular events ────────────
  function setValue(el, value) {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      "value"
    );
    if (nativeSetter && nativeSetter.set) nativeSetter.set.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  // ── Fill a select element ─────────────────────────────────────────────────
  function fillSelect(el, value) {
    const lower = value.toLowerCase();
    for (const opt of el.options) {
      if (opt.text.toLowerCase().includes(lower) || opt.value.toLowerCase().includes(lower)) {
        el.value = opt.value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
    }
    return false;
  }

  // ── Fill radio/checkbox for yes/no fields ─────────────────────────────────
  function fillRadio(name, value) {
    const lower = value.toLowerCase();
    const radios = document.querySelectorAll('input[type="radio"][name="' + name + '"]');
    for (const r of radios) {
      const lbl = document.querySelector('label[for="' + r.id + '"]');
      const text = (lbl ? lbl.textContent : r.value).toLowerCase();
      if (text.includes(lower) || (lower === "yes" && (text.includes("yes") || text.includes("true"))) ||
          (lower === "no" && (text.includes("no") || text.includes("false")))) {
        r.checked = true;
        r.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }
    }
    return false;
  }

  // ── Main fill function ────────────────────────────────────────────────────
  function fillPage(profile) {
    let filled = 0;
    const inputs = document.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]), textarea, select');
    for (const el of inputs) {
      const key = matchField(el);
      if (!key || !profile[key]) continue;
      const val = profile[key];
      if (el.tagName === "SELECT") { if (fillSelect(el, val)) filled++; continue; }
      if (el.type === "radio") continue; // handled separately
      if (el.type === "checkbox") {
        const checkVal = val.toLowerCase();
        const shouldCheck = checkVal === "yes" || checkVal === "true";
        if (el.checked !== shouldCheck) { el.checked = shouldCheck; el.dispatchEvent(new Event("change", { bubbles: true })); filled++; }
        continue;
      }
      setValue(el, val);
      filled++;
    }
    // Radio groups
    const radioNames = new Set([...document.querySelectorAll('input[type="radio"]')].map(r => r.name));
    for (const name of radioNames) {
      const norm = normalize(name);
      for (const rule of FIELD_RULES) {
        if (rule.keys.some(k => norm.includes(k)) && profile[rule.profile]) {
          fillRadio(name, profile[rule.profile]);
        }
      }
    }
    return filled;
  }

  // ── Find submit/next button ───────────────────────────────────────────────
  function findSubmitButton() {
    const submitTexts = ["submit application","submit","apply now","apply","send application","complete application"];
    const nextTexts = ["next","continue","next step"];
    const all = [...document.querySelectorAll('button, input[type="submit"]')];
    // prefer submit over next
    for (const text of submitTexts) {
      const btn = all.find(b => b.textContent.trim().toLowerCase().includes(text) && !b.disabled);
      if (btn) return { btn, isNext: false };
    }
    for (const text of nextTexts) {
      const btn = all.find(b => b.textContent.trim().toLowerCase().includes(text) && !b.disabled);
      if (btn) return { btn, isNext: true };
    }
    return null;
  }

  // ── Countdown overlay before submit ──────────────────────────────────────
  function showCountdownAndSubmit(btn, secs) {
    if (secs <= 0) { btn.click(); return; }
    const overlay = document.createElement("div");
    overlay.style.cssText = "position:fixed;top:20px;right:20px;z-index:2147483647;background:#4f46e5;color:#fff;padding:14px 20px;border-radius:12px;font-family:sans-serif;font-size:14px;font-weight:600;box-shadow:0 4px 20px rgba(0,0,0,.3);display:flex;align-items:center;gap:12px;";
    overlay.innerHTML = '<span id="jsa-count">Submitting in ' + secs + 's…</span><button id="jsa-cancel" style="background:#fff;color:#4f46e5;border:none;border-radius:6px;padding:4px 10px;cursor:pointer;font-weight:600;">Cancel</button>';
    document.body.appendChild(overlay);
    document.getElementById("jsa-cancel").onclick = () => { clearInterval(timer); overlay.remove(); };
    let remaining = secs;
    const timer = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(timer);
        overlay.remove();
        btn.click();
      } else {
        document.getElementById("jsa-count").textContent = "Submitting in " + remaining + "s…";
      }
    }, 1000);
  }

  // ── Inject floating AutoFill button ──────────────────────────────────────
  function injectButton(profile, autoSubmit, countdown) {
    if (document.getElementById("jsa-btn")) return;
    const btn = document.createElement("div");
    btn.id = "jsa-btn";
    btn.textContent = "⚡ AutoFill";
    btn.style.cssText = "position:fixed;bottom:24px;right:24px;z-index:2147483647;background:#4f46e5;color:#fff;padding:12px 20px;border-radius:50px;font-family:sans-serif;font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 20px rgba(79,70,229,.5);transition:transform .15s;user-select:none;";
    btn.onmouseenter = () => btn.style.transform = "scale(1.05)";
    btn.onmouseleave = () => btn.style.transform = "";
    btn.onclick = () => {
      const count = fillPage(profile);
      showToast("⚡ Filled " + count + " fields", "#4f46e5");
      if (autoSubmit) {
        setTimeout(() => {
          const result = findSubmitButton();
          if (result) showCountdownAndSubmit(result.btn, countdown);
          else showToast("⚠️ No submit button found — please submit manually", "#f59e0b");
        }, 600);
      }
    };
    document.body.appendChild(btn);
  }

  // ── Toast notification ────────────────────────────────────────────────────
  function showToast(msg, color) {
    const t = document.createElement("div");
    t.textContent = msg;
    t.style.cssText = "position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:2147483647;background:" + color + ";color:#fff;padding:10px 20px;border-radius:10px;font-family:sans-serif;font-size:13px;font-weight:600;box-shadow:0 4px 16px rgba(0,0,0,.25);pointer-events:none;";
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  // ── LinkedIn Easy Apply modal watcher ─────────────────────────────────────
  function watchLinkedIn(profile, autoSubmit, countdown) {
    const observer = new MutationObserver(() => {
      const modal = document.querySelector(".jobs-easy-apply-modal, .jobs-apply-form");
      if (modal && !modal.getAttribute("data-jsa-filled")) {
        modal.setAttribute("data-jsa-filled", "1");
        setTimeout(() => {
          fillPage(profile);
          showToast("⚡ LinkedIn Easy Apply filled", "#4f46e5");
          if (autoSubmit) {
            setTimeout(() => {
              const result = findSubmitButton();
              if (result) showCountdownAndSubmit(result.btn, countdown);
            }, 800);
          }
        }, 800);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // ── Init ──────────────────────────────────────────────────────────────────
  chrome.storage.local.get(["token", "profile", "autoSubmit", "countdown"], (data) => {
    if (!data.token || !data.profile) return;
    const profile = buildProfile(data.profile);
    const autoSubmit = !!data.autoSubmit;
    const countdown = data.countdown !== undefined ? data.countdown : 3;
    injectButton(profile, autoSubmit, countdown);
    if (window.location.hostname.includes("linkedin.com")) {
      watchLinkedIn(profile, autoSubmit, countdown);
    }
  });

  // ── Listen for manual trigger from popup ─────────────────────────────────
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "AUTOFILL_NOW") {
      chrome.storage.local.get(["token","profile","autoSubmit","countdown"], (data) => {
        if (!data.profile) return;
        const profile = buildProfile(data.profile);
        const count = fillPage(profile);
        showToast("⚡ Filled " + count + " fields", "#4f46e5");
        if (data.autoSubmit) {
          setTimeout(() => {
            const result = findSubmitButton();
            if (result) showCountdownAndSubmit(result.btn, data.countdown || 3);
          }, 600);
        }
      });
    }
  });
})();
`);

    // ── icon.png placeholder (1x1 purple pixel) ───────────────────────────────
    // Base64 encoded tiny purple PNG
    const iconB64 = "iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAABmJLR0QA/wD/AP+gvaeTAAAAX0lEQVRoge3BMQEAAADCoPVP7WsIoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAeAMBuAABHgAAAABJRU5ErkJggg==";
    folder.file("icon.png", iconB64, { base64: true });

    // ── README.txt ────────────────────────────────────────────────────────────
    folder.file("README.txt", `JobstuffsAI AutoFill Extension
================================

INSTALL GUIDE (all browsers)

─── Chrome & Edge ───────────────────────────────────────
1. Unzip this folder
2. Open Chrome → chrome://extensions/  (Edge → edge://extensions/)
3. Enable "Developer mode" (toggle top-right)
4. Click "Load unpacked"
5. Select the "jobstuffsai-extension" folder
6. The ⚡ icon appears in your toolbar

─── Firefox ─────────────────────────────────────────────
1. Unzip this folder
2. Open Firefox → about:debugging#/runtime/this-firefox
3. Click "Load Temporary Add-on…"
4. Select the manifest.json inside the "jobstuffsai-extension" folder
5. The ⚡ icon appears in your toolbar
   (Note: temporary add-on — reload after restart)

─── Opera ───────────────────────────────────────────────
1. Unzip this folder
2. Open Opera → opera://extensions/
3. Enable "Developer mode" (top-right)
4. Click "Load unpacked"
5. Select the "jobstuffsai-extension" folder

─── CONNECT YOUR ACCOUNT ────────────────────────────────
1. Click the ⚡ icon → go to Zapier Automation page in JobstuffsAI
2. Copy your Webhook Token
3. Paste it in the extension popup → "Connect Account"

─── USAGE ───────────────────────────────────────────────
• Visit any job application page
• The "⚡ AutoFill" button appears (bottom-right corner)
• Click it → all fields fill instantly
• Enable "Auto-Submit" in the popup for hands-free apply
  (a countdown shows before submitting — you can cancel)

SUPPORTED SITES
LinkedIn Easy Apply, Indeed, Greenhouse, Lever, Workday,
SmartRecruiters, BambooHR, Recruitee, Workable, Ashby,
Jobvite, iCIMS, and most standard ATS job forms.

Support: ${window.location.origin}
`);

    // ── Generate ZIP and download ─────────────────────────────────────────────
    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "jobstuffsai-extension.zip";
    a.click();
    toast.success("Extension downloaded — follow the README.txt to install");
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-950">
          <Package className="h-7 w-7 text-blue-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">AutoFill Profile</h1>
          <p className="text-muted-foreground text-sm">Central profile used by AutoApplyAI, LoopApplyAI, and the Chrome extension to fill job applications automatically</p>
        </div>
        <Button onClick={downloadExtension} variant="outline" className="ml-auto gap-2 shrink-0">
          <Download className="h-4 w-4" /> Download Extension
        </Button>
      </div>

      {/* How it connects banner */}
      <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-900">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-start gap-3">
            <BookOpen className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
            <div className="text-sm text-blue-800 dark:text-blue-300">
              <span className="font-semibold">Central profile — used everywhere:</span> Fill in your profile once (or import from your resume below) →
              <strong> AutoApplyAI</strong> and <strong>LoopApplyAI</strong> automatically use it to prefill campaigns and application packets —
              no re-entering your info every time. The <strong>Chrome extension</strong> also uses it to fill application forms on any job portal.
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="profile">
        <TabsList className="grid grid-cols-2 w-full max-w-xs">
          <TabsTrigger value="profile">My Profile</TabsTrigger>
          <TabsTrigger value="qa">Q&amp;A Bank <Badge className="ml-1.5 text-xs" variant="secondary">{qaList.length}</Badge></TabsTrigger>
        </TabsList>

        {/* ── PROFILE TAB ── */}
        <TabsContent value="profile" className="mt-4 space-y-4">

          {/* ── RESUME IMPORT CARD ── */}
          <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                Auto-fill from Resume
                <Badge variant="secondary" className="text-xs ml-auto">Recommended</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Upload your resume — AI will automatically extract and fill all your profile fields.</p>

              <div className="flex gap-3 flex-wrap">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.txt"
                  className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); e.target.value = ""; }}
                />
                <Button
                  onClick={() => fileRef.current?.click()}
                  disabled={importLoading}
                  className="gap-2"
                >
                  {importLoading ? <><Loader2 className="h-4 w-4 animate-spin" />Parsing…</> : <><Upload className="h-4 w-4" />Upload Resume (PDF/DOCX/TXT)</>}
                </Button>
                {importResumeText && !importLoading && (
                  <Button variant="outline" onClick={() => parseAndFill(importResumeText)} className="gap-2">
                    <RefreshCw className="h-4 w-4" />Re-parse
                  </Button>
                )}
              </div>

              {/* OR paste */}
              {!importResumeText && (
                <details className="group">
                  <summary className="text-xs text-primary cursor-pointer hover:underline select-none">Or paste resume text instead</summary>
                  <div className="mt-2 space-y-2">
                    <Textarea
                      placeholder="Paste your resume text here…"
                      rows={5}
                      className="text-xs font-mono resize-none"
                      onChange={e => setImportResumeText(e.target.value)}
                    />
                    <Button size="sm" onClick={() => parseAndFill(importResumeText)} disabled={importLoading || !importResumeText.trim()} className="gap-2">
                      {importLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      Parse &amp; Fill
                    </Button>
                  </div>
                </details>
              )}

              {/* Filled fields summary */}
              {importedFields.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-xs text-muted-foreground self-center">Auto-filled:</span>
                  {importedFields.map(f => (
                    <Badge key={f} variant="secondary" className="text-xs gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      {PROFILE_FIELD_LABELS[f] ?? f}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Contact */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Phone className="h-4 w-4" /> Contact Info</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Phone Number</Label><Input placeholder="+1 555-000-0000" {...field("phone")} /></div>
              <div><Label>Country</Label><Input placeholder="United States" {...field("country")} /></div>
              <div className="sm:col-span-2"><Label>Street Address</Label><Input placeholder="123 Main St" {...field("address")} /></div>
              <div><Label>City</Label><Input placeholder="San Francisco" {...field("city")} /></div>
              <div><Label>State / Province</Label><Input placeholder="CA" {...field("state")} /></div>
              <div><Label>Zip / Postal Code</Label><Input placeholder="94102" {...field("zipCode")} /></div>
            </CardContent>
          </Card>

          {/* Online Presence */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Globe className="h-4 w-4" /> Online Presence</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="flex items-center gap-1"><Linkedin className="h-3.5 w-3.5 text-blue-600" /> LinkedIn URL</Label>
                <Input placeholder="linkedin.com/in/yourname" {...field("linkedinUrl")} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Github className="h-3.5 w-3.5" /> GitHub URL</Label>
                <Input placeholder="github.com/yourname" {...field("githubUrl")} />
              </div>
              <div className="sm:col-span-2">
                <Label className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" /> Portfolio / Website</Label>
                <Input placeholder="yoursite.com" {...field("portfolioUrl")} />
              </div>
            </CardContent>
          </Card>

          {/* Job Details */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Briefcase className="h-4 w-4" /> Job &amp; Experience</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><Label>Current Job Title</Label><Input placeholder="Senior Software Engineer" {...field("currentTitle")} /></div>
              <div><Label>Current Company</Label><Input placeholder="Acme Corp" {...field("currentCompany")} /></div>
              <div><Label>Years of Experience</Label><Input placeholder="5" {...field("yearsExperience")} /></div>
              <div>
                <Label className="flex items-center gap-1"><DollarSign className="h-3.5 w-3.5" /> Desired Salary</Label>
                <Input placeholder="$120,000" {...field("desiredSalary")} />
              </div>
            </CardContent>
          </Card>

          {/* Work Auth */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2"><Shield className="h-4 w-4" /> Work Authorization</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label>Authorization Status</Label>
                <Input placeholder="US Citizen / Permanent Resident" {...field("workAuthorization")} />
              </div>
              <div>
                <Label className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Notice Period</Label>
                <Input placeholder="2 weeks" {...field("noticePeriod")} />
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium text-sm">Require Visa Sponsorship?</div>
                  <div className="text-xs text-muted-foreground">Do you need H1B or other sponsorship?</div>
                </div>
                <Switch checked={profile.requireSponsorship} onCheckedChange={v => setProfile(p => ({ ...p, requireSponsorship: v }))} />
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <div className="font-medium text-sm">Willing to Relocate?</div>
                  <div className="text-xs text-muted-foreground">Open to moving for the right role?</div>
                </div>
                <Switch checked={profile.willingToRelocate} onCheckedChange={v => setProfile(p => ({ ...p, willingToRelocate: v }))} />
              </div>
            </CardContent>
          </Card>

          <Button onClick={saveProfile} disabled={saving} className="gap-2 w-full sm:w-auto">
            {saved ? <><CheckCircle2 className="h-4 w-4" /> Saved!</> : <><Save className="h-4 w-4" /> {saving ? "Saving…" : "Save Profile"}</>}
          </Button>
        </TabsContent>

        {/* ── Q&A BANK TAB ── */}
        <TabsContent value="qa" className="mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Questions and your answers reused automatically across portals.</p>
            <Button size="sm" onClick={() => setAddingQA(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add Q&amp;A
            </Button>
          </div>

          {addingQA && (
            <Card className="border-blue-200">
              <CardContent className="pt-4 space-y-3">
                <div><Label>Question</Label><Input placeholder="Why do you want to work here?" value={newQ} onChange={e => setNewQ(e.target.value)} /></div>
                <div><Label>Your Answer</Label><Textarea placeholder="Write your answer…" value={newA} onChange={e => setNewA(e.target.value)} className="resize-none" rows={3} /></div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={addQA} disabled={loadingQA}>Save</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setAddingQA(false); setNewQ(""); setNewA(""); }}>Cancel</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {qaList.length === 0 && !addingQA && (
            <Card>
              <CardContent className="pt-6 pb-6 text-center">
                <BookOpen className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                <p className="font-medium text-sm">No Q&amp;A saved yet</p>
                <p className="text-xs text-muted-foreground mt-1">AutoFill on any portal will auto-answer and save new questions here.</p>
              </CardContent>
            </Card>
          )}

          {qaList.map(qa => (
            <Card key={qa.id}>
              <CardContent className="pt-4 pb-4">
                {editingQA?.id === qa.id ? (
                  <div className="space-y-3">
                    <div><Label>Question</Label>
                      <Input value={editingQA.question} onChange={e => setEditingQA(x => x ? { ...x, question: e.target.value } : x)} />
                    </div>
                    <div><Label>Answer</Label>
                      <Textarea value={editingQA.answer} onChange={e => setEditingQA(x => x ? { ...x, answer: e.target.value } : x)} rows={3} className="resize-none" />
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={saveQA} disabled={loadingQA}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingQA(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="font-medium text-sm">{qa.question}</p>
                        <p className="text-muted-foreground text-sm mt-1">{qa.answer}</p>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingQA(qa)}><Pencil className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => setDeleteQA(qa)}><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-2">
                      {qa.company && <Badge variant="outline" className="text-xs">{qa.company}</Badge>}
                      <Badge variant="secondary" className="text-xs">{qa.timesUsed || 0}× used</Badge>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>
      </Tabs>

      <AlertDialog open={!!deleteQA} onOpenChange={o => { if (!o) setDeleteQA(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this Q&amp;A?</AlertDialogTitle>
            <AlertDialogDescription>"{deleteQA?.question}" will be permanently removed.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteQAItem} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
