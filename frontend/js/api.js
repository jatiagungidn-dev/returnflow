// Change this value when the API is hosted somewhere other than localhost.
export const BASE_URL = "";
const API_BASE =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
    ? "http://localhost:3000"
    : "";

export class ApiError extends Error {
  constructor(message, status, details = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function formatError(payload, status) {
  const message = payload?.message || `Request failed (${status}).`;
  const details = payload?.details || {};
  const fieldMessages = Object.entries(details.fieldErrors || {}).flatMap(
    ([field, messages]) => (messages || []).map((text) => `${field}: ${text}`),
  );
  const formMessages = Array.isArray(details.formErrors)
    ? details.formErrors
    : [];
  const extra = [...fieldMessages, ...formMessages].filter(Boolean);
  return extra.length ? `${message} ${extra.join(" · ")}` : message;
}

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include", // WAJIB buat kirim/simpen session cookie Better Auth!
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || `Request failed (${res.status})`);
  }
  return data;
}

export const authApi = {
  getSession: () => apiRequest("/api/auth/get-session"),
  signUp: (name, email, password) =>
    apiRequest("/api/auth/sign-up/email", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  signIn: (email, password) =>
    apiRequest("/api/auth/sign-in/email", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  signOut: () =>
    apiRequest("/api/auth/sign-out", {
      method: "POST",
    }),
};

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body !== undefined)
    headers.set("Content-Type", "application/json");

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: "include",
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (error) {
    throw new ApiError(
      `Could not reach the API at ${BASE_URL}. Check that the backend is running and CORS is enabled if needed.`,
      0,
      { cause: error },
    );
  }

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    throw new ApiError(
      formatError(payload, response.status),
      response.status,
      payload?.details || {},
    );
  }
  return payload;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: "POST", body }),
  patch: (path, body) => request(path, { method: "PATCH", body }),
  delete: (path) => request(path, { method: "DELETE" }),
};

export function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

export function responseData(payload) {
  return payload?.data ?? [];
}

export function showNotice(container, message, type = "error") {
  if (!container) return;
  container.innerHTML = `<div class="notice notice-${type}" role="${type === "error" ? "alert" : "status"}">${escapeHTML(message)}</div>`;
}

export function clearNotice(container) {
  if (container) container.replaceChildren();
}

export function dateLabel(value) {
  if (!value) return "—";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? escapeHTML(value)
    : new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(date);
}
