let idleLimitMs = 30 * 60 * 1000;
const KEEP_ALIVE_INTERVAL_MS = 60 * 1000;

let lastActivityAt = Date.now();
let lastKeepAliveAt = Date.now();
let lastPointerMoveAt = 0;

function recordActivity(event) {
  if (event.type === "mousemove") {
    const now = Date.now();
    if (now - lastPointerMoveAt < 10000) return;
    lastPointerMoveAt = now;
  }
  lastActivityAt = Date.now();
}

["pointerdown", "keydown", "touchstart", "scroll", "mousemove"].forEach((eventName) => {
  window.addEventListener(eventName, recordActivity, { passive: true });
});

const browserFetch = window.fetch.bind(window);
window.fetch = async (...arguments_) => {
  const response = await browserFetch(...arguments_);
  if (response.status === 401) {
    window.location.replace("/login?expired=1");
  }
  return response;
};

browserFetch("/auth/session")
  .then((response) => (response.ok ? response.json() : null))
  .then((session) => {
    if (session?.idleTimeoutMs) idleLimitMs = session.idleTimeoutMs;
  })
  .catch(() => {});

async function signOut() {
  try {
    await browserFetch("/auth/logout", { method: "POST" });
  } finally {
    window.location.replace("/login");
  }
}

document.querySelector("#logout-button")?.addEventListener("click", signOut);

window.setInterval(async () => {
  const now = Date.now();
  if (now - lastActivityAt >= idleLimitMs) {
    await signOut();
    return;
  }

  // Local UI actions (such as switching EHR tabs) also count as activity.
  if (lastActivityAt > lastKeepAliveAt && now - lastKeepAliveAt >= KEEP_ALIVE_INTERVAL_MS) {
    lastKeepAliveAt = now;
    try {
      await browserFetch("/auth/keep-alive", { method: "POST" });
    } catch (error) {
      window.location.replace("/login?expired=1");
    }
  }
}, KEEP_ALIVE_INTERVAL_MS);
