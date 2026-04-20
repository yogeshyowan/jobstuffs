// ============================================================
// JobstuffsAI AutoApply — Content Script
// Detects job application forms, auto-fills all fields,
// saves company Q&A, generates tailored cover letters.
// ============================================================

const STORAGE_KEY = "jobstuffs_token";
const API_BASE_KEY = "jobstuffs_api_base";
let API_BASE = "https://jobstuffs.site";
let AUTH_TOKEN = null;
let AUTOFILL_ENABLED = true;
let PROFILE = null;
let QA_BANK = [];
let floatingBtn = null;
let fillInProgress = false;

// ─── Field classification patterns ──────────────────────────
const FIELD_MAP = {
  firstName:        [/first\s*name/i, /fname/i, /given\s*name/i, /forename/i],
  lastName:         [/last\s*name/i, /lname/i, /family\s*name/i, /surname/i],
  fullName:         [/^name$/i, /full\s*name/i, /your\s*name/i, /applicant\s*name/i],
  email:            [/e\s*mail/i, /email\s*address/i],
  phone:            [/phone/i, /mobile/i, /cell/i, /telephone/i, /contact\s*(number|#)/i],
  addressLine1:     [/^address$/i, /address\s*line\s*1/i, /street\s*address/i],
  city:             [/^city$/i, /town/i],
  state:            [/^state$/i, /province/i, /region/i],
  zipCode:          [/zip/i, /postal\s*code/i, /postcode/i],
  country:          [/^country$/i, /nation/i],
  linkedin:         [/linkedin/i],
  github:           [/github/i, /gitlab/i],
  portfolio:        [/portfolio/i, /personal\s*site/i, /website\s*url/i, /^website$/i],
  currentTitle:     [/current\s*(job\s*)?title/i, /job\s*title/i, /position\s*title/i],
  currentCompany:   [/current\s*(employer|company)/i, /employer\s*name/i],
  yearsExperience:  [/years\s*of\s*exp/i, /how\s*many\s*years/i, /experience\s*\(years\)/i],
  desiredSalary:    [/desired\s*salary/i, /expected\s*salary/i, /salary\s*expect/i, /compensation/i],
  noticePeriod:     [/notice\s*period/i, /when\s*can\s*you\s*start/i, /available\s*(to\s*start)?/i, /start\s*date/i],
  workAuthorization:[/work\s*authori/i, /authorized\s*to\s*work/i, /eligible\s*to\s*work/i, /visa\s*(status|type)/i, /employment\s*eligib/i],
  requireSponsorship:[/sponsor/i, /visa\s*sponsor/i, /require.*sponsor/i, /need.*sponsor/i],
  coverLetter:      [/cover\s*letter/i, /letter\s*of\s*interest/i, /motivation\s*letter/i, /why\s*(do\s*you\s*want|are\s*you\s*interest)/i, /tell\s*us\s*about\s*yourself/i, /additional\s*information/i],
  resume:           [/^resume$/i, /cv$/i, /upload\s*resume/i, /attach\s*resume/i],
};

const YES_NO_FIELDS = new Set(["requireSponsorship", "willingToRelocate"]);

// ─── Init ─────────────────────────────────────────────────
async function init() {
  const stored = await chromeGet([STORAGE_KEY, "autofillOn", API_BASE_KEY]);
  AUTH_TOKEN = stored[STORAGE_KEY] || null;
  AUTOFILL_ENABLED = stored.autofillOn !== false;
  if (stored[API_BASE_KEY]) API_BASE = stored[API_BASE_KEY];

  if (!AUTH_TOKEN || !AUTOFILL_ENABLED) return;

  await loadProfileAndQA();
  detectAndInject();
}

async function loadProfileAndQA() {
  try {
    [PROFILE, QA_BANK] = await Promise.all([
      apiGet("/api/autofill/profile"),
      apiGet("/api/autofill/questions"),
    ]);
  } catch (e) {
    console.warn("[JobstuffsAI] Could not load profile:", e.message);
  }
}

// ─── Message listener (from popup) ────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "TOGGLE_AUTOFILL") {
    AUTOFILL_ENABLED = msg.enabled;
    if (AUTOFILL_ENABLED) { loadProfileAndQA().then(detectAndInject); }
    else if (floatingBtn) { floatingBtn.remove(); floatingBtn = null; }
  }
  if (msg.type === "FILL_NOW") {
    AUTH_TOKEN = msg.token || AUTH_TOKEN;
    API_BASE = msg.apiBase || API_BASE;
    loadProfileAndQA().then(() => {
      fillAllFields().then(result => sendResponse(result));
    });
    return true; // async
  }
});

