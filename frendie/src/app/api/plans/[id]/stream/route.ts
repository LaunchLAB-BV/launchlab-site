import type { NextRequest } from "next/server";
import { errorResponse } from "@/server/api";
import { forbidden, unauthorized } from "@/server/errors";
import { subscribePlan, type PlanEvent } from "@/server/realtime";
import { getSessionUser } from "@/server/services/auth";
import { getMessageForViewer, readAccess } from "@/server/services/chat";
import { SESSION_COOKIE } from "@/server/session";

/**
 * Server-Sent Events voor één planchat.
 * Bij ELK event en elke heartbeat worden sessie én toegang opnieuw in de database gecontroleerd.
 * Wordt toegang ingetrokken (uitschrijven, verwijderd, uitgelogd, account weg), dan krijgt de client
 * een 'revoked'-event en wordt de verbinding gesloten. Berichten van geblokkeerde afzenders worden via RLS gefilterd.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id: planId } = await ctx.params;
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const user = await getSessionUser(token);
    if (!user) throw unauthorized();
    const initial = await readAccess(user.id, planId);
    if (!initial.read) throw forbidden(initial.reason ?? undefined);

    const encoder = new TextEncoder();
    let closed = false;
    let unsubscribe = () => {};
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let chain = Promise.resolve();

    const stream = new ReadableStream({
      start(controller) {
        const write = (s: string) => {
          if (!closed) controller.enqueue(encoder.encode(s));
        };
        const send = (event: string, data: unknown) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        const close = () => {
          if (closed) return;
          closed = true;
          unsubscribe();
          if (heartbeat) clearInterval(heartbeat);
          try { controller.close(); } catch { /* al gesloten */ }
        };
        const recheck = async () => {
          const u = await getSessionUser(token);
          if (!u) { send("revoked", { reason: "session" }); close(); return null; }
          const a = await readAccess(u.id, planId);
          if (!a.read) { send("revoked", { reason: "access" }); close(); return null; }
          return a;
        };
        const onEvent = (e: PlanEvent) => {
          // Sequentieel verwerken zodat de volgorde van berichten behouden blijft.
          chain = chain.then(async () => {
            if (closed) return;
            try {
              const a = await recheck();
              if (!a) return;
              if (e.type === "message") {
                const m = await getMessageForViewer(user.id, planId, e.messageId);
                if (m) send("message", m);
              } else if (e.type === "resync") {
                send("ready", { write: a.write, reason: a.reason });
              } else {
                send("state", { write: a.write, reason: a.reason });
              }
            } catch {
              send("error", { message: "Verbinding verstoord" });
              close();
            }
          });
        };
        unsubscribe = subscribePlan(planId, onEvent);
        send("ready", { write: initial.write, reason: initial.reason });
        heartbeat = setInterval(() => {
          chain = chain.then(async () => {
            if (closed) return;
            try {
              if (await recheck()) write(": ping\n\n");
            } catch { close(); }
          });
        }, 20_000);
        req.signal.addEventListener("abort", close);
      },
      cancel() {
        closed = true;
        unsubscribe();
        if (heartbeat) clearInterval(heartbeat);
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-store, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
