import { mountItems } from "./items.js";
import { mountReturnDocuments } from "./returnDocuments.js";
import { mountReturnItems } from "./returnItems.js";

const views = {
  items: {
    element: document.querySelector('[data-panel="items"]'),
    title: "Inventory",
    mount: mountItems,
  },
  documents: {
    element: document.querySelector('[data-panel="documents"]'),
    title: "Return documents",
    mount: mountReturnDocuments,
  },
  "return-items": {
    element: document.querySelector('[data-panel="return-items"]'),
    title: "Returned items",
    mount: mountReturnItems,
  },
};

let activeTab = "items";
const instances = {};

function switchTab(tab) {
  if (!views[tab]) return;
  activeTab = tab;
  for (const [key, view] of Object.entries(views)) {
    view.element.hidden = key !== tab;
    const button = document.querySelector(`[data-tab="${key}"]`);
    button?.classList.toggle("is-active", key === tab);
    if (key === tab) button?.setAttribute("aria-current", "page");
    else button?.removeAttribute("aria-current");
  }
  document.querySelector("#page-title").textContent = views[tab].title;
  window.history.replaceState(null, "", `#${tab}`);

  if (tab === "return-items") {
    instances["return-items"]?.refresh?.();
  }
}

document.querySelectorAll("[data-tab]").forEach((button) => {
  button.addEventListener("click", () => switchTab(button.dataset.tab));
});

instances.items = views.items.mount(views.items.element);
instances.documents = views.documents.mount(views.documents.element);
instances["return-items"] = views["return-items"].mount(
  views["return-items"].element,
);

const initialTab = window.location.hash.slice(1);
if (views[initialTab]) switchTab(initialTab);
else switchTab(activeTab);

// Theme toggle (light / dark)
const themeToggle = document.getElementById("theme-toggle");
const savedTheme = localStorage.getItem("theme");

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute(
    "data-theme",
    isDark ? "dark" : "light",
  );
  if (themeToggle) {
    themeToggle.textContent = isDark ? "☀️" : "🌙";
    themeToggle.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode",
    );
  }
}

applyTheme(savedTheme || "light");

themeToggle?.addEventListener("click", () => {
  const next =
    document.documentElement.getAttribute("data-theme") === "dark"
      ? "light"
      : "dark";
  localStorage.setItem("theme", next);
  applyTheme(next);
});
