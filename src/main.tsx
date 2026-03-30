import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { killAllPtys } from "./lib/pty-registry";
import "./styles/app.css";

// Apply theme before React renders to prevent FOUC
async function applyTheme() {
  try {
    const { load } = await import("@tauri-apps/plugin-store");
    const store = await load("settings.json");
    const theme = (await store.get<string>("theme")) ?? "dark";
    document.documentElement.classList.toggle("dark", theme === "dark");
  } catch {
    // Default to dark if store unavailable (first launch, or running in browser)
    document.documentElement.classList.add("dark");
  }
}

// Kill all PTY processes when the app window closes
window.addEventListener("beforeunload", killAllPtys);

async function init() {
  await applyTheme();

  const root = document.getElementById("root");
  if (!root) {
    document.body.innerHTML = '<div style="color:red;padding:2rem">Root element not found</div>';
    return;
  }

  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

init().catch((err) => {
  console.error("Failed to initialize app:", err);
  const root = document.getElementById("root");
  if (root) {
    root.innerHTML = `<div style="color:red;padding:2rem;font-family:monospace">
      <h2>App failed to start</h2>
      <pre>${err?.message ?? err}</pre>
    </div>`;
  }
});
