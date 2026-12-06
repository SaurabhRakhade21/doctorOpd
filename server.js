const crypto = require("crypto");
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const PYTHON_API_URL = process.env.PYTHON_API_URL || "http://127.0.0.1:5000";
const LOGIN_USERNAME = process.env.LOGIN_USERNAME || "psskb";
const LOGIN_PASSWORD = process.env.LOGIN_PASSWORD || "psskb";
const SESSION_COOKIE = "mediopd_session";
const SESSION_LENGTH_MS = 30 * 60 * 1000;
const FRONTEND_FOLDER = path.join(__dirname, "frontend");

app.disable("x-powered-by");
app.set("trust proxy", 1);

/** Keeps temporary login sessions in server memory. */
class SessionStore {
  constructor(idleTimeMs = SESSION_LENGTH_MS) {
    this.idleTimeMs = idleTimeMs;
    this.sessions = new Map();
  }

  create() {
    this.removeExpired();
    const token = crypto.randomBytes(32).toString("hex");
    this.sessions.set(token, { lastActivity: Date.now() });
    return token;
  }

  findAndTouch(token) {
    if (!token) return null;

    const session = this.sessions.get(token);
    if (!session) return null;

    if (Date.now() - session.lastActivity >= this.idleTimeMs) {
      this.sessions.delete(token);
      return null;
    }

    session.lastActivity = Date.now();
    return session;
  }

  delete(token) {
    if (token) this.sessions.delete(token);
  }

  removeExpired() {
    const now = Date.now();
    for (const [token, session] of this.sessions) {
      if (now - session.lastActivity >= this.idleTimeMs) {
        this.sessions.delete(token);
      }
    }
  }
}

/** Limits repeated password guesses from the same IP address. */
class LoginAttemptLimiter {
  constructor(maxAttempts = 10, windowMs = 15 * 60 * 1000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.failuresByIp = new Map();
  }

  getActiveFailures(ip) {
    const cutoff = Date.now() - this.windowMs;
    const activeFailures = (this.failuresByIp.get(ip) || []).filter((time) => time > cutoff);
    if (activeFailures.length) this.failuresByIp.set(ip, activeFailures);
    else this.failuresByIp.delete(ip);
    return activeFailures;
  }

  waitTimeMs(ip) {
    const failures = this.getActiveFailures(ip);
    if (failures.length < this.maxAttempts) return 0;
    return Math.max(0, failures[0] + this.windowMs - Date.now());
  }

  recordFailure(ip) {
    const failures = this.getActiveFailures(ip);
    failures.push(Date.now());
    this.failuresByIp.set(ip, failures);
  }

  clear(ip) {
    this.failuresByIp.delete(ip);
  }
}

const sessions = new SessionStore();
const loginLimiter = new LoginAttemptLimiter();

function readSessionCookie(request) {
  const cookieHeader = request.headers.cookie || "";
  const cookie = cookieHeader.split(";").map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return cookie ? cookie.slice(SESSION_COOKIE.length + 1) : "";
}

