import React, { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Workspace from "./Workspace.jsx";
import Login from "./Login.jsx";
import { haalSessie, uitloggen } from "./auth.js";
import "./index.css";
import "./app.css";
import "./brand.css";

function Root() {
  const [gebruiker, setGebruiker] = useState(undefined);   // undefined = laden, null = uitgelogd
  const [fout, setFout] = useState("");
  const laad = useCallback(() => {
    setFout("");
    haalSessie().then(setGebruiker).catch((e) => { setFout(e.message); setGebruiker(null); });
  }, []);
  useEffect(() => { laad(); }, [laad]);
  useEffect(() => {
    const verlopen = () => setGebruiker(null);
    window.addEventListener("cw-sessie-verlopen", verlopen);
    return () => window.removeEventListener("cw-sessie-verlopen", verlopen);
  }, []);
  const uit = async () => { await uitloggen(); history.replaceState(null, "", "/"); setGebruiker(null); };

  if (gebruiker === undefined) return <div className="cw-splash"><img src="/clearwork-symbol.svg" alt="" /><span>Clearwork laden…</span></div>;
  if (!gebruiker) return <Login melding={fout} onIngelogd={(u) => { if (location.pathname.startsWith("/workspace")) setGebruiker(u); else { history.replaceState(null, "", "/"); setGebruiker(u); } }} />;
  return window.location.pathname.startsWith("/workspace")
    ? <Workspace gebruiker={gebruiker} uitloggen={uit} />
    : <App gebruiker={gebruiker} uitloggen={uit} />;
}

createRoot(document.getElementById("root")).render(<React.StrictMode><Root /></React.StrictMode>);

// De offline-functie is verwijderd: ruim een eerder geïnstalleerde service worker en caches op.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
  if (window.caches) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
}
