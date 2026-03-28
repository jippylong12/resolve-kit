import React from "react";
import ReactDOM from "react-dom/client";
import { load } from "@tauri-apps/plugin-store";
import App from "./App";
import "./styles/app.css";

async function init() {
  // Prevent FOUC: apply theme before React renders
  try {
    const store = await load("settings.json");
    const theme = (await store.get<string>("theme")) ?? "dark";
    document.documentElement.classList.toggle("dark", theme === "dark");
  } catch {
    // Default to dark on error
    document.documentElement.classList.add("dark");
  }

  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

init();
