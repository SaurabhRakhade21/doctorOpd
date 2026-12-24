const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");
const button = document.querySelector("#login-button");
const usernameInput = document.querySelector("#username");
const passwordInput = document.querySelector("#password");
const rememberRow = document.querySelector("#remember-row");
const rememberInput = document.querySelector("#remember-me");

const role = window.location.pathname.startsWith("/doctor/")
  ? "doctor"
  : window.location.pathname.startsWith("/admin/")
    ? "admin"
    : "receptionist";

const roleContent = {
  receptionist: {
    title: "Reception desk sign in",
    description: "Sign in to open patient registration and clinic scheduling.",
    session: "Your session ends after 30 minutes without activity.",
  },
  doctor: {
    title: "Doctor sign in",
    description: "Sign in for read-only access to clinic activity and patient records.",
    session: "Your session ends after 30 minutes without activity.",
  },
  admin: {
    title: "Administrator sign in",
    description: "Sign in to manage clinic staff, doctors, and day-to-day operations.",
    session: "Remember Me keeps this session active for up to 30 days without activity.",
  },
};

document.body.dataset.role = role;
document.querySelector("#login-title").textContent = roleContent[role].title;
document.querySelector("#login-description").textContent = roleContent[role].description;
document.querySelector("#login-footer").textContent = roleContent[role].session;
rememberRow.hidden = role !== "admin";
document.querySelector(`[data-login-role="${role}"]`)?.setAttribute("aria-current", "page");
document.title = `${roleContent[role].title} | MediOPD Care`;

if (new URLSearchParams(window.location.search).has("expired")) {
  message.textContent = "You were signed out after a period without activity. Please sign in again.";
}

form.addEventListener("input", () => {
  usernameInput.removeAttribute("aria-invalid");
  passwordInput.removeAttribute("aria-invalid");
  message.textContent = "";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";

  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  if (!username || !password) {
    const missingUsername = !username;
    message.textContent = missingUsername ? "Enter your username." : "Enter your password.";
    (missingUsername ? usernameInput : passwordInput).setAttribute("aria-invalid", "true");
    (missingUsername ? usernameInput : passwordInput).focus();
    return;
  }

  button.disabled = true;
  button.textContent = "Signing in…";

  try {
    const response = await fetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        password,
        role,
        remember_me: role === "admin" && rememberInput.checked,
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Sign in failed. Please try again.");
    window.location.replace("/");
  } catch (error) {
    message.textContent = error.message || "Could not reach the server. Please try again.";
    button.disabled = false;
    button.textContent = "Sign in";
  }
});
