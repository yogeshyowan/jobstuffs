const API_BASE = "https://jobstuffs.site";
const TOKEN_KEY = "jobstuffs_token";

let currentUser = null;
let autofillEnabled = true;

// DOM refs
const viewLogin = document.getElementById("view-login");
const viewMain = document.getElementById("view-main");
const statusDot = document.getElementById("status-dot");
const loginError = document.getElementById("login-error");
const pageStatus = document.getElementById("page-status");
const btnFillNow = document.getElementById("btn-fill-now");
const toggleAutofill = document.getElementById("toggle-autofill");

async function getToken() {
  const res = await chrome.storage.local.get(TOKEN_KEY);
  return res[TOKEN_KEY] || null;
}

async function setToken(token) {
  await chrome.storage.local.set({ [TOKEN_KEY]: token });
}

async function clearToken() {
  await chrome.storage.local.remove(TOKEN_KEY);
}

async function apiFetch(path, options = {}) {
  const token = await getToken();
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function loadStats() {
  try {
    const [questions, applications] = await Promise.all([
      apiFetch("/api/autofill/questions"),
      apiFetch("/api/applications?limit=1000").catch(() => ({ applications: [] })),
    ]);
    document.getElementById("stat-qa").textContent = (questions || []).length;
    document.getElementById("stat-applied").textContent = (applications.applications || applications || []).length;
  } catch {
    // non-critical
  }

  const { fillCount } = await chrome.storage.local.get("fillCount");
  document.getElementById("stat-filled").textContent = fillCount || 0;
}

async function checkCurrentPage() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) return;

    const url = tab.url || "";
    const isJobPage =
      url.includes("linkedin.com/jobs") ||
      url.includes("greenhouse.io") ||
      url.includes("lever.co") ||
      url.includes("workday.com") ||
      url.includes("myworkdayjobs.com") ||
      url.includes("indeed.com") ||
      url.includes("smartrecruiters.com") ||
      url.includes("bamboohr.com") ||
      url.includes("jobvite.com") ||
      url.includes("recruitee.com") ||
      url.includes("/apply") ||
      url.includes("/careers") ||
      url.includes("/jobs/");

    if (isJobPage) {
      pageStatus.className = "page-status supported";
      pageStatus.textContent = "✓ Job application page detected";
      btnFillNow.disabled = false;
    } else {
      pageStatus.className = "page-status unsupported";
      pageStatus.textContent = "Not a job application page";
      btnFillNow.disabled = true;
    }
  } catch {
    pageStatus.textContent = "Could not check current page";
  }
}

async function showMain(user) {
  currentUser = user;
  viewLogin.classList.add("hidden");
  viewMain.classList.remove("hidden");
  statusDot.className = "status-dot connected";
  document.getElementById("user-name").textContent = user.name;
  document.getElementById("user-email").textContent = user.email;
  document.getElementById("user-avatar").textContent = user.name?.[0]?.toUpperCase() || "U";
  await Promise.all([loadStats(), checkCurrentPage()]);
}

async function showLogin() {
  viewLogin.classList.remove("hidden");
  viewMain.classList.add("hidden");
  statusDot.className = "status-dot disconnected";
}

async function init() {
  const token = await getToken();
  if (token) {
    try {
      const me = await apiFetch("/api/auth/me");
      await showMain(me);
    } catch {
      await clearToken();
      showLogin();
    }
  } else {
    showLogin();
  }

  const { autofillOn } = await chrome.storage.local.get("autofillOn");
  toggleAutofill.checked = autofillOn !== false;
}

// Login
document.getElementById("btn-login").addEventListener("click", async () => {
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  loginError.textContent = "";
  if (!email || !password) { loginError.textContent = "Please enter email and password."; return; }

  const btn = document.getElementById("btn-login");
  btn.textContent = "Signing in…"; btn.disabled = true;
  try {
    const data = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    }).then(r => r.json());

    if (data.token) {
      await setToken(data.token);
      await showMain(data.user);
    } else {
      loginError.textContent = data.error || "Invalid credentials";
    }
  } catch (e) {
    loginError.textContent = "Could not connect to JobstuffsAI";
  }
  btn.textContent = "Sign In"; btn.disabled = false;
});

// Logout
document.getElementById("btn-logout").addEventListener("click", async () => {
  await clearToken();
  showLogin();
});

// Toggle autofill
toggleAutofill.addEventListener("change", async () => {
  await chrome.storage.local.set({ autofillOn: toggleAutofill.checked });
  chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    if (tab) chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_AUTOFILL", enabled: toggleAutofill.checked });
  });
});

// Fill Now button
btnFillNow.addEventListener("click", async () => {
  pageStatus.className = "page-status filling";
  pageStatus.textContent = "⏳ Filling form…";
  btnFillNow.disabled = true;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const token = await getToken();
  chrome.tabs.sendMessage(tab.id, { type: "FILL_NOW", token, apiBase: API_BASE }, (response) => {
    if (chrome.runtime.lastError) {
      pageStatus.className = "page-status unsupported";
      pageStatus.textContent = "Could not inject on this page — try refreshing.";
    } else if (response && response.success) {
      pageStatus.className = "page-status supported";
      pageStatus.textContent = `✓ Filled ${response.fieldsFilled} fields`;
      // increment fill count
      chrome.storage.local.get("fillCount", ({ fillCount }) => {
        chrome.storage.local.set({ fillCount: (fillCount || 0) + 1 });
        document.getElementById("stat-filled").textContent = (fillCount || 0) + 1;
      });
    } else {
      pageStatus.className = "page-status unsupported";
      pageStatus.textContent = "No fillable fields found on this page.";
    }
    btnFillNow.disabled = false;
  });
});

init();
