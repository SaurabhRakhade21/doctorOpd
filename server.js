const crypto = require("crypto");
const express = require("express");
const fs = require("fs");
const path = require("path");

const ENVIRONMENT = process.env.APP_ENV || process.env.MEDICORE_ENV || "local";
const ENVIRONMENT_CONFIG_PATH = path.join(__dirname, "config", "environments.json");
const ENVIRONMENT_CONFIGS = JSON.parse(fs.readFileSync(ENVIRONMENT_CONFIG_PATH, "utf8"));
const ENVIRONMENT_CONFIG = ENVIRONMENT_CONFIGS[ENVIRONMENT] || ENVIRONMENT_CONFIGS.local;

const app = express();
const PORT = process.env.PORT || ENVIRONMENT_CONFIG.port || 3000;
const PYTHON_API_URL = (process.env.PYTHON_API_URL
  || ENVIRONMENT_CONFIG.pythonApiUrl
  || "http://localhost:8000").replace(/\/+$/, "");
const SESSION_COOKIE = "mediopd_session";
const SESSION_LENGTH_MS = 30 * 60 * 1000;
const REMEMBER_SESSION_LENGTH_MS = 30 * 24 * 60 * 60 * 1000;
const FRONTEND_FOLDER = path.join(__dirname, "frontend");
const LOGIN_ACCOUNTS = {
  admin: {
    username: process.env.ADMIN_LOGIN_USERNAME || "psskb",
    password: process.env.ADMIN_LOGIN_PASSWORD || "psskb",
  },
};
const PUBLIC_PATHS = new Set([
  "/login", "/doctor/login", "/admin/login", "/login.css", "/login.js", "/auth/login",
  "/auth/verify-session",
]);

app.disable("x-powered-by");
app.set("trust proxy", 1);

/** Keeps temporary login sessions in server memory. */
class SessionStore {
  constructor() {
    this.sessions = new Map();
  }

  create(role, username, rememberMe = false) {
    this.removeExpired();
    const token = crypto.randomBytes(32).toString("hex");
    this.sessions.set(token, { lastActivity: Date.now(), role, username, rememberMe });
    return token;
  }

