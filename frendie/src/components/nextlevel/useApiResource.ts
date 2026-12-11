"use client";

import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import { api } from "@/lib/client";

/** Serverdata en lokale wijzigingen blijven gekoppeld aan de opgevraagde URL. */
export function useApiResource<T>(url: string, initial?: T) {
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const [snapshot, setSnapshot] = useState<{ url: string; revision: number; data: T | undefined; error: string | null }>(
    () => ({ url, revision: initial === undefined ? -1 : 0, data: initial, error: null }),
  );

  useEffect(() => {
    let active = true;
    const request = ++generation.current;
    const controller = new AbortController();
    api<T>(url, { signal: controller.signal }).then((data) => {
      if (active && request === generation.current) setSnapshot({ url, revision, data, error: null });
    }).catch((e: unknown) => {
      if (active && request === generation.current) {
        setSnapshot((previous) => ({
          url, revision, data: previous.url === url ? previous.data : undefined,
          error: e instanceof Error ? e.message : "Ophalen is niet gelukt. Probeer het opnieuw.",
        }));
      }
    });
    return () => { active = false; controller.abort(); };
  }, [url, revision]);

  const setData = useCallback((update: SetStateAction<T | undefined>) => {
    // Een eerdere leesaanvraag mag een zojuist opgeslagen wijziging niet overschrijven.
    generation.current++;
    setSnapshot((previous) => ({
      url, revision, error: null,
      data: typeof update === "function" ? (update as (value: T | undefined) => T | undefined)(previous.url === url ? previous.data : undefined) : update,
    }));
  }, [url, revision]);
  const setError = useCallback((update: SetStateAction<string | null>) => {
    setSnapshot((previous) => ({
      ...previous,
      error: typeof update === "function" ? update(previous.url === url ? previous.error : null) : update,
    }));
  }, [url]);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const current = snapshot.url === url;
  return {
    data: current ? snapshot.data : undefined,
    error: current ? snapshot.error : null,
    loading: !current || snapshot.revision !== revision,
    setData, setError, reload,
  };
}
