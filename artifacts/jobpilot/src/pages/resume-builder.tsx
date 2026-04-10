import { useState, useRef, useEffect } from "react";
import {
  FileText, Plus, Trash2, Download, Sparkles,
  User, Briefcase, GraduationCap, Star, Award,
  Palette, Eye, X, ChevronDown, ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";

const API = import.meta.env.BASE_URL.replace(/\/$/, "");
const uid = () => Math.random().toString(36).slice(2, 9);
function esc(s: string | undefined | null): string {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

interface PersonalInfo {
  name: string; email: string; phone: string;
  location: string; linkedin: string; website: string;
  title: string; photoUrl: string;
}
interface Experience {
  id: string; company: string; title: string;
  startDate: string; endDate: string; current: boolean;
  location: string; description: string;
}
interface Education {
  id: string; institution: string; degree: string;
  field: string; startDate: string; endDate: string; gpa: string;
}
interface Certification { id: string; name: string; issuer: string; date: string; }
interface Project { id: string; name: string; description: string; tech: string; url: string; }
interface ResumeOptions {
  template: "modern" | "classic" | "creative" | "minimal" | "ats";
  color: string;
  descriptionType: "concise" | "detailed" | "achievement";
  emphasisKeywords: string[];
  includePhoto: boolean;
  spacing: "compact" | "normal" | "spacious";
}
interface EnhancedData {
  summary: string;
  enhancedExperiences: Array<{ id: string; bullets: string[] }>;
}

const COLORS: Record<string, { name: string; primary: string; dark: string; light: string; bg: string }> = {
  blue:   { name: "Electric Blue", primary: "#3b82f6", dark: "#1d4ed8", light: "#dbeafe", bg: "#eff6ff" },
  green:  { name: "Forest Green",  primary: "#16a34a", dark: "#15803d", light: "#dcfce7", bg: "#f0fdf4" },
  gray:   { name: "Slate Gray",    primary: "#475569", dark: "#334155", light: "#e2e8f0", bg: "#f8fafc" },
  black:  { name: "Midnight",      primary: "#1e293b", dark: "#0f172a", light: "#e2e8f0", bg: "#f1f5f9" },
  purple: { name: "Royal Purple",  primary: "#7c3aed", dark: "#6d28d9", light: "#ede9fe", bg: "#f5f3ff" },
  red:    { name: "Crimson Red",   primary: "#dc2626", dark: "#b91c1c", light: "#fee2e2", bg: "#fff1f2" },
  teal:   { name: "Ocean Teal",    primary: "#0d9488", dark: "#0f766e", light: "#ccfbf1", bg: "#f0fdfa" },
};

const SP = {
  compact:  { base: "9.5pt",  lh: "1.35", hp: "18px 26px", sp: "16px 16px", mp: "16px 22px", nm: "20pt", sm: "12px", eg: "11px" },
  normal:   { base: "10.5pt", lh: "1.5",  hp: "26px 32px", sp: "22px 20px", mp: "22px 28px", nm: "24pt", sm: "16px", eg: "15px" },
  spacious: { base: "11pt",   lh: "1.65", hp: "34px 38px", sp: "28px 24px", mp: "28px 34px", nm: "28pt", sm: "22px", eg: "20px" },
};

const TEMPLATES = [
  { id: "modern",   label: "Modern",       desc: "Two-column with colored header" },
  { id: "classic",  label: "Classic",      desc: "Traditional single-column" },
  { id: "creative", label: "Creative",     desc: "Bold colored sidebar" },
  { id: "minimal",  label: "Minimal",      desc: "Clean with generous whitespace" },
  { id: "ats",      label: "ATS-Friendly", desc: "Plain text, max parsability" },
];

function getBullets(exp: Experience, idx: number, enh: EnhancedData | null): string[] {
  const found = enh?.enhancedExperiences?.find(e => e.id === `experience_index_${idx}`);
  if (found?.bullets?.length) return found.bullets;
  if (exp.description) return exp.description.split("\n").filter(l => l.trim());
  return [];
}

function modernHTML(p: PersonalInfo, exps: Experience[], edu: Education[], skills: string[], certs: Certification[], projs: Project[], opts: ResumeOptions, enh: EnhancedData | null): string {
  const c = COLORS[opts.color] || COLORS.blue;
  const sp = SP[opts.spacing] || SP.normal;
  const summary = enh?.summary || "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.name)} Resume</title><style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',Calibri,Arial,sans-serif;font-size:${sp.base};color:#1a1a2e;background:#fff}
.hdr{background:${c.primary};color:#fff;padding:${sp.hp};display:flex;align-items:center;gap:18px}
.photo{width:70px;height:70px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,0.6);flex-shrink:0}
.h-name{font-size:${sp.nm};font-weight:700;letter-spacing:-0.3px}.h-title{font-size:11.5pt;opacity:0.88;margin-top:3px;font-weight:300}
.h-contacts{display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;font-size:8.5pt;opacity:0.85}
.body{display:grid;grid-template-columns:205px 1fr}
.sidebar{background:${c.bg};padding:${sp.sp};border-right:1px solid ${c.primary}1a}
.main{padding:${sp.mp}}
.stitle{font-size:8pt;font-weight:800;text-transform:uppercase;letter-spacing:1.8px;color:${c.primary};margin-top:${sp.sm};margin-bottom:8px;border-bottom:2px solid ${c.primary};padding-bottom:3px}
.stitle:first-child{margin-top:0}
.skill{display:inline-block;background:${c.light};color:${c.dark};padding:2px 8px;border-radius:10px;font-size:8pt;margin:2px 2px 2px 0;border:1px solid ${c.primary}28}
.edu-item{margin-bottom:10px}.edu-inst{font-weight:600;font-size:9.5pt;color:${c.dark}}.edu-deg{font-size:8.5pt;color:#555;margin-top:1px}.edu-date{font-size:8pt;color:#888;margin-top:1px}
.cert-item{margin-bottom:8px}.cert-name{font-size:9pt;font-weight:600}.cert-sub{font-size:8pt;color:#666}
.mtitle{font-size:8pt;font-weight:800;text-transform:uppercase;letter-spacing:1.8px;color:${c.primary};margin-top:${sp.sm};margin-bottom:8px;border-bottom:2px solid ${c.primary};padding-bottom:3px}
.mtitle:first-child{margin-top:0}
.summary{font-size:10pt;line-height:${sp.lh};color:#333}
.exp{margin-bottom:${sp.eg}}.exp-top{display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:4px}
.exp-job{font-weight:700;font-size:10.5pt}.exp-date{font-size:8.5pt;color:#666;white-space:nowrap}
.exp-co{font-size:9.5pt;color:${c.primary};font-weight:500;margin-top:2px}.exp-loc{font-size:8.5pt;color:#888}
.bullets{margin-top:5px;padding-left:15px}.bullets li{font-size:9.5pt;line-height:${sp.lh};margin-bottom:2px;color:#333}
.proj-item{margin-bottom:${sp.eg}}.proj-name{font-weight:600;font-size:10pt}.proj-tech{font-size:8pt;color:${c.primary};margin:2px 0}
@media print{@page{margin:8mm;size:A4}.hdr,.sidebar{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="hdr">
${opts.includePhoto && p.photoUrl ? `<img src="${esc(p.photoUrl)}" class="photo" alt="${esc(p.name)}" />` : ""}
<div><div class="h-name">${esc(p.name)}</div>${p.title ? `<div class="h-title">${esc(p.title)}</div>` : ""}
<div class="h-contacts">${[p.email && `✉ ${esc(p.email)}`, p.phone && `📞 ${esc(p.phone)}`, p.location && `📍 ${esc(p.location)}`, p.linkedin && `🔗 ${esc(p.linkedin)}`, p.website && `🌐 ${esc(p.website)}`].filter(Boolean).map(v => `<span>${v}</span>`).join("")}</div></div>
</div>
<div class="body">
<div class="sidebar">
${skills.length ? `<div class="stitle">Skills</div><div>${skills.map(s => `<span class="skill">${esc(s)}</span>`).join("")}</div>` : ""}
${edu.length ? `<div class="stitle">Education</div>${edu.map(e => `<div class="edu-item"><div class="edu-inst">${esc(e.institution)}</div><div class="edu-deg">${esc(e.degree)}${e.field ? ` in ${esc(e.field)}` : ""}</div>${e.gpa ? `<div class="edu-date">GPA: ${esc(e.gpa)}</div>` : ""}<div class="edu-date">${esc(e.startDate)} – ${esc(e.endDate)}</div></div>`).join("")}` : ""}
${certs.length ? `<div class="stitle">Certifications</div>${certs.map(c2 => `<div class="cert-item"><div class="cert-name">${esc(c2.name)}</div><div class="cert-sub">${esc(c2.issuer)}${c2.date ? ` · ${esc(c2.date)}` : ""}</div></div>`).join("")}` : ""}
</div>
<div class="main">
${summary ? `<div class="mtitle">Summary</div><p class="summary">${esc(summary)}</p>` : ""}
${exps.length ? `<div class="mtitle">Experience</div>${exps.map((e, i) => { const bs = getBullets(e, i, enh); return `<div class="exp"><div class="exp-top"><span class="exp-job">${esc(e.title)}</span><span class="exp-date">${esc(e.startDate)} – ${e.current ? "Present" : esc(e.endDate)}</span></div><div class="exp-top" style="margin-top:2px"><span class="exp-co">${esc(e.company)}</span>${e.location ? `<span class="exp-loc">${esc(e.location)}</span>` : ""}</div>${bs.length ? `<ul class="bullets">${bs.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}</div>`; }).join("")}` : ""}
${projs.length ? `<div class="mtitle">Projects</div>${projs.map(p2 => `<div class="proj-item"><div class="exp-top"><span class="proj-name">${esc(p2.name)}</span>${p2.url ? `<span style="font-size:8pt;color:${c.primary}">${esc(p2.url)}</span>` : ""}</div>${p2.tech ? `<div class="proj-tech">${esc(p2.tech)}</div>` : ""}<p style="font-size:9.5pt;color:#444;line-height:${sp.lh}">${esc(p2.description)}</p></div>`).join("")}` : ""}
</div></div></body></html>`;
}

function classicHTML(p: PersonalInfo, exps: Experience[], edu: Education[], skills: string[], certs: Certification[], projs: Project[], opts: ResumeOptions, enh: EnhancedData | null): string {
  const c = COLORS[opts.color] || COLORS.blue;
  const sp = SP[opts.spacing] || SP.normal;
  const summary = enh?.summary || "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.name)} Resume</title><style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:Georgia,'Times New Roman',serif;font-size:${sp.base};color:#111;background:#fff;padding:${sp.mp}}
.name{font-size:${sp.nm};font-weight:bold;text-align:center;letter-spacing:0.5px}
.sub-title{font-size:11pt;text-align:center;color:${c.primary};margin-top:4px}
.contacts{text-align:center;font-size:8.5pt;color:#555;margin-top:6px;display:flex;justify-content:center;flex-wrap:wrap;gap:8px}
.sep{color:#ccc}
.stitle{font-size:8.5pt;font-weight:bold;text-transform:uppercase;letter-spacing:2px;color:${c.dark};border-bottom:1.5px solid ${c.primary};padding-bottom:2px;margin-top:${sp.sm};margin-bottom:8px}
.summary{font-size:10pt;line-height:${sp.lh};color:#333}
.exp{margin-bottom:${sp.eg}}.exp-top{display:flex;justify-content:space-between;align-items:baseline}
.exp-job{font-weight:bold;font-size:10.5pt}.exp-date{font-size:8.5pt;color:#555}
.exp-co{font-size:10pt;font-style:italic;color:${c.dark};margin-top:2px}
.bullets{margin-top:5px;padding-left:18px}.bullets li{line-height:${sp.lh};margin-bottom:3px;font-size:9.5pt}
.edu-row{display:flex;justify-content:space-between}.edu-item{margin-bottom:10px}
.edu-deg{font-weight:bold;font-size:10pt}.edu-date{font-size:8.5pt;color:#555}.edu-inst{font-style:italic;font-size:9.5pt;color:#444;margin-top:2px}
.skills-wrap{display:flex;flex-wrap:wrap;gap:4px}
.skill{font-size:9.5pt;color:#333;padding-right:8px;position:relative}.skill::after{content:"•";position:absolute;right:0;color:#bbb}.skill:last-child::after{content:""}
.cert-item{margin-bottom:6px}.cert-name{font-weight:bold;font-size:9.5pt}.cert-sub{font-size:8.5pt;color:#666}
.proj-item{margin-bottom:10px}.proj-name{font-weight:bold;font-size:10pt}
@media print{@page{margin:15mm;size:A4}}
</style></head><body>
<div class="name">${esc(p.name)}</div>
${p.title ? `<div class="sub-title">${esc(p.title)}</div>` : ""}
<div class="contacts">${[p.email, p.phone, p.location, p.linkedin, p.website].filter(Boolean).map((v, i, arr) => `<span>${esc(v!)}</span>${i < arr.length - 1 ? '<span class="sep">|</span>' : ""}`).join("")}</div>
${summary ? `<div class="stitle">Professional Summary</div><p class="summary">${esc(summary)}</p>` : ""}
${exps.length ? `<div class="stitle">Work Experience</div>${exps.map((e, i) => { const bs = getBullets(e, i, enh); return `<div class="exp"><div class="exp-top"><span class="exp-job">${esc(e.title)}</span><span class="exp-date">${esc(e.startDate)} – ${e.current ? "Present" : esc(e.endDate)}</span></div><div class="exp-co">${esc(e.company)}${e.location ? ` · ${esc(e.location)}` : ""}</div>${bs.length ? `<ul class="bullets">${bs.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}</div>`; }).join("")}` : ""}
${edu.length ? `<div class="stitle">Education</div>${edu.map(e => `<div class="edu-item"><div class="edu-row"><span class="edu-deg">${esc(e.degree)}${e.field ? ` in ${esc(e.field)}` : ""}</span><span class="edu-date">${esc(e.startDate)} – ${esc(e.endDate)}</span></div><div class="edu-inst">${esc(e.institution)}${e.gpa ? ` · GPA: ${esc(e.gpa)}` : ""}</div></div>`).join("")}` : ""}
${skills.length ? `<div class="stitle">Skills</div><div class="skills-wrap">${skills.map(s => `<span class="skill">${esc(s)}</span>`).join("")}</div>` : ""}
${certs.length ? `<div class="stitle">Certifications</div>${certs.map(c2 => `<div class="cert-item"><div class="cert-name">${esc(c2.name)}</div><div class="cert-sub">${esc(c2.issuer)}${c2.date ? ` · ${esc(c2.date)}` : ""}</div></div>`).join("")}` : ""}
${projs.length ? `<div class="stitle">Projects</div>${projs.map(p2 => `<div class="proj-item"><div class="proj-name">${esc(p2.name)}${p2.url ? ` — ${esc(p2.url)}` : ""}</div>${p2.tech ? `<div style="font-size:8.5pt;font-style:italic;color:${c.primary};margin:2px 0">${esc(p2.tech)}</div>` : ""}<p style="font-size:9.5pt;line-height:${sp.lh};color:#444">${esc(p2.description)}</p></div>`).join("")}` : ""}
</body></html>`;
}

function creativeHTML(p: PersonalInfo, exps: Experience[], edu: Education[], skills: string[], certs: Certification[], projs: Project[], opts: ResumeOptions, enh: EnhancedData | null): string {
  const c = COLORS[opts.color] || COLORS.blue;
  const sp = SP[opts.spacing] || SP.normal;
  const summary = enh?.summary || "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.name)} Resume</title><style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',Helvetica,Arial,sans-serif;font-size:${sp.base};color:#1a1a2e;background:#fff;display:grid;grid-template-columns:235px 1fr;min-height:100vh}
.sidebar{background:${c.primary};color:#fff;padding:${sp.sp};display:flex;flex-direction:column;gap:16px}
.s-photo{width:85px;height:85px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,0.5);margin:0 auto 6px;display:block}
.s-name{font-size:${sp.nm};font-weight:800;text-align:center;line-height:1.2;word-break:break-word}
.s-title{font-size:9.5pt;text-align:center;opacity:0.82;font-weight:300;margin-top:3px}
.s-divider{border:none;border-top:1px solid rgba(255,255,255,0.2);margin:2px 0}
.s-stitle{font-size:7.5pt;font-weight:800;text-transform:uppercase;letter-spacing:2px;opacity:0.65;margin-bottom:6px}
.s-contact{font-size:8.5pt;opacity:0.88;margin-bottom:5px;word-break:break-all}
.s-skill{display:block;background:rgba(255,255,255,0.15);border:1px solid rgba(255,255,255,0.22);padding:3px 10px;border-radius:12px;font-size:8.5pt;margin-bottom:4px;text-align:center}
.s-edu-inst{font-weight:600;font-size:9.5pt;opacity:0.95}.s-edu-deg{font-size:8.5pt;opacity:0.72;margin-top:1px}.s-edu-date{font-size:8pt;opacity:0.6;margin-top:1px}.s-edu-item{margin-bottom:10px}
.main{padding:${sp.mp};display:flex;flex-direction:column;gap:${sp.sm}}
.mtitle{font-size:8pt;font-weight:800;text-transform:uppercase;letter-spacing:1.8px;color:${c.primary};border-bottom:2px solid ${c.primary};padding-bottom:3px}
.summary{font-size:10pt;line-height:${sp.lh};color:#333}
.exp{margin-bottom:${sp.eg}}.exp-top{display:flex;justify-content:space-between;align-items:baseline}
.exp-job{font-weight:700;font-size:11pt}.exp-date{font-size:8.5pt;color:#666}
.exp-co{font-size:9.5pt;color:${c.primary};font-weight:500;margin-top:2px}.exp-loc{font-size:8.5pt;color:#888}
.bullets{margin-top:5px;padding-left:15px}.bullets li{font-size:9.5pt;line-height:${sp.lh};margin-bottom:2px;color:#333}
.proj-item{margin-bottom:10px}.proj-name{font-weight:600;font-size:10pt}
@media print{@page{margin:5mm;size:A4}.sidebar{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="sidebar">
${opts.includePhoto && p.photoUrl ? `<img src="${esc(p.photoUrl)}" class="s-photo" alt="${esc(p.name)}" />` : ""}
<div class="s-name">${esc(p.name)}</div>${p.title ? `<div class="s-title">${esc(p.title)}</div>` : ""}
<hr class="s-divider">
<div><div class="s-stitle">Contact</div>${[p.email && `✉ ${esc(p.email)}`, p.phone && `📞 ${esc(p.phone)}`, p.location && `📍 ${esc(p.location)}`, p.linkedin && `🔗 ${esc(p.linkedin)}`, p.website && `🌐 ${esc(p.website)}`].filter(Boolean).map(v => `<div class="s-contact">${v}</div>`).join("")}</div>
${skills.length ? `<div><div class="s-stitle">Skills</div>${skills.map(s => `<span class="s-skill">${esc(s)}</span>`).join("")}</div>` : ""}
${edu.length ? `<div><div class="s-stitle">Education</div>${edu.map(e => `<div class="s-edu-item"><div class="s-edu-inst">${esc(e.institution)}</div><div class="s-edu-deg">${esc(e.degree)}${e.field ? ` in ${esc(e.field)}` : ""}</div><div class="s-edu-date">${esc(e.startDate)} – ${esc(e.endDate)}${e.gpa ? ` · GPA: ${esc(e.gpa)}` : ""}</div></div>`).join("")}</div>` : ""}
${certs.length ? `<div><div class="s-stitle">Certifications</div>${certs.map(c2 => `<div class="s-edu-item"><div class="s-edu-inst">${esc(c2.name)}</div><div class="s-edu-deg">${esc(c2.issuer)}${c2.date ? ` · ${esc(c2.date)}` : ""}</div></div>`).join("")}</div>` : ""}
</div>
<div class="main">
${summary ? `<div><div class="mtitle">Summary</div><p class="summary">${esc(summary)}</p></div>` : ""}
${exps.length ? `<div><div class="mtitle">Experience</div>${exps.map((e, i) => { const bs = getBullets(e, i, enh); return `<div class="exp"><div class="exp-top"><span class="exp-job">${esc(e.title)}</span><span class="exp-date">${esc(e.startDate)} – ${e.current ? "Present" : esc(e.endDate)}</span></div><div class="exp-top" style="margin-top:2px"><span class="exp-co">${esc(e.company)}</span>${e.location ? `<span class="exp-loc"> · ${esc(e.location)}</span>` : ""}</div>${bs.length ? `<ul class="bullets">${bs.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}</div>`; }).join("")}</div>` : ""}
${projs.length ? `<div><div class="mtitle">Projects</div>${projs.map(p2 => `<div class="proj-item"><div class="exp-top"><span class="proj-name">${esc(p2.name)}</span>${p2.url ? `<span style="font-size:8pt;color:${c.primary}">${esc(p2.url)}</span>` : ""}</div>${p2.tech ? `<div style="font-size:8pt;color:${c.primary};margin:2px 0">${esc(p2.tech)}</div>` : ""}<p style="font-size:9.5pt;color:#444;line-height:${sp.lh}">${esc(p2.description)}</p></div>`).join("")}</div>` : ""}
</div></body></html>`;
}

function minimalHTML(p: PersonalInfo, exps: Experience[], edu: Education[], skills: string[], certs: Certification[], projs: Project[], opts: ResumeOptions, enh: EnhancedData | null): string {
  const c = COLORS[opts.color] || COLORS.blue;
  const sp = SP[opts.spacing] || SP.normal;
  const summary = enh?.summary || "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.name)} Resume</title><style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:${sp.base};color:#1a1a1a;background:#fff;padding:${sp.mp} ${sp.sp}}
.top{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:14px;border-bottom:3px solid ${c.primary};margin-bottom:${sp.sm}}
.t-name{font-size:${sp.nm};font-weight:700;letter-spacing:-0.5px}
.t-role{font-size:11pt;color:${c.primary};font-weight:400;margin-top:4px}
.t-contact{text-align:right;font-size:8.5pt;color:#666;line-height:1.75}
.stitle{font-size:7.5pt;font-weight:700;text-transform:uppercase;letter-spacing:2.5px;color:${c.primary};margin-bottom:10px;margin-top:${sp.sm}}
.divider{border:none;border-top:1px solid #e5e7eb;margin:${sp.sm} 0}
.summary{font-size:10.5pt;line-height:${sp.lh};color:#444;font-style:italic}
.exp{margin-bottom:${sp.eg}}.exp-header{display:flex;justify-content:space-between;align-items:baseline}
.exp-job{font-weight:600;font-size:11pt}.exp-date{font-size:8.5pt;color:#999}
.exp-co{font-size:10pt;color:${c.primary};margin-top:2px}.exp-loc{font-size:8.5pt;color:#aaa;margin-left:6px}
.bullets{margin-top:6px;padding-left:0;list-style:none}
.bullets li{font-size:9.5pt;line-height:${sp.lh};padding-left:14px;position:relative;margin-bottom:3px;color:#444}
.bullets li::before{content:"—";position:absolute;left:0;color:${c.primary};font-weight:700}
.skills-grid{display:flex;flex-wrap:wrap;gap:6px}
.skill{font-size:9pt;color:#444;border:1px solid #e2e8f0;padding:2px 10px;border-radius:4px;background:#fafafa}
.edu-row{display:flex;justify-content:space-between;align-items:baseline}
.edu-deg{font-weight:600;font-size:10pt}.edu-date{font-size:8.5pt;color:#999}
.edu-inst{font-size:9pt;color:#666;margin-top:2px}.edu-item{margin-bottom:${sp.eg}}
.proj-item{margin-bottom:10px}.proj-name{font-weight:600;font-size:10pt}
@media print{@page{margin:12mm;size:A4}}
</style></head><body>
<div class="top">
<div><div class="t-name">${esc(p.name)}</div>${p.title ? `<div class="t-role">${esc(p.title)}</div>` : ""}</div>
<div class="t-contact">${[p.email, p.phone, p.location, p.linkedin, p.website].filter(Boolean).map(v => `<div>${esc(v!)}</div>`).join("")}</div>
</div>
${summary ? `<div class="stitle">Summary</div><p class="summary">${esc(summary)}</p>` : ""}
${exps.length ? `<hr class="divider"><div class="stitle">Experience</div>${exps.map((e, i) => { const bs = getBullets(e, i, enh); return `<div class="exp"><div class="exp-header"><span class="exp-job">${esc(e.title)}</span><span class="exp-date">${esc(e.startDate)} – ${e.current ? "Present" : esc(e.endDate)}</span></div><div><span class="exp-co">${esc(e.company)}</span>${e.location ? `<span class="exp-loc">${esc(e.location)}</span>` : ""}</div>${bs.length ? `<ul class="bullets">${bs.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}</div>`; }).join("")}` : ""}
${edu.length ? `<hr class="divider"><div class="stitle">Education</div>${edu.map(e => `<div class="edu-item"><div class="edu-row"><span class="edu-deg">${esc(e.degree)}${e.field ? ` in ${esc(e.field)}` : ""}</span><span class="edu-date">${esc(e.startDate)} – ${esc(e.endDate)}</span></div><div class="edu-inst">${esc(e.institution)}${e.gpa ? ` · GPA: ${esc(e.gpa)}` : ""}</div></div>`).join("")}` : ""}
${skills.length ? `<hr class="divider"><div class="stitle">Skills</div><div class="skills-grid">${skills.map(s => `<span class="skill">${esc(s)}</span>`).join("")}</div>` : ""}
${certs.length ? `<hr class="divider"><div class="stitle">Certifications</div>${certs.map(c2 => `<div style="margin-bottom:6px"><div style="font-weight:600;font-size:9.5pt">${esc(c2.name)}</div><div style="font-size:8.5pt;color:#666">${esc(c2.issuer)}${c2.date ? ` · ${esc(c2.date)}` : ""}</div></div>`).join("")}` : ""}
${projs.length ? `<hr class="divider"><div class="stitle">Projects</div>${projs.map(p2 => `<div class="proj-item"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="proj-name">${esc(p2.name)}</span>${p2.url ? `<span style="font-size:8pt;color:#999">${esc(p2.url)}</span>` : ""}</div>${p2.tech ? `<div style="font-size:8pt;color:${c.primary};margin:2px 0">${esc(p2.tech)}</div>` : ""}<p style="font-size:9.5pt;color:#444;line-height:${sp.lh}">${esc(p2.description)}</p></div>`).join("")}` : ""}
</body></html>`;
}

function atsHTML(p: PersonalInfo, exps: Experience[], edu: Education[], skills: string[], certs: Certification[], projs: Project[], opts: ResumeOptions, enh: EnhancedData | null): string {
  const sp = SP[opts.spacing] || SP.normal;
  const summary = enh?.summary || "";
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(p.name)} Resume</title><style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:${sp.base};color:#000;background:#fff;padding:${sp.mp}}
.name{font-size:${sp.nm};font-weight:bold;text-align:center}
.contacts{text-align:center;font-size:9pt;margin-top:4px;color:#333}
.stitle{font-size:9.5pt;font-weight:bold;text-transform:uppercase;border-bottom:1px solid #000;padding-bottom:2px;margin-top:${sp.sm};margin-bottom:6px}
.summary{font-size:10pt;line-height:${sp.lh}}
.exp{margin-bottom:${sp.eg}}.exp-top{display:flex;justify-content:space-between}
.exp-job{font-weight:bold;font-size:10.5pt}.exp-date{font-size:9pt}
.exp-co{font-size:10pt;font-style:italic;margin-top:1px}
.bullets{margin-top:4px;padding-left:20px}.bullets li{line-height:${sp.lh};margin-bottom:2px;font-size:10pt}
.edu-row{display:flex;justify-content:space-between}.edu-item{margin-bottom:8px}
@media print{@page{margin:15mm;size:A4}}
</style></head><body>
<div class="name">${esc(p.name)}</div>
<div class="contacts">${[p.email, p.phone, p.location, p.linkedin, p.website].filter(Boolean).map(v => esc(v!)).join(" | ")}</div>
${p.title ? `<div style="text-align:center;font-size:10pt;margin-top:3px;font-style:italic">${esc(p.title)}</div>` : ""}
${summary ? `<div class="stitle">Professional Summary</div><p class="summary">${esc(summary)}</p>` : ""}
${exps.length ? `<div class="stitle">Work Experience</div>${exps.map((e, i) => { const bs = getBullets(e, i, enh); return `<div class="exp"><div class="exp-top"><span class="exp-job">${esc(e.title)}</span><span class="exp-date">${esc(e.startDate)} – ${e.current ? "Present" : esc(e.endDate)}</span></div><div class="exp-co">${esc(e.company)}${e.location ? `, ${esc(e.location)}` : ""}</div>${bs.length ? `<ul class="bullets">${bs.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}</div>`; }).join("")}` : ""}
${edu.length ? `<div class="stitle">Education</div>${edu.map(e => `<div class="edu-item"><div class="edu-row"><span style="font-weight:bold">${esc(e.degree)}${e.field ? ` in ${esc(e.field)}` : ""}</span><span>${esc(e.startDate)} – ${esc(e.endDate)}</span></div><div style="font-style:italic">${esc(e.institution)}${e.gpa ? ` | GPA: ${esc(e.gpa)}` : ""}</div></div>`).join("")}` : ""}
${skills.length ? `<div class="stitle">Skills</div><p style="font-size:10pt;line-height:${sp.lh}">${skills.map(s => esc(s)).join(" | ")}</p>` : ""}
${certs.length ? `<div class="stitle">Certifications</div>${certs.map(c2 => `<div style="margin-bottom:5px"><strong>${esc(c2.name)}</strong> — ${esc(c2.issuer)}${c2.date ? ` (${esc(c2.date)})` : ""}</div>`).join("")}` : ""}
${projs.length ? `<div class="stitle">Projects</div>${projs.map(p2 => `<div style="margin-bottom:8px"><strong>${esc(p2.name)}</strong>${p2.url ? ` (${esc(p2.url)})` : ""}${p2.tech ? ` | ${esc(p2.tech)}` : ""}<br>${esc(p2.description)}</div>`).join("")}` : ""}
</body></html>`;
}

function generateResumeHTML(p: PersonalInfo, exps: Experience[], edu: Education[], skills: string[], certs: Certification[], projs: Project[], opts: ResumeOptions, enh: EnhancedData | null): string {
  switch (opts.template) {
    case "classic":  return classicHTML(p, exps, edu, skills, certs, projs, opts, enh);
    case "creative": return creativeHTML(p, exps, edu, skills, certs, projs, opts, enh);
    case "minimal":  return minimalHTML(p, exps, edu, skills, certs, projs, opts, enh);
    case "ats":      return atsHTML(p, exps, edu, skills, certs, projs, opts, enh);
    default:         return modernHTML(p, exps, edu, skills, certs, projs, opts, enh);
  }
}

export default function ResumeBuilder() {
  const [personal, setPersonal] = useState<PersonalInfo>({ name: "", email: "", phone: "", location: "", linkedin: "", website: "", title: "", photoUrl: "" });
  const [experiences, setExperiences] = useState<Experience[]>([{ id: uid(), company: "", title: "", startDate: "", endDate: "", current: false, location: "", description: "" }]);
  const [education, setEducation] = useState<Education[]>([{ id: uid(), institution: "", degree: "", field: "", startDate: "", endDate: "", gpa: "" }]);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [options, setOptions] = useState<ResumeOptions>({ template: "modern", color: "blue", descriptionType: "concise", emphasisKeywords: [], includePhoto: false, spacing: "normal" });
  const [keywordInput, setKeywordInput] = useState("");
  const [enhanced, setEnhanced] = useState<EnhancedData | null>(null);
  const [blobUrl, setBlobUrl] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("personal");
  const blobUrlRef = useRef<string>("");

  useEffect(() => {
    return () => { if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current); };
  }, []);

  useEffect(() => {
    if (!hasGenerated) return;
    refreshPreview(enhanced);
  }, [options.template, options.color, options.spacing, options.includePhoto]);

  function refreshPreview(enh: EnhancedData | null) {
    const html = generateResumeHTML(personal, experiences, education, skills, certifications, projects, options, enh);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    blobUrlRef.current = url;
    setBlobUrl(url);
  }

  async function handleGenerate() {
    if (!personal.name.trim()) { toast.error("Please enter your full name"); return; }
    setIsGenerating(true);
    try {
      const res = await fetch(`${API}/api/ai/generate-resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ personalInfo: personal, experiences, education, skills, certifications, projects, options }),
      });
      const data = await res.json() as EnhancedData & { error?: string };
      if (!res.ok) { toast.error(data.error || "Generation failed"); return; }
      setEnhanced(data);
      setHasGenerated(true);
      refreshPreview(data);
      toast.success("Resume generated! Change template or colours to instantly update the preview.");
    } catch {
      toast.error("Failed to generate resume. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  }

  function downloadPDF() {
    const html = generateResumeHTML(personal, experiences, education, skills, certifications, projects, options, enhanced);
    const win = window.open("", "_blank");
    if (!win) { toast.error("Pop-up blocked — please allow pop-ups for this site."); return; }
    win.document.write(html); win.document.close(); win.focus();
    setTimeout(() => win.print(), 400);
  }

  function downloadWord() {
    const html = generateResumeHTML(personal, experiences, education, skills, certifications, projects, options, enhanced);
    const blob = new Blob(["\ufeff", html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${personal.name || "Resume"}.doc`;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  }

  function addSkill(s: string) { const t = s.trim(); if (t && !skills.includes(t)) setSkills(p => [...p, t]); setSkillInput(""); }
  function addKeyword(k: string) { const t = k.trim(); if (t && !options.emphasisKeywords.includes(t)) setOptions(o => ({ ...o, emphasisKeywords: [...o.emphasisKeywords, t] })); setKeywordInput(""); }

  const addExp = () => setExperiences(p => [...p, { id: uid(), company: "", title: "", startDate: "", endDate: "", current: false, location: "", description: "" }]);
  const removeExp = (id: string) => setExperiences(p => p.filter(e => e.id !== id));
  const updateExp = (id: string, f: keyof Experience, v: string | boolean) => setExperiences(p => p.map(e => e.id === id ? { ...e, [f]: v } : e));

  const addEdu = () => setEducation(p => [...p, { id: uid(), institution: "", degree: "", field: "", startDate: "", endDate: "", gpa: "" }]);
  const removeEdu = (id: string) => setEducation(p => p.filter(e => e.id !== id));
  const updateEdu = (id: string, f: keyof Education, v: string) => setEducation(p => p.map(e => e.id === id ? { ...e, [f]: v } : e));

  const addCert = () => setCertifications(p => [...p, { id: uid(), name: "", issuer: "", date: "" }]);
  const removeCert = (id: string) => setCertifications(p => p.filter(c => c.id !== id));
  const updateCert = (id: string, f: keyof Certification, v: string) => setCertifications(p => p.map(c => c.id === id ? { ...c, [f]: v } : c));

  const addProj = () => setProjects(p => [...p, { id: uid(), name: "", description: "", tech: "", url: "" }]);
  const removeProj = (id: string) => setProjects(p => p.filter(pr => pr.id !== id));
  const updateProj = (id: string, f: keyof Project, v: string) => setProjects(p => p.map(pr => pr.id === id ? { ...pr, [f]: v } : pr));

  const SECTIONS = [
    { id: "personal",    label: "Personal Info",              icon: User },
    { id: "experience",  label: "Work Experience",            icon: Briefcase },
    { id: "education",   label: "Education",                  icon: GraduationCap },
    { id: "skills",      label: "Skills",                     icon: Star },
    { id: "extras",      label: "Certifications & Projects",  icon: Award },
    { id: "design",      label: "Design Options",             icon: Palette },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-sm">
          <FileText className="h-5 w-5 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">ResumeBuilderAI</h1>
          <p className="text-sm text-muted-foreground">Fill your details → AI enhances bullet points & writes your summary → choose template, colour & style → download as PDF or Word</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-4 items-start">
        {/* ── Left: Form ── */}
        <div className="space-y-2">
          {SECTIONS.map(sec => (
            <Card key={sec.id} className={`overflow-hidden transition-all ${activeSection === sec.id ? "ring-2 ring-primary/30 shadow-sm" : ""}`}>
              <button className="w-full text-left" onClick={() => setActiveSection(activeSection === sec.id ? "" : sec.id)}>
                <CardHeader className="py-3 px-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <sec.icon className="h-4 w-4 text-primary" />
                      <span className="font-medium text-sm">{sec.label}</span>
                    </div>
                    {activeSection === sec.id ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </div>
                </CardHeader>
              </button>

              {activeSection === sec.id && (
                <CardContent className="pt-0 pb-4 px-4 space-y-3">

                  {/* ── Personal ── */}
                  {sec.id === "personal" && (<>
                    <div className="grid grid-cols-2 gap-2">
                      <div><Label className="text-xs mb-1 block">Full Name *</Label><Input value={personal.name} onChange={e => setPersonal(p => ({ ...p, name: e.target.value }))} placeholder="Jane Smith" /></div>
                      <div><Label className="text-xs mb-1 block">Professional Title</Label><Input value={personal.title} onChange={e => setPersonal(p => ({ ...p, title: e.target.value }))} placeholder="Software Engineer" /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div><Label className="text-xs mb-1 block">Email</Label><Input type="email" value={personal.email} onChange={e => setPersonal(p => ({ ...p, email: e.target.value }))} placeholder="jane@email.com" /></div>
                      <div><Label className="text-xs mb-1 block">Phone</Label><Input value={personal.phone} onChange={e => setPersonal(p => ({ ...p, phone: e.target.value }))} placeholder="+1 (555) 000-0000" /></div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div><Label className="text-xs mb-1 block">Location</Label><Input value={personal.location} onChange={e => setPersonal(p => ({ ...p, location: e.target.value }))} placeholder="New York, NY" /></div>
                      <div><Label className="text-xs mb-1 block">LinkedIn</Label><Input value={personal.linkedin} onChange={e => setPersonal(p => ({ ...p, linkedin: e.target.value }))} placeholder="linkedin.com/in/..." /></div>
                    </div>
                    <div><Label className="text-xs mb-1 block">Website / Portfolio</Label><Input value={personal.website} onChange={e => setPersonal(p => ({ ...p, website: e.target.value }))} placeholder="janedoe.com" /></div>
                  </>)}

                  {/* ── Experience ── */}
                  {sec.id === "experience" && (
                    <div className="space-y-4">
                      {experiences.map((exp, idx) => (
                        <div key={exp.id} className="border rounded-lg p-3 space-y-2 bg-muted/20">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-semibold text-muted-foreground">Position {idx + 1}</span>
                            {experiences.length > 1 && (
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeExp(exp.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div><Label className="text-xs mb-1 block">Job Title *</Label><Input value={exp.title} onChange={e => updateExp(exp.id, "title", e.target.value)} placeholder="Senior Engineer" className="h-8 text-sm" /></div>
                            <div><Label className="text-xs mb-1 block">Company *</Label><Input value={exp.company} onChange={e => updateExp(exp.id, "company", e.target.value)} placeholder="Acme Corp" className="h-8 text-sm" /></div>
                          </div>
                          <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                            <div><Label className="text-xs mb-1 block">Start</Label><Input value={exp.startDate} onChange={e => updateExp(exp.id, "startDate", e.target.value)} placeholder="Jan 2022" className="h-8 text-sm" /></div>
                            <div><Label className="text-xs mb-1 block">End</Label><Input value={exp.endDate} onChange={e => updateExp(exp.id, "endDate", e.target.value)} placeholder="Dec 2024" disabled={exp.current} className="h-8 text-sm" /></div>
                            <div className="flex flex-col items-center gap-1 pb-1"><Label className="text-xs">Now</Label><Switch checked={exp.current} onCheckedChange={v => updateExp(exp.id, "current", v)} /></div>
                          </div>
                          <div><Label className="text-xs mb-1 block">Location</Label><Input value={exp.location} onChange={e => updateExp(exp.id, "location", e.target.value)} placeholder="New York, NY (optional)" className="h-8 text-sm" /></div>
                          <div>
                            <Label className="text-xs mb-1 block">Notes <span className="text-muted-foreground font-normal">(AI will turn these into polished bullet points)</span></Label>
                            <Textarea value={exp.description} onChange={e => updateExp(exp.id, "description", e.target.value)} placeholder="e.g. Led backend migration to microservices, reduced load time by 40%, managed team of 5..." className="text-sm resize-none h-20" />
                          </div>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={addExp}><Plus className="h-3.5 w-3.5" /> Add Position</Button>
                    </div>
                  )}

                  {/* ── Education ── */}
                  {sec.id === "education" && (
                    <div className="space-y-4">
                      {education.map((edu, idx) => (
                        <div key={edu.id} className="border rounded-lg p-3 space-y-2 bg-muted/20">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-semibold text-muted-foreground">Degree {idx + 1}</span>
                            {education.length > 1 && (
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeEdu(edu.id)}>
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            )}
                          </div>
                          <div><Label className="text-xs mb-1 block">Institution *</Label><Input value={edu.institution} onChange={e => updateEdu(edu.id, "institution", e.target.value)} placeholder="MIT" className="h-8 text-sm" /></div>
                          <div className="grid grid-cols-2 gap-2">
                            <div><Label className="text-xs mb-1 block">Degree</Label><Input value={edu.degree} onChange={e => updateEdu(edu.id, "degree", e.target.value)} placeholder="B.S." className="h-8 text-sm" /></div>
                            <div><Label className="text-xs mb-1 block">Field of Study</Label><Input value={edu.field} onChange={e => updateEdu(edu.id, "field", e.target.value)} placeholder="Computer Science" className="h-8 text-sm" /></div>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div><Label className="text-xs mb-1 block">Start</Label><Input value={edu.startDate} onChange={e => updateEdu(edu.id, "startDate", e.target.value)} placeholder="2018" className="h-8 text-sm" /></div>
                            <div><Label className="text-xs mb-1 block">End</Label><Input value={edu.endDate} onChange={e => updateEdu(edu.id, "endDate", e.target.value)} placeholder="2022" className="h-8 text-sm" /></div>
                            <div><Label className="text-xs mb-1 block">GPA</Label><Input value={edu.gpa} onChange={e => updateEdu(edu.id, "gpa", e.target.value)} placeholder="3.9" className="h-8 text-sm" /></div>
                          </div>
                        </div>
                      ))}
                      <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={addEdu}><Plus className="h-3.5 w-3.5" /> Add Degree</Button>
                    </div>
                  )}

                  {/* ── Skills ── */}
                  {sec.id === "skills" && (
                    <div className="space-y-3">
                      <div>
                        <Label className="text-xs mb-1 block">Add a Skill</Label>
                        <div className="flex gap-2">
                          <Input value={skillInput} onChange={e => setSkillInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addSkill(skillInput); } }} placeholder="Type skill + press Enter" className="h-8 text-sm" />
                          <Button size="sm" variant="outline" className="h-8 px-3" onClick={() => addSkill(skillInput)} disabled={!skillInput.trim()}><Plus className="h-3.5 w-3.5" /></Button>
                        </div>
                      </div>
                      {skills.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {skills.map(s => (
                            <Badge key={s} variant="secondary" className="gap-1 text-xs pr-1">
                              {s}
                              <button onClick={() => setSkills(p => p.filter(sk => sk !== s))} className="ml-0.5 opacity-60 hover:opacity-100"><X className="h-2.5 w-2.5" /></button>
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">Add skills like "React", "Python", "Project Management", "SQL", etc.</p>
                      )}
                    </div>
                  )}

                  {/* ── Certs + Projects ── */}
                  {sec.id === "extras" && (
                    <div className="space-y-4">
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <Label className="text-xs font-semibold">Certifications</Label>
                          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={addCert}><Plus className="h-3 w-3" /> Add</Button>
                        </div>
                        {certifications.length === 0 && <p className="text-xs text-muted-foreground">No certifications added yet.</p>}
                        <div className="space-y-3">
                          {certifications.map(cert => (
                            <div key={cert.id} className="border rounded-lg p-3 space-y-2 bg-muted/20">
                              <div className="flex justify-between items-center"><span className="text-xs text-muted-foreground">Certification</span><Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeCert(cert.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button></div>
                              <Input value={cert.name} onChange={e => updateCert(cert.id, "name", e.target.value)} placeholder="AWS Solutions Architect" className="h-8 text-sm" />
                              <div className="grid grid-cols-2 gap-2">
                                <Input value={cert.issuer} onChange={e => updateCert(cert.id, "issuer", e.target.value)} placeholder="Amazon Web Services" className="h-8 text-sm" />
                                <Input value={cert.date} onChange={e => updateCert(cert.id, "date", e.target.value)} placeholder="2024" className="h-8 text-sm" />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <Separator />

                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <Label className="text-xs font-semibold">Projects</Label>
                          <Button variant="outline" size="sm" className="h-7 text-xs gap-1" onClick={addProj}><Plus className="h-3 w-3" /> Add</Button>
                        </div>
                        {projects.length === 0 && <p className="text-xs text-muted-foreground">Add notable projects, open source work, or side projects.</p>}
                        <div className="space-y-3">
                          {projects.map(proj => (
                            <div key={proj.id} className="border rounded-lg p-3 space-y-2 bg-muted/20">
                              <div className="flex justify-between items-center"><span className="text-xs text-muted-foreground">Project</span><Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeProj(proj.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button></div>
                              <div className="grid grid-cols-2 gap-2">
                                <Input value={proj.name} onChange={e => updateProj(proj.id, "name", e.target.value)} placeholder="Project Name" className="h-8 text-sm" />
                                <Input value={proj.url} onChange={e => updateProj(proj.id, "url", e.target.value)} placeholder="github.com/..." className="h-8 text-sm" />
                              </div>
                              <Input value={proj.tech} onChange={e => updateProj(proj.id, "tech", e.target.value)} placeholder="Tech stack: React, Node.js, PostgreSQL" className="h-8 text-sm" />
                              <Textarea value={proj.description} onChange={e => updateProj(proj.id, "description", e.target.value)} placeholder="Brief description of the project and your contribution" className="text-sm resize-none h-16" />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ── Design Options ── */}
                  {sec.id === "design" && (
                    <div className="space-y-4">
                      {/* Template */}
                      <div>
                        <Label className="text-xs font-semibold mb-2 block">Template</Label>
                        <div className="space-y-1.5">
                          {TEMPLATES.map(t => (
                            <button key={t.id} onClick={() => setOptions(o => ({ ...o, template: t.id as ResumeOptions["template"] }))}
                              className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors ${options.template === t.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                              <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${options.template === t.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{t.label[0]}</div>
                              <div className="flex-1"><div className={`text-xs font-semibold ${options.template === t.id ? "text-primary" : ""}`}>{t.label}</div><div className="text-[10px] text-muted-foreground">{t.desc}</div></div>
                              {options.template === t.id && <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Color */}
                      <div>
                        <Label className="text-xs font-semibold mb-2 block">Colour Scheme</Label>
                        <div className="grid grid-cols-4 gap-1.5">
                          {Object.entries(COLORS).map(([key, col]) => (
                            <button key={key} onClick={() => setOptions(o => ({ ...o, color: key }))}
                              className={`flex flex-col items-center gap-1 p-2 rounded-lg border transition-all ${options.color === key ? "border-primary ring-2 ring-primary/30 bg-primary/5" : "border-border hover:bg-muted"}`}>
                              <div className="w-7 h-7 rounded-full shadow-sm" style={{ background: col.primary }} />
                              <span className="text-[9px] text-center leading-tight text-muted-foreground">{col.name.split(" ")[0]}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Description style */}
                      <div>
                        <Label className="text-xs font-semibold mb-2 block">AI Description Style</Label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: "concise",     label: "Concise",     sub: "2–3 bullets" },
                            { id: "detailed",    label: "Detailed",    sub: "4–5 bullets" },
                            { id: "achievement", label: "Achievement", sub: "Metrics-first" },
                          ].map(d => (
                            <button key={d.id} onClick={() => setOptions(o => ({ ...o, descriptionType: d.id as ResumeOptions["descriptionType"] }))}
                              className={`p-2 rounded-lg border text-center transition-colors ${options.descriptionType === d.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                              <div className={`text-xs font-semibold ${options.descriptionType === d.id ? "text-primary" : ""}`}>{d.label}</div>
                              <div className="text-[9px] text-muted-foreground">{d.sub}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Spacing */}
                      <div>
                        <Label className="text-xs font-semibold mb-2 block">Spacing & Density</Label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(["compact", "normal", "spacious"] as const).map(s => (
                            <button key={s} onClick={() => setOptions(o => ({ ...o, spacing: s }))}
                              className={`p-2 rounded-lg border text-center transition-colors ${options.spacing === s ? "border-primary bg-primary/5" : "border-border hover:bg-muted"}`}>
                              <div className={`text-xs font-semibold capitalize ${options.spacing === s ? "text-primary" : ""}`}>{s}</div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Emphasis keywords */}
                      <div>
                        <Label className="text-xs font-semibold mb-1 block">Emphasis Keywords</Label>
                        <p className="text-[10px] text-muted-foreground mb-2">AI will weave these naturally into your resume content</p>
                        <div className="flex gap-2 mb-2">
                          <Input value={keywordInput} onChange={e => setKeywordInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addKeyword(keywordInput); } }} placeholder="e.g. leadership, AWS, agile" className="h-8 text-sm" />
                          <Button size="sm" variant="outline" className="h-8 px-3" onClick={() => addKeyword(keywordInput)} disabled={!keywordInput.trim()}><Plus className="h-3.5 w-3.5" /></Button>
                        </div>
                        {options.emphasisKeywords.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {options.emphasisKeywords.map(k => (
                              <Badge key={k} variant="outline" className="gap-1 text-xs border-primary/40 text-primary pr-1">
                                {k}
                                <button onClick={() => setOptions(o => ({ ...o, emphasisKeywords: o.emphasisKeywords.filter(kw => kw !== k) }))} className="ml-0.5 opacity-60 hover:opacity-100"><X className="h-2.5 w-2.5" /></button>
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Photo */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <Label className="text-xs font-semibold">Include Photo</Label>
                            <p className="text-[10px] text-muted-foreground">Modern & Creative templates</p>
                          </div>
                          <Switch checked={options.includePhoto} onCheckedChange={v => setOptions(o => ({ ...o, includePhoto: v }))} />
                        </div>
                        {options.includePhoto && (
                          <Input value={personal.photoUrl} onChange={e => setPersonal(p => ({ ...p, photoUrl: e.target.value }))} placeholder="Paste your photo URL (https://...)" className="h-8 text-sm" />
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          ))}

          <Button className="w-full gap-2 h-11 text-base font-semibold" onClick={handleGenerate} disabled={isGenerating || !personal.name.trim()}>
            <Sparkles className="h-4 w-4" />
            {isGenerating ? "Generating…" : hasGenerated ? "Regenerate Resume" : "Generate Resume with AI"}
          </Button>

          {isGenerating && (
            <Card className="border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20">
              <CardContent className="py-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mx-auto">
                  <Sparkles className="h-6 w-6 text-blue-600 animate-pulse" />
                </div>
                <div>
                  <p className="font-semibold text-sm">AI is crafting your resume…</p>
                  <p className="text-xs text-muted-foreground mt-1">Writing professional summary · Enhancing job descriptions · Optimising bullet points</p>
                </div>
                <div className="flex justify-center gap-1.5 flex-wrap">
                  {["Writing summary", "Enhancing bullets", "Adding action verbs", "Weaving in keywords"].map((s, i) => (
                    <span key={i} className="text-[10px] bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">{s}</span>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* ── Right: Preview ── */}
        <div className="space-y-3 sticky top-4">
          {hasGenerated ? (<>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-primary" />
                <span className="font-semibold text-sm">Preview</span>
                <Badge variant="outline" className="text-[10px]">{TEMPLATES.find(t => t.id === options.template)?.label} · {COLORS[options.color]?.name}</Badge>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={downloadWord} className="gap-1.5 text-xs h-8"><Download className="h-3.5 w-3.5" /> Word</Button>
                <Button size="sm" onClick={downloadPDF} className="gap-1.5 text-xs h-8"><Download className="h-3.5 w-3.5" /> PDF</Button>
              </div>
            </div>
            <div className="border rounded-xl overflow-hidden shadow bg-white">
              <iframe src={blobUrl} className="w-full" style={{ height: "860px", border: "none" }} title="Resume Preview" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" className="gap-2" onClick={downloadWord}><Download className="h-4 w-4" /> Download Word</Button>
              <Button className="gap-2" onClick={downloadPDF}><Download className="h-4 w-4" /> Download PDF</Button>
            </div>
            <p className="text-xs text-center text-muted-foreground">Tip: Change template, colour, or spacing above — the preview updates instantly without re-running AI.</p>
          </>) : (
            <Card className="border-dashed min-h-[500px] flex items-center justify-center">
              <CardContent className="text-center py-16 space-y-3">
                <FileText className="h-14 w-14 mx-auto text-muted-foreground/25" />
                <div>
                  <p className="font-semibold text-muted-foreground">Your resume preview will appear here</p>
                  <p className="text-sm text-muted-foreground mt-2 max-w-sm mx-auto">Fill in your details on the left, then click <strong>Generate Resume with AI</strong> to see a live preview across 5 professional templates.</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
