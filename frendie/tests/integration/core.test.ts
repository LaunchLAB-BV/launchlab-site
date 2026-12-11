import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { tx } from "@/server/db";
import { runCleanup } from "@/server/jobs";
import { deleteAccount, exportAccount } from "@/server/services/account";
import { actOnReport, getReport, listReports } from "@/server/services/admin";
import { getSessionUser, hashPassword, login, register, requestPasswordReset, resetPassword } from "@/server/services/auth";
import { createDemoSession } from "@/server/services/demo";
import { getMessageForViewer, listChats, listMessages, postMessage, readAccess } from "@/server/services/chat";
import { submitFeedback } from "@/server/services/feedback";
import { listNotifications } from "@/server/services/notifications";
import {
  cancelPlan, discoverPlans, getPlanForViewer, joinPlan, leavePlan, myPlans, removeParticipant, updatePlan,
} from "@/server/services/plans";
import { getPublicProfile, updateProfile } from "@/server/services/profile";
import { blockUser, createReport } from "@/server/services/safety";
import {
  appPool, expectError, futureDate, makePlan, makeUser, movePlanToPast, owner, planInput, refresh, resetData, teardown,
} from "../helpers";

beforeEach(resetData);
afterAll(teardown);

describe("Demo-instap database", () => {
  it("laat uitsluitend de gemarkeerde, niet-bevoorrechte Chantal-seedgebruiker toe", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DEMO_MODE", "true");
    try {
      const u = await makeUser("ChantalSeed");
      const hash = await hashPassword("frendie-demo-2026");
      await owner.query("UPDATE users SET email = 'chantal@demo.frendie.eu', password_hash = $2, is_demo = false WHERE id = $1", [u.id, hash]);
      await expectError(createDemoSession(), "not_found");
      await owner.query("UPDATE users SET is_demo = true WHERE id = $1", [u.id]);
      const session = await createDemoSession();
      expect((await getSessionUser(session.token))?.id).toBe(u.id);
      await owner.query("INSERT INTO admin_roles (user_id, role, granted_by) VALUES ($1, 'moderator', 'test')", [u.id]);
      await expectError(createDemoSession(), "not_found");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe("1+2. Eerste gebruikersreis met twee accounts", () => {
  it("A publiceert, B vindt en doet mee, beiden chatten; data blijft na opnieuw inloggen", async () => {
    const a = await makeUser("Anouk");
    const b = await makeUser("Bas");
    const { id: planId, status } = await makePlan(a, { title: "Livemuziek in het park", tags: ["livemusic"] });
    expect(status).toBe("published");

    const found = await discoverPlans(b, {});
    const card = found.plans.find((p) => p.id === planId)!;
    expect(card).toBeTruthy();
    expect(card.participantCount).toBe(1);
    expect(card.reasons.join(" ")).toContain("livemuziek");

    // Vóór deelname: geen exacte plek, geen deelnemerslijst.
    const before = await getPlanForViewer(b, planId);
    expect(before.meeting).toBeNull();
    expect(before.participants).toBeNull();
    expect(before.viewer.canJoin).toBe(true);

    await joinPlan(b, planId);
    const mine = await myPlans(b);
    expect(mine.upcoming.map((p) => p.id)).toContain(planId);

    const after = await getPlanForViewer(b, planId);
    expect(after.meeting?.meetingPoint).toBe("Jachthaven Blauwestad, bij het informatiebord");
    expect(after.participants?.map((p) => p.displayName).sort()).toEqual(["Anouk", "Bas"]);

    await postMessage(a, planId, { clientId: randomUUID(), body: "Welkom Bas!" });
    await postMessage(b, planId, { clientId: randomUUID(), body: "Dank je, zin in!" });

    // Opnieuw inloggen (nieuwe sessie) – gegevens en rechten blijven correct.
    const relog = await login({ email: b.email, password: "een-lang-wachtwoord" });
    const b2 = (await getSessionUser(relog.token))!;
    const { messages, access } = await listMessages(b2, planId);
    expect(messages.map((m) => m.body)).toEqual(["Welkom Bas!", "Dank je, zin in!"]);
    expect(access.write).toBe(true);
    expect((await myPlans(b2)).upcoming.map((p) => p.id)).toContain(planId);
    const chats = await listChats(b2);
    expect(chats[0].planId).toBe(planId);
  });

  it("niet-geverifieerde gebruikers kunnen niet deelnemen of plannen maken", async () => {
    const a = await makeUser("Ada");
    const u = await makeUser("Ongeverifieerd", { verify: false });
    const { id } = await makePlan(a);
    await expectError(joinPlan(u, id), "email_unverified");
    await expectError(makePlan(u), "email_unverified");
  });
});

describe("3. Derde, niet-deelnemende gebruiker", () => {
  it("kan geen privéchat of exacte locatie lezen – ook niet via ruwe SQL onder de app-rol (RLS)", async () => {
    const a = await makeUser("Anna");
    const c = await makeUser("Cas");
    const { id: planId } = await makePlan(a);
    await postMessage(a, planId, { clientId: randomUUID(), body: "geheim" });

    const view = await getPlanForViewer(c, planId);
    expect(view.meeting).toBeNull();
    expect(view.participants).toBeNull();
    await expectError(listMessages(c, planId), "forbidden");

    const raw = await tx(c.id, async (db) => ({
      msgs: (await db.query("SELECT * FROM messages")).rowCount,
      meet: (await db.query("SELECT * FROM plan_meeting_details")).rowCount,
    }));
    expect(raw).toEqual({ msgs: 0, meet: 0 });
    // Zonder gebruikerscontext ziet de app-rol ook niets.
    expect((await appPool.query("SELECT * FROM messages")).rowCount).toBe(0);
    expect((await appPool.query("SELECT * FROM plan_meeting_details")).rowCount).toBe(0);
    // Uitgelogde bezoeker (deellink): geen organisatornaam, deelnemers of plek.
    const anon = await getPlanForViewer(null, planId);
    expect(anon.organizer).toBeNull();
    expect(anon.meeting).toBeNull();
    expect(anon.participants).toBeNull();
    // Een bericht namens een ander invoegen wordt door RLS geweigerd.
    await expect(
      tx(c.id, (db) => db.query("INSERT INTO messages (plan_id, sender_id, client_id, body) VALUES ($1, $2, $3, 'x')", [planId, a.id, randomUUID()])),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("4+5. Gelijktijdigheid en idempotentie", () => {
  it("de laatste plaats wordt bij gelijktijdige aanvragen maar één keer toegewezen", async () => {
    const a = await makeUser("Org");
    const { id } = await makePlan(a, { capacity: 3 }); // organisator + 2 plaatsen
    const others = await Promise.all(["P1", "P2", "P3", "P4", "P5"].map((n) => makeUser(n)));
    const results = await Promise.allSettled(others.map((u) => joinPlan(u, id)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    const rejected = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(rejected.every((r) => r.reason.code === "plan_full")).toBe(true);
    const { rows } = await owner.query("SELECT count(*)::int AS n FROM participations WHERE plan_id = $1 AND status = 'active'", [id]);
    expect(rows[0].n).toBe(3);
  });

  it("dubbelklikken/retries geven geen dubbele deelname of berichten", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("Dubbel");
    const { id } = await makePlan(a);
    await Promise.all([1, 2, 3, 4, 5].map(() => joinPlan(b, id)));
    const p = await owner.query("SELECT count(*)::int AS n FROM participations WHERE plan_id = $1 AND user_id = $2", [id, b.id]);
    expect(p.rows[0].n).toBe(1);

    const clientId = randomUUID();
    const res = await Promise.all([1, 2, 3].map(() => postMessage(b, id, { clientId, body: "Hallo!" })));
    expect(new Set(res.map((r) => r.message.id)).size).toBe(1);
    const m = await owner.query("SELECT count(*)::int AS n FROM messages WHERE plan_id = $1", [id]);
    expect(m.rows[0].n).toBe(1);
  });
});

describe("6+7. Uitschrijven, ingetrokken toegang, gesloten plannen", () => {
  it("uitschrijven maakt een plaats vrij en trekt chattoegang in", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("B");
    const c = await makeUser("C");
    const { id } = await makePlan(a, { capacity: 2 });
    await joinPlan(b, id);
    await expectError(joinPlan(c, id), "plan_full");
    const msg = await postMessage(a, id, { clientId: randomUUID(), body: "voor B" });
    await leavePlan(b, id);
    expect((await readAccess(b.id, id)).read).toBe(false);
    await expectError(listMessages(b, id), "forbidden");
    expect(await getMessageForViewer(b.id, id, msg.message.id)).toBeNull();
    await expectError(postMessage(b, id, { clientId: randomUUID(), body: "x" }), "forbidden");
    await joinPlan(c, id); // vrijgekomen plaats
    expect((await getPlanForViewer(c, id)).viewerIsMember).toBe(true);
  });

  it("organisator kan zich niet uitschrijven; verwijderde deelnemer verliest toegang en kan niet terug", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("B");
    const { id } = await makePlan(a);
    await expectError(leavePlan(a, id), "bad_request");
    await joinPlan(b, id);
    await removeParticipant(a, id, b.id, "Reageerde niet");
    expect((await readAccess(b.id, id)).read).toBe(false);
    await expectError(joinPlan(b, id), "forbidden");
    const n = await listNotifications(b.id);
    expect(n[0].type).toBe("removed_from_plan");
    expect(JSON.stringify(n[0].data)).not.toContain("Reageerde niet");
  });

  it("geannuleerde en verstreken plannen accepteren geen nieuwe deelname", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("B");
    const { id: cancelled } = await makePlan(a);
    await cancelPlan(a, cancelled, "Ziek");
    await expectError(joinPlan(b, cancelled), "plan_cancelled");
    const { id: past } = await makePlan(a);
    await movePlanToPast(past);
    await expectError(joinPlan(b, past), "plan_started");
    const { id: started } = await makePlan(a);
    await owner.query("UPDATE plans SET starts_at = now() - interval '5 minutes', ends_at = now() + interval '1 hour' WHERE id = $1", [started]);
    await expectError(joinPlan(b, started), "plan_started");
  });
});

describe("8. Wijzigingen en annuleringen bij bestaande deelnemers", () => {
  it("tijd/plek-wijziging en annulering worden zichtbaar en leveren een melding op", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("B");
    const { id } = await makePlan(a);
    await joinPlan(b, id);
    const res = await updatePlan(a, id, planInput({ startTime: "11:00", endTime: "12:30", meetingPoint: "Bij de fietsenstalling" }));
    expect(res.changed.sort()).toEqual(["ontmoetingsplek", "tijd"]);
    const view = await getPlanForViewer(b, id);
    expect(view.materialChange?.fields.sort()).toEqual(["ontmoetingsplek", "tijd"]);
    expect(view.meeting?.meetingPoint).toBe("Bij de fietsenstalling");
    expect((await listNotifications(b.id)).some((n) => n.type === "plan_changed")).toBe(true);

    await cancelPlan(a, id, "Helaas ziek");
    const n = await listNotifications(b.id);
    expect(n.some((x) => x.type === "plan_cancelled")).toBe(true);
    const v2 = await getPlanForViewer(b, id);
    expect(v2.status).toBe("cancelled");
    expect(v2.cancelReason).toBe("Helaas ziek");
    // Chat wordt alleen-lezen.
    const acc = await readAccess(b.id, id);
    expect(acc).toMatchObject({ read: true, write: false });
    await expectError(postMessage(b, id, { clientId: randomUUID(), body: "x" }), "chat_read_only");
  });

  it("alleen de organisator wijzigt; capaciteit niet onder huidig aantal; servervalidatie van tijden", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("B");
    const c = await makeUser("C");
    const { id } = await makePlan(a, { capacity: 4 });
    await joinPlan(b, id);
    await joinPlan(c, id);
    await expectError(updatePlan(b, id, planInput()), "forbidden");
    await expectError(updatePlan(a, id, planInput({ capacity: 2 })), "bad_request");
    await expectError(makePlan(a, { startTime: "12:00", endTime: "11:00" }), "bad_request");
    await expectError(makePlan(a, { date: "2020-01-01" }), "bad_request");
    await expectError(makePlan(a, { capacity: 9 }), "invalid_input");
  });
});

describe("9. Blokkeren, ook bij directe verzoeken", () => {
  it("blokker ziet geen nieuwe berichten; geen nieuwe gezamenlijke deelname; geen stille verwijdering", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("Blokker");
    const c = await makeUser("Geblokkeerd");
    const { id } = await makePlan(a);
    await joinPlan(b, id);
    await joinPlan(c, id);
    await blockUser(b, c.id);

    const m = await postMessage(c, id, { clientId: randomUUID(), body: "hoi B" });
    const fromB = await listMessages(b, id);
    expect(fromB.messages.find((x) => x.senderId === c.id)).toBeUndefined();
    expect(await getMessageForViewer(b.id, id, m.message.id)).toBeNull();
    const raw = await tx(b.id, (db) => db.query("SELECT * FROM messages WHERE sender_id = $1", [c.id]));
    expect(raw.rowCount).toBe(0);
    // C blijft deelnemer (niet stilzwijgend verwijderd) en B ziet een waarschuwing.
    const view = await getPlanForViewer(b, id);
    expect(view.participants?.some((p) => p.id === c.id)).toBe(true);
    expect(view.viewer.blockedMemberIds).toEqual([c.id]);
    // Geen melding voor B over berichten van C.
    expect((await listNotifications(b.id)).some((n) => n.type === "chat_activity")).toBe(false);

    // Nieuwe plannen: C kan niet meedoen met B's plan en ziet het niet; andersom ook niet.
    const { id: bPlan } = await makePlan(await refresh(b));
    await expectError(joinPlan(c, bPlan), "forbidden");
    expect((await discoverPlans(c, {})).plans.some((p) => p.id === bPlan)).toBe(false);
    const { id: cPlan } = await makePlan(c);
    expect((await discoverPlans(b, {})).plans.some((p) => p.id === cPlan)).toBe(false);
    await expectError(joinPlan(b, cPlan), "forbidden");
    // Geblokkeerde ziet het profiel van de blokker niet.
    await expectError(getPublicProfile(c.id, b.id), "not_found");
  });
});

describe("10. Meldingen en beheerrechten", () => {
  it("melding komt bij moderatie; gewone gebruikers krijgen geen beheerrechten", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("Melder");
    const mod = await makeUser("Moderator");
    const { id } = await makePlan(a);
    await joinPlan(b, id);
    const msg = await postMessage(a, id, { clientId: randomUUID(), body: "ongepast bericht" });
    const rep = await createReport(b, { targetType: "message", targetId: msg.message.id, reason: "romantic", details: "Ongewenst" });
    expect(rep.status).toBe("open");

    // Gewone gebruiker: geen toegang, en kan zichzelf geen rol geven.
    await expectError(listReports(b, null), "forbidden");
    await updateProfile(b.id, { displayName: "Melder", adminRole: "admin", role: "admin" } as never);
    expect((await refresh(b)).adminRole).toBeNull();
    await expect(appPool.query("INSERT INTO admin_roles (user_id, role, granted_by) VALUES ($1, 'admin', 'hack')", [b.id]))
      .rejects.toThrow(/permission denied/);

    await owner.query("INSERT INTO admin_roles (user_id, role, granted_by) VALUES ($1, 'moderator', 'test')", [mod.id]);
    const m2 = await refresh(mod);
    const list = await listReports(m2, null);
    expect(list.map((r) => r.id)).toContain(rep.id);
    const detail = await getReport(m2, rep.id);
    expect(detail.evidence).toMatchObject({ body: "ongepast bericht" });
    expect(detail.target.userId).toBe(a.id);

    await actOnReport(m2, rep.id, { action: "restrict_user", note: "Eerste waarschuwing" });
    await actOnReport(m2, rep.id, { action: "resolve", note: "Afgehandeld" });
    const restrictedA = await refresh(a);
    expect(restrictedA.restricted).toBe(true);
    await expectError(postMessage(restrictedA, id, { clientId: randomUUID(), body: "x" }), "restricted");
    const log = await owner.query("SELECT action FROM admin_audit_log ORDER BY id");
    expect(log.rows.map((r) => r.action)).toEqual(expect.arrayContaining(["restrict_user", "resolve"]));
    // Melder krijgt statusupdate, de gemelde persoon ziet niet wie meldde.
    expect((await listNotifications(b.id)).some((n) => n.type === "report_update")).toBe(true);
    expect(JSON.stringify(await listNotifications(a.id))).not.toContain(b.id);
  });
});

describe("11. Export, accountverwijdering en bewaartermijnen", () => {
  it("export bevat eigen gegevens; verwijdering volgt het gedocumenteerde gedrag", async () => {
    const a = await makeUser("Organisator");
    const b = await makeUser("Deelnemer");
    const { id } = await makePlan(a);
    await joinPlan(b, id);
    await postMessage(a, id, { clientId: randomUUID(), body: "van A" });
    await postMessage(b, id, { clientId: randomUUID(), body: "van B" });
    const rep = await createReport(a, { targetType: "user", targetId: b.id, reason: "other" });

    const exp = await exportAccount(a);
    expect(exp.account.email).toBe(a.email);
    expect(exp.messages.map((m: { body: string }) => m.body)).toEqual(["van A"]);
    expect(exp.organizedPlans[0].meeting_point).toBe("Jachthaven Blauwestad, bij het informatiebord");

    await expectError(deleteAccount(a, "fout-wachtwoord"), "wrong_password");
    await deleteAccount(a, "een-lang-wachtwoord");
    const u = await owner.query("SELECT 1 FROM users WHERE id = $1", [a.id]);
    expect(u.rowCount).toBe(0);
    const plan = await owner.query("SELECT status, organizer_id FROM plans WHERE id = $1", [id]);
    expect(plan.rows[0]).toEqual({ status: "cancelled", organizer_id: null });
    expect((await listNotifications(b.id)).some((n) => n.type === "plan_cancelled")).toBe(true);
    const msgs = await owner.query("SELECT body FROM messages WHERE plan_id = $1", [id]);
    expect(msgs.rows.map((r) => r.body)).toEqual(["van B"]);
    const r = await owner.query("SELECT reporter_id FROM reports WHERE id = $1", [rep.id]);
    expect(r.rows[0].reporter_id).toBeNull();
    const sess = await owner.query("SELECT 1 FROM sessions WHERE user_id = $1", [a.id]);
    expect(sess.rowCount).toBe(0);
  });

  it("opruimtaak verwijdert chatinhoud na de termijn, wist bewijs en vraagt om feedback", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("B");
    const { id: old } = await makePlan(a);
    await joinPlan(b, old);
    const m = await postMessage(b, old, { clientId: randomUUID(), body: "oud" });
    const rep = await createReport(a, { targetType: "message", targetId: m.message.id, reason: "spam" });
    const { id: recent } = await makePlan(a);
    await joinPlan(b, recent);
    await postMessage(b, recent, { clientId: randomUUID(), body: "recent" });
    await movePlanToPast(old, 31);
    await movePlanToPast(recent, 1);
    await owner.query("UPDATE reports SET status = 'resolved', closed_at = now() - interval '200 days' WHERE id = $1", [rep.id]);

    const client = await owner.connect();
    let out: Record<string, number>;
    try {
      out = await runCleanup(client, { chatRetentionDays: 30, evidenceRetentionDays: 180 });
    } finally {
      client.release();
    }
    expect(out.messagesDeleted).toBe(1);
    expect(out.evidencePurged).toBe(1);
    expect(out.plansCompleted).toBe(2);
    const left = await owner.query("SELECT body FROM messages");
    expect(left.rows.map((r) => r.body)).toEqual(["recent"]);
    expect((await listNotifications(b.id)).filter((n) => n.type === "feedback_request")).toHaveLength(2);

    // Privéfeedback alleen na afloop en alleen voor deelnemers.
    await submitFeedback(b, recent, { attended: "yes", pleasant: "yes", wouldJoinAgain: "yes" });
    const { id: future } = await makePlan(a);
    await joinPlan(b, future);
    await expectError(submitFeedback(b, future, { attended: "yes" }), "not_finished");
    const c = await makeUser("C");
    await expectError(submitFeedback(c, recent, { attended: "yes" }), "forbidden");
  });
});

describe("Ontdekken: harde voorwaarden en filters", () => {
  it("bewaart een privéconcept zonder ontmoetingsplek en eist de plek vóór publicatie", async () => {
    const organizer = await makeUser("Conceptmaker");
    const other = await makeUser("AndereGebruiker");
    const { id, status } = await makePlan(organizer, {
      publish: false, meetingPoint: "  ", practicalInfo: "Ik draag een blauwe jas.",
    });
    expect(status).toBe("draft");
    expect((await getPlanForViewer(organizer, id)).meeting).toEqual({
      meetingPoint: "", practicalInfo: "Ik draag een blauwe jas.",
    });
    expect((await myPlans(organizer)).drafts.map((p) => p.id)).toContain(id);
    await expectError(getPlanForViewer(other, id), "not_found");
    expect((await discoverPlans(other, {})).plans.map((p) => p.id)).not.toContain(id);

    await updatePlan(organizer, id, planInput({ publish: false, meetingPoint: undefined, practicalInfo: "Bij het informatiebord." }));
    expect((await getPlanForViewer(organizer, id)).meeting?.practicalInfo).toBe("Bij het informatiebord.");
    await expectError(updatePlan(organizer, id, planInput({ publish: true, meetingPoint: "" })), "invalid_input");
    await expectError(makePlan(organizer, { publish: true, meetingPoint: undefined }), "invalid_input");
    expect((await getPlanForViewer(organizer, id)).status).toBe("draft");

    await updatePlan(organizer, id, planInput({ publish: true, meetingPoint: "Bij de ingang van het station" }));
    await expectError(updatePlan(organizer, id, planInput({ publish: false, meetingPoint: "" })), "bad_request");
    const published = await getPlanForViewer(organizer, id);
    expect(published.status).toBe("published");
    expect(published.meeting?.meetingPoint).toBe("Bij de ingang van het station");
  });

  it("toont geen concepten, verborgen, verlopen of verre plannen; filters werken", async () => {
    const a = await makeUser("Org");
    const v = await makeUser("Kijker", { place: "blauwestad" });
    const { id: ok } = await makePlan(a, { title: "Dichtbij koffie" });
    const { id: draft } = await makePlan(a, { publish: false });
    const { id: far } = await makePlan(a, { placeId: "groningen-stad", category: "walk" });
    const { id: hidden } = await makePlan(a);
    await owner.query("UPDATE plans SET hidden_at = now() WHERE id = $1", [hidden]);
    const ids = (await discoverPlans(v, { radiusKm: 25 })).plans.map((p) => p.id);
    expect(ids).toContain(ok);
    expect(ids).not.toContain(draft);
    expect(ids).not.toContain(hidden);
    expect(ids).not.toContain(far); // Groningen-stad ligt ruim 30 km van Blauwestad
    expect((await discoverPlans(v, { radiusKm: null })).plans.map((p) => p.id)).toContain(far);
    expect((await discoverPlans(v, { radiusKm: null, category: "walk" })).plans.map((p) => p.id)).toEqual([far]);
    expect((await discoverPlans(v, { when: "date", date: futureDate(3) })).plans.length).toBeGreaterThan(0);
    expect((await discoverPlans(v, { when: "date", date: futureDate(20) })).plans).toHaveLength(0);
    await expectError(getPlanForViewer(v, draft), "not_found");
    await expectError(getPlanForViewer(v, hidden), "not_found");
  });
});

describe("Realtime-events na COMMIT", () => {
  it("een luisteraar die bij het event de database leest, ziet de vastgelegde uitschrijving", async () => {
    const { subscribePlan } = await import("@/server/realtime");
    const a = await makeUser("Org");
    const b = await makeUser("B");
    const { id } = await makePlan(a);
    await joinPlan(b, id);
    const seen: boolean[] = [];
    const done = new Promise<void>((resolve) => {
      const off = subscribePlan(id, async (e) => {
        if (e.type !== "membership") return;
        seen.push((await readAccess(b.id, id)).read);
        off();
        resolve();
      });
    });
    await leavePlan(b, id);
    await done;
    expect(seen).toEqual([false]);
  });

  it("bij een mislukte transactie wordt geen event verstuurd", async () => {
    const { subscribePlan } = await import("@/server/realtime");
    const a = await makeUser("Org");
    const { id } = await makePlan(a, { capacity: 2 });
    const b = await makeUser("B");
    const c = await makeUser("C");
    await joinPlan(b, id);
    let events = 0;
    const off = subscribePlan(id, (event) => { if(event.type!=="resync")events++; });
    await expectError(joinPlan(c, id), "plan_full");
    await new Promise((r) => setTimeout(r, 50));
    off();
    expect(events).toBe(0);
  });
});

describe("Herstel na de functionele controle", () => {
  it("gelijktijdige registratie geeft één account en een bruikbare duplicaatmelding", async () => {
    const email = `dubbel-${randomUUID()}@test.frendie.eu`;
    const results = await Promise.allSettled([
      register({ email, password: "een-lang-wachtwoord" }),
      register({ email: ` ${email.toUpperCase()} `, password: "een-lang-wachtwoord" }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason.code).toBe("email_taken");
    expect((await owner.query("SELECT id FROM users WHERE email = $1", [email])).rowCount).toBe(1);
  });

  it("wachtwoordherstel trekt alle oude sessies en andere herstellinks in", async () => {
    const u = await makeUser("Herstel");
    await requestPasswordReset(u.email);
    await requestPasswordReset(u.email);
    const { rows } = await owner.query("SELECT body FROM dev_outbox WHERE to_email = $1 AND subject LIKE 'Nieuw wachtwoord%' ORDER BY id", [u.email]);
    const tokens = rows.map((r) => /token=([\w-]+)/.exec(r.body)![1]);
    const replacement = await resetPassword(tokens[1], "een-nieuw-wachtwoord");
    expect(await getSessionUser(u.token)).toBeNull();
    expect((await getSessionUser(replacement.token))?.id).toBe(u.id);
    await expectError(resetPassword(tokens[0], "nog-een-wachtwoord"), "token_invalid");
    await expectError(login({ email: u.email, password: "een-lang-wachtwoord" }), "invalid_credentials");
    expect((await login({ email: u.email, password: "een-nieuw-wachtwoord" })).userId).toBe(u.id);
  });

  it("twee gelijktijdige herstellinks kunnen het wachtwoord maar één keer wijzigen", async () => {
    const u = await makeUser("HerstelRace");
    await requestPasswordReset(u.email);
    await requestPasswordReset(u.email);
    const { rows } = await owner.query("SELECT body FROM dev_outbox WHERE to_email = $1 AND subject LIKE 'Nieuw wachtwoord%' ORDER BY id", [u.email]);
    const tokens = rows.map((r) => /token=([\w-]+)/.exec(r.body)![1]);
    const results = await Promise.allSettled(tokens.map((token, i) => resetPassword(token, `nieuw-wachtwoord-${i}`)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((results.find((r) => r.status === "rejected") as PromiseRejectedResult).reason.code).toBe("token_invalid");
  });

  it("een bedrag is verplicht bij vaste kosten en onvoltooide profielen kunnen niet meedoen", async () => {
    const a = await makeUser("Org");
    for (const costAmount of [undefined, null, "", "   "]) {
      await expectError(makePlan(a, { costType: "amount", costAmount }), "bad_request");
    }
    const { id } = await makePlan(a, { costType: "amount", costAmount: "12,50" });
    expect((await getPlanForViewer(a, id)).costAmountCents).toBe(1250);
    const unfinished = await makeUser("Onvoltooid", { onboard: false });
    expect((await getPlanForViewer(unfinished, id)).viewer).toMatchObject({ canJoin: false, joinBlockedReason: "Maak eerst je profiel af voordat je meedoet." });
    await expectError(joinPlan(unfinished, id), "not_onboarded");
    await expectError(getPublicProfile(a.id, "ongeldig-profiel"), "not_found");
  });

  it("chat haalt na reconnect meer dan honderd berichten op zonder gaten of duplicaten", async () => {
    const a = await makeUser("Org");
    const b = await makeUser("Lezer");
    const { id } = await makePlan(a);
    await joinPlan(b, id);
    await owner.query(
      "INSERT INTO messages (plan_id, sender_id, client_id, body) SELECT $1, $2, gen_random_uuid(), 'Bericht ' || n FROM generate_series(1, 205) n",
      [id, a.id],
    );
    const first = await listMessages(b, id, { afterId: 0, limit: 100 });
    expect(first.messages).toHaveLength(100);
    expect(first.hasMore).toBe(true);
    const second = await listMessages(b, id, { afterId: first.messages.at(-1)!.id, limit: 100 });
    expect(second.messages).toHaveLength(100);
    expect(second.hasMore).toBe(true);
    const third = await listMessages(b, id, { afterId: second.messages.at(-1)!.id, limit: 100 });
    expect(third.messages).toHaveLength(5);
    expect(third.hasMore).toBe(false);
    const messages = [...first.messages, ...second.messages, ...third.messages];
    expect(new Set(messages.map((m) => m.id)).size).toBe(205);
    expect(messages.map((m) => m.body)).toEqual(Array.from({ length: 205 }, (_, i) => `Bericht ${i + 1}`));
    const latest = await listMessages(b, id);
    expect(latest.messages).toHaveLength(100);
    expect(latest.messages[0].body).toBe("Bericht 106");
    expect(latest.hasMoreOlder).toBe(true);
    const older = await listMessages(b, id, { beforeId: latest.messages[0].id });
    expect(older.messages[0].body).toBe("Bericht 6");
    expect(older.messages.at(-1)?.body).toBe("Bericht 105");
    expect(older.hasMoreOlder).toBe(true);
    const oldest = await listMessages(b, id, { beforeId: older.messages[0].id });
    expect(oldest.messages.map((m) => m.body)).toEqual(["Bericht 1", "Bericht 2", "Bericht 3", "Bericht 4", "Bericht 5"]);
    expect(oldest.hasMoreOlder).toBe(false);
    await expectError(listMessages(b, id, { afterId: Infinity }), "invalid_input");
    await expectError(listMessages(b, id, { afterId: 1.5 }), "invalid_input");
    await expectError(listMessages(b, id, { afterId: 1, beforeId: 10 }), "invalid_input");
  });
});
