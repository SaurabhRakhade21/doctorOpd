const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");
const button = document.querySelector("#login-button");

if (new URLSearchParams(window.location.search).has("expired")) {
  message.textContent = "You were signed out after 30 minutes without activity. Please sign in again.";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  button.disabled = true;
  button.textContent = "Signing in…";

  const credentials = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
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
