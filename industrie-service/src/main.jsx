import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Workspace from "./Workspace.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {window.location.pathname.startsWith("/workspace") ? <Workspace /> : <App />}
  </React.StrictMode>,
);

// Service worker: app-shell offline beschikbaar (vooral voor de werkbon-app op het terrein)
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
