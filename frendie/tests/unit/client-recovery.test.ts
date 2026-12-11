import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/client";

const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", request);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("Clientherstel bij verbinding- en serverproblemen", () => {
  it("behoudt Headers en verstuurt JSON met cookies zonder een privéantwoord te cachen", async () => {
    request.mockResolvedValueOnce(Response.json({ id: "nieuw-plan" }, { status: 201 }));
    const result = await api("/api/plans", { method: "POST", headers: new Headers({ "If-Match": "revision-2" }), json: { title: "Koffie" } });
    expect(result).toEqual({ id: "nieuw-plan" });
    const options = request.mock.calls[0][1]!;
    expect(new Headers(options.headers).get("If-Match")).toBe("revision-2");
    expect(new Headers(options.headers).get("Content-Type")).toBe("application/json");
    expect(options.credentials).toBe("same-origin");
    expect(options.cache).toBe("no-store");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("laat veldvalidatie een definitieve afwijzing blijven", async () => {
    request.mockResolvedValueOnce(Response.json({ error: { code: "invalid_input", message: "Kies een datum.", fields: { date: "Kies een datum." } } }, { status: 400 }));
    await expect(api("/api/plans", { method: "POST", json: {} })).rejects.toMatchObject({
      status: 400, code: "invalid_input", fields: { date: "Kies een datum." }, outcomeUnknown: false,
    });
  });

  it("behandelt een HTML-antwoord met HTTP 200 nooit als opgeslagen plan", async () => {
    request.mockResolvedValueOnce(new Response("<h1>Proxy maintenance</h1>", { status: 200, headers: { "content-type": "text/html" } }));
    await expect(api("/api/plans", { method: "POST", json: {} })).rejects.toMatchObject({
      status: 200, code: "invalid_response", outcomeUnknown: true,
    });
    expect(request).toHaveBeenCalledOnce();
  });

  it.each(["POST", "GET"])("geeft een begrijpelijke proxyfout voor %s zonder te doen alsof een mutatie niet is uitgevoerd", async (method) => {
    request.mockResolvedValueOnce(new Response("<h1>upstream unavailable at private-host:5432</h1>", { status: 503 }));
    await expect(api("/api/plans", { method })).rejects.toMatchObject({
      status: 503, outcomeUnknown: method === "POST", message: "Frendie is tijdelijk niet bereikbaar. Probeer het over even opnieuw.",
    });
    expect(request).toHaveBeenCalledOnce();
  });

  it("herhaalt een mogelijk verwerkte schrijfactie niet na een verbroken verbinding", async () => {
    request.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(api("/api/plans", { method: "POST", json: {} })).rejects.toMatchObject({
      status: 0, code: "network", outcomeUnknown: true,
    });
    expect(request).toHaveBeenCalledOnce();
  });

  it("breekt een vastgelopen aanvraag na 30 seconden af en meldt een onzekere uitkomst", async () => {
    let activeSignal: AbortSignal | undefined;
    request.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      activeSignal = init!.signal!;
      activeSignal.addEventListener("abort", () => reject(activeSignal!.reason), { once: true });
    }));
    const result = api("/api/plans", { method: "POST", json: {} });
    const rejected = expect(result).rejects.toMatchObject({ status: 0, code: "timeout", outcomeUnknown: true });
    await vi.advanceTimersByTimeAsync(30_000);
    await rejected;
    expect(activeSignal?.aborted).toBe(true);
    expect(request).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("onderscheidt bewust annuleren bij navigatie van een netwerkstoring", async () => {
    request.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason), { once: true });
    }));
    const controller = new AbortController();
    const result = api("/api/circles", { signal: controller.signal });
    controller.abort();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("start geen aanvraag wanneer de aanroeper al is vertrokken", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(api("/api/circles", { signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(request).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