  findAndTouch(token) {
    if (!token) return null;

    const session = this.sessions.get(token);
    if (!session) return null;

    const idleLimit = session.rememberMe ? REMEMBER_SESSION_LENGTH_MS : SESSION_LENGTH_MS;
    if (Date.now() - session.lastActivity >= idleLimit) {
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
      const idleLimit = session.rememberMe ? REMEMBER_SESSION_LENGTH_MS : SESSION_LENGTH_MS;
      if (now - session.lastActivity >= idleLimit) {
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

function writeSessionCookie(response, request, token, session) {
  const cookieParts = [
    `${SESSION_COOKIE}=${token}`,
    "HttpOnly",
    "Path=/",
    "SameSite=Strict",
    `Max-Age=${Math.floor((session?.rememberMe ? REMEMBER_SESSION_LENGTH_MS : SESSION_LENGTH_MS) / 1000)}`,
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
    return response.status(503).json({ error: "The API service is not ready." });
  }
});

app.get("/api/health", async (request, response) => {
  try {
    const apiResponse = await fetch(`${PYTHON_API_URL}/api/health`);
    const payload = await apiResponse.json();
    return response.status(apiResponse.status).json(payload);
  } catch (error) {
    return response.status(503).json({ error: "The API service is not ready." });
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

// The Java API calls this endpoint to verify the session forwarded by this gateway.
app.post("/auth/verify-session", (request, response) => {
  const session = sessions.findAndTouch(request.get("X-Session-Token"));
  if (!session) return response.status(401).json({ error: "Your session ended. Please sign in again." });
  return response.json({ role: session.role, username: session.username });
});

// Everything else requires a valid session, including the UI files and API.
app.use((request, response, next) => {
  if (PUBLIC_PATHS.has(request.path)) return next();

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
  // Refresh the browser cookie alongside the matching server-side idle timeout.
  writeSessionCookie(response, request, token, session);
  next();
});

// These endpoints are public so a user can load the login page and sign in or out.
function sendLoginPage(response) {
  response.sendFile(path.join(FRONTEND_FOLDER, "login.html"));
}

app.get(["/login", "/doctor/login", "/admin/login"], (request, response) => sendLoginPage(response));

app.get("/login.css", (request, response) => {
  response.sendFile(path.join(FRONTEND_FOLDER, "login.css"), { maxAge: "1h", etag: true });
});

app.get("/login.js", (request, response) => {
  response.sendFile(path.join(FRONTEND_FOLDER, "login.js"), { maxAge: "1h", etag: true });
});

app.get("/auth/session", (request, response) => {
  response.json({
    role: request.userSession.role,
    username: request.userSession.username,
    rememberMe: request.userSession.rememberMe,
    idleTimeoutMs: request.userSession.rememberMe ? REMEMBER_SESSION_LENGTH_MS : SESSION_LENGTH_MS,
  });
});

app.post("/auth/keep-alive", (request, response) => response.json({ ok: true }));

app.post("/auth/login", express.json({ limit: "10kb" }), async (request, response) => {
  const ip = request.ip || "unknown";
  const waitTime = loginLimiter.waitTimeMs(ip);
  if (waitTime > 0) {
    const retryMinutes = Math.ceil(waitTime / 60000);
    return response.status(429).json({
      error: `Too many attempts. Try again in ${retryMinutes} minute(s).`,
    });
  }

  const role = request.body?.role;
  if (!["receptionist", "doctor", "admin"].includes(role)) {
    return response.status(400).json({ error: "Choose a valid sign-in page." });
  }
  const account = LOGIN_ACCOUNTS[role];
  const username = String(request.body?.username || "").trim();
  const password = String(request.body?.password || "");
  let loginUsername = account?.username || username;
  let authenticated = Boolean(account?.username && account?.password
    && safeTextEquals(username, account.username) && safeTextEquals(password, account.password));

  if (!authenticated && username && password) {
    try {
      const apiResponse = await fetch(`${PYTHON_API_URL}/api/admin/authenticate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password, role }),
      });
      if (apiResponse.ok) {
        const payload = await apiResponse.json();
        authenticated = Boolean(payload.username);
        loginUsername = payload.username;
      } else if (apiResponse.status === 429) {
        return response.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
      } else if (apiResponse.status !== 401) {
        return response.status(503).json({ error: "Staff sign-in is temporarily unavailable. Try again shortly." });
      }
    } catch (error) {
      console.error("Could not check staff sign-in:", error.message);
      return response.status(503).json({ error: "Staff sign-in is temporarily unavailable. Try again shortly." });
    }
  }

  if (!authenticated) {
    loginLimiter.recordFailure(ip);
    return response.status(401).json({ error: "Username or password is incorrect." });
  }

  loginLimiter.clear(ip);
  const rememberMe = role === "admin" && request.body?.remember_me === true;
  const token = sessions.create(role, loginUsername, rememberMe);
  writeSessionCookie(response, request, token, sessions.sessions.get(token));
  return response.json({ ok: true });
});

app.post("/auth/logout", (request, response) => {
  sessions.delete(readSessionCookie(request));
  clearSessionCookie(response, request);
  response.json({ ok: true });
});

app.use(express.json());
app.use(express.static(FRONTEND_FOLDER, {
  maxAge: "1h",
  etag: true,
  setHeaders(response, filePath) {
    if (/\.html$/i.test(filePath)) response.setHeader("Cache-Control", "no-cache");
  },
}));

app.get("/app-config", (request, response) => {
  response.json({
    environment: ENVIRONMENT,
    publicUrl: ENVIRONMENT_CONFIG.publicUrl || null,
    role: request.userSession.role,
    username: request.userSession.username,
  });
});

// Forward browser API requests to the Java API service.
app.use("/api", async (request, response) => {
  const apiPath = request.originalUrl.split("?", 1)[0];
  const isAdmissionPath = apiPath === "/api/admissions" || apiPath === "/api/admission-options" || /^\/api\/admissions\/\d+\/discharge$/.test(apiPath);
  const doctorAdmissionWrite = (request.method === "POST" && (apiPath === "/api/admissions" || /^\/api\/admissions\/\d+\/discharge$/.test(apiPath)));
  if (isAdmissionPath && request.userSession.role !== "doctor") {
    return response.status(403).json({ error: "Patient admissions are available to doctor accounts." });
  }
  if (request.userSession.role === "doctor" && !["GET", "HEAD", "OPTIONS"].includes(request.method) && !doctorAdmissionWrite) {
    return response.status(403).json({ error: "Doctor access is read-only in this workspace." });
  }
  const isAdminRoute = request.originalUrl.split("?", 1)[0].startsWith("/api/admin/");
  if (request.userSession.role === "admin" && !isAdminRoute) {
    return response.status(403).json({ error: "Administrator access is limited to the administration workspace." });
  }
  if (isAdminRoute && request.userSession.role !== "admin") {
    return response.status(403).json({ error: "Administrator access is required." });
  }
  const doctorPath = request.originalUrl.split("?", 1)[0];
  const isDoctorProfileWrite = isAdminRoute
    && ((request.method === "POST" && doctorPath === "/api/admin/doctors")
      || (request.method === "PATCH" && /^\/api\/admin\/doctors\/\d+$/.test(doctorPath)));
  const createsStaffAccess = isDoctorProfileWrite && request.body?.create_login === true;
  if (isAdminRoute && request.method === "POST" && request.originalUrl.split("?", 1)[0] === "/api/admin/staff") {
    const requestedUsername = String(request.body?.username || "").trim().toLowerCase();
    const reservedUsername = Object.values(LOGIN_ACCOUNTS)
      .some((account) => account.username.toLowerCase() === requestedUsername);
    if (reservedUsername) return response.status(409).json({ error: "That username is reserved for a configured sign-in account." });
  }
  if (createsStaffAccess) {
    const requestedUsername = String(request.body?.login_username || "").trim().toLowerCase();
    const reservedUsername = Object.values(LOGIN_ACCOUNTS)
      .some((account) => account.username.toLowerCase() === requestedUsername);
    if (reservedUsername) return response.status(409).json({ error: "That username is reserved for a configured sign-in account." });
  }
  try {
    const headers = { "Content-Type": "application/json" };
    if (isAdminRoute) headers["X-Admin-Session"] = readSessionCookie(request);
    else headers["X-Staff-Username"] = request.userSession.username;
    if (isAdmissionPath) headers["X-Doctor-Session"] = readSessionCookie(request);
    const body = request.body || {};
    if (isAdminRoute && !["GET", "HEAD"].includes(request.method)) body.admin_username = request.userSession.username;
    if (!isAdminRoute && request.method === "POST"
        && ["/api/patients", "/api/appointments"].includes(request.originalUrl.split("?", 1)[0])) {
      body.created_by_username = request.userSession.username;
    }
    const apiResponse = await fetch(`${PYTHON_API_URL}${request.originalUrl}`, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method)
        ? undefined
        : JSON.stringify(body),
    });

    const responseText = await apiResponse.text();
    const staffPath = /^\/api\/admin\/staff\/\d+$/.test(request.originalUrl.split("?", 1)[0]);
    const doctorPath = /^\/api\/admin\/doctors\/\d+$/.test(request.originalUrl.split("?", 1)[0]);
    const staffWasDeactivated = request.method === "PATCH" && request.body?.is_active === false;
    const accessWasDeleted = request.method === "DELETE";
    if (isAdminRoute && ((staffPath && (staffWasDeactivated || accessWasDeleted))
        || (doctorPath && accessWasDeleted)) && apiResponse.ok) {
      try {
        const payload = JSON.parse(responseText);
        const usernames = [payload.staff?.username, payload.doctor?.login_username]
          .filter(Boolean).map((username) => username.toLowerCase());
        for (const revokedUsername of usernames) {
          for (const [token, session] of sessions.sessions) {
            if (session.username?.toLowerCase() === revokedUsername) sessions.delete(token);
          }
        }
      } catch (error) {
        console.error("Could not revoke inactive staff sessions:", error.message);
      }
    }
    response.status(apiResponse.status);
    response.type(apiResponse.headers.get("content-type") || "application/json");
    response.send(responseText);
  } catch (error) {
    console.error("Could not reach the API service:", error.message);
    response.status(502).json({
      error: "The Java API service is not running. Check its deployment and API URL.",
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`MediOPD Care server listening on port ${PORT}`);
});