// ─── Inject floating button ────────────────────────────────
function detectAndInject() {
  if (!AUTH_TOKEN) return;
  const hasForms = !!document.querySelector("form, [data-testid='jobs-apply']");
  if (!hasForms) {
    // observe DOM for late-loading forms (LinkedIn Easy Apply etc.)
    const obs = new MutationObserver(() => {
      if (document.querySelector("form, [data-testid='jobs-apply'], .jobs-apply-button")) {
        obs.disconnect();
        injectFloatingButton();
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    return;
  }
  injectFloatingButton();
}

function injectFloatingButton() {
  if (floatingBtn) return;
  floatingBtn = document.createElement("div");
  floatingBtn.id = "jsa-float-btn";
  floatingBtn.innerHTML = `
    <svg width="18" height="18" viewBox="0 0 48 48" fill="none"><rect width="48" height="48" rx="10" fill="white" fill-opacity="0.2"/><path d="M16 24l8 8 12-16" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span>AutoFill</span>
  `;
  floatingBtn.style.cssText = `
    position: fixed; bottom: 24px; right: 24px; z-index: 2147483647;
    display: flex; align-items: center; gap: 8px;
    background: #2563eb; color: white; border: none;
    border-radius: 28px; padding: 10px 18px;
    font-family: -apple-system, sans-serif; font-size: 14px; font-weight: 600;
    cursor: pointer; box-shadow: 0 4px 20px rgba(37,99,235,0.4);
    transition: transform 0.15s, box-shadow 0.15s;
  `;
  floatingBtn.onmouseenter = () => {
    floatingBtn.style.transform = "scale(1.05)";
    floatingBtn.style.boxShadow = "0 6px 24px rgba(37,99,235,0.55)";
  };
  floatingBtn.onmouseleave = () => {
    floatingBtn.style.transform = "scale(1)";
    floatingBtn.style.boxShadow = "0 4px 20px rgba(37,99,235,0.4)";
  };
  floatingBtn.onclick = async () => {
    if (fillInProgress) return;
    fillInProgress = true;
    floatingBtn.innerHTML = `<span>⏳ Filling…</span>`;
    const result = await fillAllFields();
    floatingBtn.innerHTML = result.success
      ? `<span>✓ ${result.fieldsFilled} fields filled</span>`
      : `<span>⚠ No fillable fields</span>`;
    setTimeout(() => {
      if (floatingBtn) floatingBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 48 48" fill="none"><path d="M16 24l8 8 12-16" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>AutoFill</span>`;
    }, 3000);
    fillInProgress = false;
  };
  document.body.appendChild(floatingBtn);
}

// ─── Main fill logic ───────────────────────────────────────
async function fillAllFields() {
  if (!PROFILE) await loadProfileAndQA();
  if (!PROFILE) return { success: false, fieldsFilled: 0 };

  const allInputs = collectFormInputs();
  let filled = 0;
  const newQuestions = [];

  for (const el of allInputs) {
    const fieldType = classifyField(el);
    if (fieldType && fieldType !== "unknown") {
      const value = getProfileValue(fieldType);
      if (value !== null && value !== undefined && value !== "") {
        await fillElement(el, value, fieldType);
        filled++;
        continue;
      }
    }

    // Check if it's a question we've seen before
    const label = getFieldLabel(el);
    if (label && label.length > 5) {
      const qa = findQA(label);
      if (qa) {
        await fillElement(el, qa.answer, "custom");
        filled++;
        // increment usage
        apiPost("/api/autofill/questions/use", { id: qa.id }).catch(() => {});
      } else if (isQuestionField(el)) {
        // Unknown question — queue for AI answer
        newQuestions.push({ el, question: label });
      }
    }
  }

  // Generate AI answers for unknown questions
  if (newQuestions.length > 0 && PROFILE) {
    await answerNewQuestions(newQuestions);
    filled += newQuestions.length;
  }

  // Generate cover letter for textarea fields labeled cover letter
  const coverLetterFields = allInputs.filter(el => classifyField(el) === "coverLetter" || isLikelyCoverLetterField(el));
  if (coverLetterFields.length > 0) {
    const jobTitle = detectJobTitle();
    const company = detectCompany();
    try {
      const cl = await apiPost("/api/autofill/cover-letter", {
        jobTitle, company,
        resumeText: PROFILE.resume?.summary + "\n" + PROFILE.resume?.experience,
        name: PROFILE.resume?.fullName || PROFILE.user?.name,
      });
      for (const el of coverLetterFields) {
        await fillElement(el, cl.coverLetter, "coverLetter");
      }
    } catch {}
  }

  return { success: filled > 0, fieldsFilled: filled };
}

// ─── Collect all form inputs ───────────────────────────────
function collectFormInputs() {
  const selectors = [
    'input[type="text"]',
    'input[type="email"]',
    'input[type="tel"]',
    'input[type="url"]',
    'input[type="number"]',
    'input:not([type])',
    'textarea',
    'select',
  ];
  const els = Array.from(document.querySelectorAll(selectors.join(",")));
  // Filter: visible, not disabled, not already filled
  return els.filter(el => {
    if (el.disabled || el.readOnly) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    return true;
  });
}

// ─── Field classification ──────────────────────────────────
function classifyField(el) {
  const name = (el.name || "").toLowerCase();
  const id = (el.id || "").toLowerCase();
  const placeholder = (el.placeholder || "").toLowerCase();
  const label = getFieldLabel(el).toLowerCase();
  const ariaLabel = (el.getAttribute("aria-label") || "").toLowerCase();
  const combined = [name, id, placeholder, label, ariaLabel].join(" ");

  for (const [fieldType, patterns] of Object.entries(FIELD_MAP)) {
    for (const pattern of patterns) {
      if (pattern.test(combined)) return fieldType;
    }
  }
  return "unknown";
}

function getFieldLabel(el) {
  // Method 1: explicit label
  if (el.id) {
    const lbl = document.querySelector(`label[for="${el.id}"]`);
    if (lbl) return lbl.innerText.trim();
  }
  // Method 2: aria-label
  if (el.getAttribute("aria-label")) return el.getAttribute("aria-label").trim();
  // Method 3: aria-labelledby
  const lblId = el.getAttribute("aria-labelledby");
  if (lblId) {
    const lblEl = document.getElementById(lblId);
    if (lblEl) return lblEl.innerText.trim();
  }
  // Method 4: wrapping label
  const wrap = el.closest("label");
  if (wrap) return wrap.innerText.replace(el.value || "", "").trim();
  // Method 5: closest preceding text node / sibling
  const parent = el.parentElement;
  if (parent) {
    const prev = parent.querySelector("label, .label, [class*='label'], legend");
    if (prev) return prev.innerText.trim();
    // Check preceding p/div/span with text
    const siblings = Array.from(parent.children);
    const idx = siblings.indexOf(el);
    for (let i = idx - 1; i >= 0; i--) {
      const txt = siblings[i].innerText?.trim();
      if (txt && txt.length > 2 && txt.length < 200) return txt;
    }
  }
  return el.placeholder || el.name || el.id || "";
}

// ─── Get value from profile ────────────────────────────────
function getProfileValue(fieldType) {
  if (!PROFILE) return null;
  const p = PROFILE.autofillProfile || {};
  const r = PROFILE.resume || {};
  const u = PROFILE.user || {};

  const map = {
    firstName:         (r.fullName || u.name || "").split(" ")[0],
    lastName:          (r.fullName || u.name || "").split(" ").slice(1).join(" "),
    fullName:          r.fullName || u.name,
    email:             r.email || u.email,
    phone:             r.phone || p.phone,
    addressLine1:      p.address,
    city:              p.city,
    state:             p.state,
    zipCode:           p.zipCode,
    country:           p.country || "United States",
    linkedin:          p.linkedinUrl,
    github:            p.githubUrl,
    portfolio:         p.portfolioUrl,
    currentTitle:      p.currentTitle,
    currentCompany:    p.currentCompany,
    yearsExperience:   p.yearsExperience,
    desiredSalary:     p.desiredSalary,
    noticePeriod:      p.noticePeriod || "2 weeks",
    workAuthorization: p.workAuthorization || "US Citizen / Permanent Resident",
    requireSponsorship:p.requireSponsorship ? "Yes" : "No",
    willingToRelocate: p.willingToRelocate ? "Yes" : "No",
  };
  return map[fieldType] || null;
}

// ─── Fill a single element ─────────────────────────────────
async function fillElement(el, value, fieldType) {
  const tag = el.tagName.toLowerCase();
  const type = (el.type || "").toLowerCase();

  if (tag === "select") {
    await fillSelect(el, value);
  } else if (type === "radio") {
    fillRadio(el, value);
  } else if (type === "checkbox") {
    fillCheckbox(el, value);
  } else {
    // text / textarea
    el.focus();
    el.value = value;
    // React-compatible event dispatching
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));

    // Try native input setter for React controlled inputs
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      tag === "textarea" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      "value"
    )?.set;
    if (nativeInputValueSetter) {
      nativeInputValueSetter.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  await sleep(80);
}

async function fillSelect(el, value) {
  const lowerVal = value.toLowerCase();
  let matched = false;
  for (const opt of el.options) {
    if (opt.value.toLowerCase().includes(lowerVal) ||
        opt.text.toLowerCase().includes(lowerVal)) {
      el.value = opt.value;
      matched = true;
      break;
    }
  }
  if (!matched) {
    // Try yes/no booleans
    const isYes = lowerVal === "yes" || lowerVal === "true";
    for (const opt of el.options) {
      if (isYes && /yes|true|1/i.test(opt.text)) { el.value = opt.value; break; }
      if (!isYes && /no|false|0/i.test(opt.text)) { el.value = opt.value; break; }
    }
  }
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

function fillRadio(el, value) {
  const lowerVal = value.toLowerCase();
  // Find sibling radios with same name
  const radios = document.querySelectorAll(`input[type="radio"][name="${el.name}"]`);
  for (const r of radios) {
    const lbl = getFieldLabel(r).toLowerCase();
    if (lbl.includes(lowerVal) || r.value.toLowerCase().includes(lowerVal)) {
      r.checked = true;
      r.dispatchEvent(new Event("change", { bubbles: true }));
      break;
    }
  }
}

function fillCheckbox(el, value) {
  const shouldCheck = /yes|true|1/i.test(value);
  el.checked = shouldCheck;
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

// ─── Q&A bank ─────────────────────────────────────────────
function findQA(question) {
  const lowerQ = question.toLowerCase().replace(/\s+/g, " ").trim();
  return QA_BANK.find(qa => {
    const lowerStored = qa.question.toLowerCase().replace(/\s+/g, " ").trim();
    // exact or 80% similarity
    if (lowerStored === lowerQ) return true;
    const common = longestCommonSubstring(lowerStored, lowerQ);
    return common / Math.max(lowerStored.length, lowerQ.length) > 0.8;
  }) || null;
}

function isQuestionField(el) {
  const label = getFieldLabel(el);
  return label.length > 10 && label.includes("?") ||
    label.toLowerCase().includes("why") ||
    label.toLowerCase().includes("how") ||
    label.toLowerCase().includes("describe") ||
    label.toLowerCase().includes("tell us") ||
    label.toLowerCase().includes("explain") ||
    (el.tagName === "TEXTAREA" && label.length > 5);
}

function isLikelyCoverLetterField(el) {
  if (el.tagName !== "TEXTAREA") return false;
  const rows = parseInt(el.getAttribute("rows") || "0");
  return rows > 5 || el.getBoundingClientRect().height > 150;
}

async function answerNewQuestions(questions) {
  const company = detectCompany();
  const jobTitle = detectJobTitle();

  for (const { el, question } of questions) {
    try {
      const res = await apiPost("/api/autofill/generate-answer", {
        question,
        company,
        jobTitle,
        resumeText: PROFILE?.resume?.summary + "\n" + (PROFILE?.resume?.experience || ""),
        profile: PROFILE?.autofillProfile,
      });
      if (res.answer) {
        await fillElement(el, res.answer, "custom");
        // Save to Q&A bank
        const saved = await apiPost("/api/autofill/questions", { question, answer: res.answer, company });
        if (saved?.id) QA_BANK.push(saved);
      }
    } catch (e) {
      console.warn("[JobstuffsAI] Could not answer:", question, e.message);
    }
  }
}

// ─── Page context detection ────────────────────────────────
function detectJobTitle() {
  const selectors = [
    "h1", ".job-title", ".posting-headline h2", ".jobs-unified-top-card__job-title",
    "[data-testid='job-title']", ".jobsearch-JobInfoHeader-title",
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el && el.innerText.trim()) return el.innerText.trim().split("\n")[0];
  }
  return document.title.split("|")[0].trim() || "Software Engineer";
}

function detectCompany() {
  const selectors = [
    ".jobs-unified-top-card__company-name", ".company-name",
    "[data-testid='employer-name']", ".jobsearch-CompanyInfoContainer",
    ".posting-categories .sort-by-time", "h2.company",
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el && el.innerText.trim()) return el.innerText.trim().split("\n")[0];
  }
  return window.location.hostname.replace("www.", "").split(".")[0];
}

// ─── API helpers ───────────────────────────────────────────
async function apiGet(path) {
  const res = await chrome.runtime.sendMessage({
    type: "API_FETCH",
    url: API_BASE + path,
    method: "GET",
    token: AUTH_TOKEN,
  });
  if (!res.ok) throw new Error(res.error || `HTTP ${res.status}`);
  return res.data;
}

async function apiPost(path, body) {
  const res = await chrome.runtime.sendMessage({
    type: "API_FETCH",
    url: API_BASE + path,
    method: "POST",
    body,
    token: AUTH_TOKEN,
  });
  if (!res.ok) throw new Error(res.error || `HTTP ${res.status}`);
  return res.data;
}

function chromeGet(keys) {
  return new Promise(resolve => chrome.storage.local.get(keys, resolve));
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function longestCommonSubstring(a, b) {
  let max = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      let len = 0;
      while (i + len < a.length && j + len < b.length && a[i + len] === b[j + len]) len++;
      if (len > max) max = len;
    }
  }
  return max;
}

// ─── LinkedIn Easy Apply specific ─────────────────────────
function patchLinkedIn() {
  if (!window.location.href.includes("linkedin.com")) return;
  // Observe for "Easy Apply" modal opening
  const obs = new MutationObserver(() => {
    const modal = document.querySelector(".jobs-easy-apply-content");
    if (modal && !modal.dataset.jsaPatched) {
      modal.dataset.jsaPatched = "1";
      injectFloatingButton();
    }
  });
  obs.observe(document.body, { childList: true, subtree: true });
}

// ─── Boot ─────────────────────────────────────────────────
init().then(patchLinkedIn);
