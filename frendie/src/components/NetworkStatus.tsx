"use client";

import { useSyncExternalStore } from "react";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** Heldere netwerkstatus: deelnemen en chatten werken niet offline. */
export function NetworkStatus() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div role="status" className="sticky top-0 z-50 bg-warn-50 px-4 py-2 text-center text-sm font-medium text-warn-800 border-b border-warn-800/20">
      Je bent offline. Je kunt nu niet deelnemen of berichten sturen; we proberen het weer zodra je verbinding hebt.
    </div>
  );
}
