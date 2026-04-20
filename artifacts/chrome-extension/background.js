const TOKEN_KEY = "jobstuffs_token";

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ autofillOn: true, fillCount: 0 });
});

// Relay API calls from content scripts (they can't always do cross-origin fetch)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "API_FETCH") {
    handleApiFetch(message).then(sendResponse).catch(err => sendResponse({ error: err.message }));
    return true; // keep channel open for async
  }
});

async function handleApiFetch({ url, method = "GET", body, token }) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const options = { method, headers };
  if (body) options.body = JSON.stringify(body);

  try {
    const res = await fetch(url, options);
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}
