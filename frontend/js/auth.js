import { authApi } from "./api.js";

const authSection = document.getElementById("auth-section");
const appSection = document.getElementById("app-section");
const authTitle = document.getElementById("auth-title");
const authForm = document.getElementById("auth-form");
const nameField = document.getElementById("name-field");
const nameInput = document.getElementById("auth-name");
const emailInput = document.getElementById("auth-email");
const passwordInput = document.getElementById("auth-password");
const submitBtn = document.getElementById("auth-submit-btn");
const switchText = document.getElementById("auth-switch-text");
const toggleBtn = document.getElementById("auth-toggle-btn");
const errorEl = document.getElementById("auth-error");
const userBadge = document.getElementById("user-badge");
const logoutBtn = document.getElementById("logout-btn");

let isSignUp = false;

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.hidden = !msg;
}

function updateUIForUser(user) {
  if (user) {
    authSection.hidden = true;
    appSection.hidden = false;
    userBadge.textContent = `${user.name} (${user.role || "STAFF"})`;
  } else {
    authSection.hidden = false;
    appSection.hidden = true;
    userBadge.textContent = "";
  }
}

toggleBtn.addEventListener("click", () => {
  isSignUp = !isSignUp;
  showError("");
  nameField.hidden = !isSignUp;
  nameInput.required = isSignUp;
  authTitle.textContent = isSignUp
    ? "Create ReturnFlow Account"
    : "Sign In to ReturnFlow";
  submitBtn.textContent = isSignUp ? "Sign Up" : "Sign In";
  switchText.textContent = isSignUp
    ? "Already have an account?"
    : "Don't have an account?";
  toggleBtn.textContent = isSignUp ? "Sign In" : "Sign Up";
});

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  showError("");
  submitBtn.disabled = true;

  try {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const result = isSignUp
      ? await authApi.signUp(nameInput.value.trim(), email, password)
      : await authApi.signIn(email, password);

    updateUIForUser(result?.user);
    authForm.reset();
  } catch (err) {
    showError(err.message);
  } finally {
    submitBtn.disabled = false;
  }
});

logoutBtn.addEventListener("click", async () => {
  try {
    await authApi.signOut();
  } catch (err) {
    console.error("Sign out failed:", err);
  } finally {
    updateUIForUser(null);
  }
});

// Cek session otomatis pas halaman pertama kali dibuka
async function initAuth() {
  try {
    const session = await authApi.getSession();
    updateUIForUser(session?.user || null);
  } catch {
    updateUIForUser(null);
  }
}

initAuth();