function writeSessionCookie(response, request, token) {
  const cookieParts = [
    `${SESSION_COOKIE}=${token}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Strict",
    `Max-Age=${Math.floor(SESSION_LENGTH_MS / 1000)}`,
  ];
  if (request.secure || process.env.NODE_ENV === "production") cookieParts.push("Secure");
  response.setHeader("Set-Cookie", cookieParts.join("; "));
}

function clearSessionCookie(response, request) {
  const cookieParts = [
    `${SESSION_COOKIE}=`,
    "HttpOnly",
    "Path=/",
    "SameSite=Strict",
    "Max-Age=0",
  ];
  if (request.secure || process.env.NODE_ENV === "production") cookieParts.push("Secure");
  response.setHeader("Set-Cookie", cookieParts.join("; "));
}

function safeTextEquals(leftValue, rightValue) {
  const left = crypto.createHash("sha256").update(String(leftValue || "")).digest();
  const right = crypto.createHash("sha256").update(String(rightValue || "")).digest();
  return crypto.timingSafeEqual(left, right);
}

// Health probes do not carry the application login cookie.
app.get("/health", async (request, response) => {
  try {
    const apiResponse = await fetch(`${PYTHON_API_URL}/api/health`);
    const payload = await apiResponse.json();
    return response.status(apiResponse.status).json(payload);
  } catch (error) {
    return response.status(503).json({ error: "The Python API is not ready." });
  }
});

app.get("/api/health", async (request, response) => {
  try {
    const apiResponse = await fetch(`${PYTHON_API_URL}/api/health`);
    const payload = await apiResponse.json();
    return response.status(apiResponse.status).json(payload);
  } catch (error) {
    return response.status(503).json({ error: "The Python API is not ready." });
  }
});

app.head("/api/health", async (request, response) => {
  try {
    const apiResponse = await fetch(`${PYTHON_API_URL}/api/health`, { method: "HEAD" });
    return response.sendStatus(apiResponse.status);
  } catch (error) {
    return response.sendStatus(503);
  }
});

// Some hosting platforms probe HEAD / as a basic container health check.
app.head("/", (request, response) => {
  response.sendStatus(200);
});

// Everything else requires a valid session, including the UI files and API.
app.use((request, response, next) => {
  const token = readSessionCookie(request);
  const session = sessions.findAndTouch(token);
  if (!session) {
    if (token) clearSessionCookie(response, request);
    if (request.path === "/api" || request.path.startsWith("/api/")) {
      return response.status(401).json({ error: "Your session ended. Please sign in again." });
    }
    return response.redirect(302, "/login");
  }

  request.userSession = session;
  // Refresh the browser cookie each time the session is used, so it also expires after 30 idle minutes.
  writeSessionCookie(response, request, token);
  next();
});

// These endpoints are public so a user can load the login page and sign in or out.
app.get("/login", (request, response) => {
  response.sendFile(path.join(FRONTEND_FOLDER, "login.html"));
});

app.get("/login.css", (request, response) => {
  response.sendFile(path.join(FRONTEND_FOLDER, "login.css"));
});

app.get("/login.js", (request, response) => {
  response.sendFile(path.join(FRONTEND_FOLDER, "login.js"));
});

app.post("/auth/login", express.json({ limit: "10kb" }), (request, response) => {
  const ip = request.ip || "unknown";
  const waitTime = loginLimiter.waitTimeMs(ip);
  if (waitTime > 0) {
    const retryMinutes = Math.ceil(waitTime / 60000);
    return response.status(429).json({
      error: `Too many attempts. Try again in ${retryMinutes} minute(s).`,
    });
  }

  const usernameMatches = safeTextEquals(request.body?.username, LOGIN_USERNAME);
  const passwordMatches = safeTextEquals(request.body?.password, LOGIN_PASSWORD);
  if (!usernameMatches || !passwordMatches) {
    loginLimiter.recordFailure(ip);
    return response.status(401).json({ error: "Username or password is incorrect." });
  }

  loginLimiter.clear(ip);
  const token = sessions.create();
  writeSessionCookie(response, request, token);
  return response.json({ ok: true });
});

app.post("/auth/logout", (request, response) => {
  sessions.delete(readSessionCookie(request));
  clearSessionCookie(response, request);
  response.json({ ok: true });
});

app.use(express.json());
app.use(express.static(FRONTEND_FOLDER));

app.get("/app-config", (request, response) => {
  response.json({ readOnlyDemo: process.env.DEMO_READ_ONLY === "true" });
});

// Send browser API requests to the private Python backend.
app.use("/api", async (request, response) => {
  if (process.env.DEMO_READ_ONLY === "true" && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return response.status(403).json({
      error: "This demo is read-only. Changes were not saved.",
    });
  }

  try {
    const apiResponse = await fetch(`${PYTHON_API_URL}${request.originalUrl}`, {
      method: request.method,
      headers: { "Content-Type": "application/json" },
      body: ["GET", "HEAD"].includes(request.method)
        ? undefined
        : JSON.stringify(request.body || {}),
    });

    const responseText = await apiResponse.text();
    response.status(apiResponse.status);
    response.type(apiResponse.headers.get("content-type") || "application/json");
    response.send(responseText);
  } catch (error) {
    console.error("Could not reach the Python API:", error.message);
    response.status(502).json({
      error: "The Python backend is not running. Start it using the README steps.",
    });
  }
});

