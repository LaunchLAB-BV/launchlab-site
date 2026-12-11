/**
 * Reproduceerbare demodata. ALLEEN voor een herkenbare demo-omgeving (DEMO_MODE=true).
 * Alle accounts en plannen krijgen is_demo = true en zijn buiten demomodus onzichtbaar.
 * Datums zijn relatief aan het moment van seeden, zodat de demo bruikbaar blijft.
 * Opnieuw draaien vervangt alle bestaande demodata.
 */
import pg from "pg";
import { hashPassword } from "../src/server/services/auth";
import { zonedToUtcIso, dayKey } from "../src/lib/format";

const TZ = "Europe/Amsterdam";
export const DEMO_PASSWORD = "frendie-demo-2026";

const people = [
  { key: "anna", name: "Anna", place: "blauwestad", bio: "Graag buiten aan het meer, liefst met koffie na afloop.", interests: ["nature", "coffee", "photography"], genres: ["indie", "folk"] },
  { key: "bram", name: "Bram", place: "groningen-stad", bio: "Bordspellen-fanaat en af en toe een concert.", interests: ["boardgames", "livemusic", "tech"], genres: ["rock", "metal"] },
  { key: "chantal", name: "Chantal", place: "blauwestad", bio: "Net verhuisd naar Blauwestad, op zoek naar leuke mensen om dingen mee te doen.", interests: ["art", "history", "reading"], genres: ["jazz", "klassiek"] },
  { key: "daan", name: "Daan", place: "winschoten", bio: "Fietst graag, eet nog liever.", interests: ["cycling", "food", "sports"], genres: ["pop"] },
  { key: "esra", name: "Esra", place: "groningen-stad", bio: "Fotografie, musea en goede lunchplekken.", interests: ["photography", "art", "food"], genres: ["soul", "hiphop"] },
  { key: "femke", name: "Femke", place: "scheemda", bio: "Wandelen met de hond en spelletjesavonden.", interests: ["dogs", "nature", "boardgames"], genres: ["nederlandstalig"] },
  { key: "gijs", name: "Gijs", place: "winschoten", bio: "Jazz, film en lange gesprekken.", interests: ["livemusic", "film", "theatre"], genres: ["jazz", "blues"] },
  { key: "hanna", name: "Hanna", place: "veendam", bio: "Taal-liefhebber, oefent graag Nederlands én Duits.", interests: ["languages", "reading", "coffee"], genres: ["pop", "indie"] },
  { key: "ivo", name: "Ivo", place: "hoogezand", bio: "Hardloper die ook van koken houdt.", interests: ["running", "cooking", "sports"], genres: ["elektronisch"] },
  { key: "jasmijn", name: "Jasmijn", place: "blauwestad", bio: "Creatief: tekenen, haken, tuinieren.", interests: ["crafts", "gardening", "art"], genres: ["folk"] },
];

type SeedPlan = {
  org: string; title: string; desc: string; category: string; tags: string[]; dayOffset: number; start: string; end: string;
  place: string; area?: string; meeting: string; capacity: number; cost: "free" | "own" | "amount"; amount?: number;
  energy: "calm" | "medium" | "active"; members: string[]; messages?: [string, string][];
};

const plans: SeedPlan[] = [
  { org: "anna", title: "Koffie en een rondje Oldambtmeer", desc: "Rustig koffie drinken en daarna een klein rondje langs het water. Ideaal als je nieuw bent in de buurt.", category: "coffee", tags: ["coffee", "nature"], dayOffset: 1, start: "10:30", end: "12:00", place: "blauwestad", area: "Jachthaven", meeting: "Bij de jachthaven van Blauwestad, naast het informatiebord", capacity: 4, cost: "own", energy: "calm", members: ["chantal"], messages: [["anna", "Leuk dat je meedoet Chantal! Ik draag een gele jas 🙂"], ["chantal", "Top, tot morgen!"]] },
  { org: "bram", title: "Spelletjesavond: Catan & Codenames", desc: "Ik neem een paar spellen mee. Beginners zijn welkom, ik leg alles uit.", category: "boardgames", tags: ["boardgames"], dayOffset: 2, start: "19:30", end: "22:30", place: "groningen-stad", area: "Centrum", meeting: "Forum Groningen, begane grond bij de trappen", capacity: 5, cost: "free", energy: "calm", members: ["femke", "ivo"] },
  { org: "gijs", title: "Jazzavond in het centrum", desc: "Live jazz in een café. We zoeken samen een tafeltje en luisteren mee.", category: "concert", tags: ["livemusic", "jazz"], dayOffset: 3, start: "20:30", end: "23:00", place: "winschoten", area: "Centrum", meeting: "Marktplein Winschoten, bij het stadhuis", capacity: 4, cost: "amount", amount: 8, energy: "medium", members: ["chantal", "anna", "jasmijn"] },
  { org: "daan", title: "Fietstocht rond het Oldambtmeer", desc: "Ongeveer 30 km in een rustig tempo, met een stop voor koffie en appeltaart.", category: "cycling", tags: ["cycling", "nature"], dayOffset: 4, start: "10:00", end: "13:30", place: "winschoten", meeting: "Station Winschoten, fietsenstalling voorzijde", capacity: 6, cost: "own", energy: "active", members: [] },
  { org: "esra", title: "Samen naar het Groninger Museum", desc: "Samen de tentoonstelling bekijken. Daarna eventueel een kop thee.", category: "museum", tags: ["art", "history"], dayOffset: 5, start: "13:00", end: "15:30", place: "groningen-stad", meeting: "Hoofdingang Groninger Museum (tegenover het station)", capacity: 3, cost: "amount", amount: 18, energy: "calm", members: ["chantal"] },
  { org: "femke", title: "Hondenwandeling langs de Westerwoldse Aa", desc: "Met of zonder hond welkom! Een wandeling van ruim een uur.", category: "walk", tags: ["dogs", "nature"], dayOffset: 2, start: "09:30", end: "11:00", place: "bellingwolde", meeting: "Parkeerplaats bij de kerk in Bellingwolde", capacity: 5, cost: "free", energy: "medium", members: ["anna"] },
  { org: "ivo", title: "Samen lunchen op de Vismarkt", desc: "Een broodje of een kom soep van de markt en kletsen in de zon (of onder de luifel).", category: "food", tags: ["food", "cooking"], dayOffset: 6, start: "12:30", end: "13:30", place: "groningen-stad", area: "Vismarkt", meeting: "Vismarkt, bij de ingang van de Korenbeurs", capacity: 4, cost: "own", energy: "calm", members: ["esra"] },
  { org: "hanna", title: "Taalcafé: Nederlands oefenen", desc: "Ontspannen kletsen in het Nederlands. Alle niveaus welkom, geen huiswerk!", category: "coffee", tags: ["languages", "coffee"], dayOffset: 7, start: "15:00", end: "16:30", place: "veendam", meeting: "Bibliotheek Veendam, leestafel bij de ingang", capacity: 6, cost: "own", energy: "calm", members: [] },
  { org: "jasmijn", title: "Schetsen aan het Oldambtmeer", desc: "Neem een schetsboek mee. We tekenen een uurtje en delen daarna wat we gemaakt hebben.", category: "creative", tags: ["art", "crafts", "nature"], dayOffset: 8, start: "14:00", end: "16:00", place: "blauwestad", meeting: "Het strandje bij de boulevard, bij de picknicktafels", capacity: 4, cost: "free", energy: "calm", members: [] },
  { org: "bram", title: "Indie-concert in Vera", desc: "Kaartje zelf regelen; we spreken vooraf af voor een drankje.", category: "concert", tags: ["livemusic", "indie", "rock"], dayOffset: 10, start: "20:00", end: "23:30", place: "groningen-stad", meeting: "Voor de ingang van Vera, Oosterstraat", capacity: 4, cost: "amount", amount: 22, energy: "medium", members: ["gijs", "ivo", "esra"] },
  { org: "anna", title: "Fotowandeling bij zonsondergang", desc: "Een korte wandeling langs de dijk; telefoon of camera, maakt niet uit.", category: "walk", tags: ["photography", "nature"], dayOffset: 3, start: "16:00", end: "17:30", place: "finsterwolde", meeting: "Parkeerplaats aan de dijk bij Finsterwolde", capacity: 2, cost: "free", energy: "medium", members: [] },
  { org: "daan", title: "Badminton voor beginners", desc: "Ik heb rackets over. Gewoon lekker bewegen, niemand is hier goed in.", category: "sport", tags: ["sports"], dayOffset: 9, start: "19:00", end: "20:30", place: "winschoten", meeting: "Hoofdingang van de sporthal", capacity: 4, cost: "amount", amount: 5, energy: "active", members: ["ivo"] },
  { org: "gijs", title: "Filmavond in het filmhuis", desc: "We kijken een oude klassieker en praten na met een drankje.", category: "film", tags: ["film"], dayOffset: 12, start: "19:45", end: "22:30", place: "groningen-stad", meeting: "Foyer van het filmhuis", capacity: 5, cost: "amount", amount: 11, energy: "calm", members: [] },
  { org: "esra", title: "Brunch en boekenruil", desc: "Neem een boek mee dat je uit hebt en ruil met de anderen.", category: "food", tags: ["reading", "food"], dayOffset: 13, start: "11:00", end: "13:00", place: "delfzijl", area: "Boulevard", meeting: "Bij de boulevard van Delfzijl, naast het strandpaviljoen", capacity: 6, cost: "own", energy: "calm", members: ["hanna"] },
  { org: "jasmijn", title: "Helpen in de buurtmoestuin", desc: "Een ochtendje helpen in de moestuin. Handschoenen zijn er.", category: "other", tags: ["gardening", "nature"], dayOffset: 11, start: "09:30", end: "12:00", place: "scheemda", meeting: "Hek van de buurtmoestuin", capacity: 4, cost: "free", energy: "active", members: ["femke"] },
];

function addDays(key: string, n: number) {
  const d = new Date(key + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function main() {
  if (process.env.DEMO_MODE !== "true") throw new Error("Weiger te seeden: zet DEMO_MODE=true (alleen voor een demo-omgeving).");
  const client = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
  await client.connect();
  const hash = await hashPassword(DEMO_PASSWORD);
  const today = dayKey(new Date(), TZ);
  try {
    await client.query("BEGIN");
    // Find demo circles before deleting their source plans/accounts: those FKs use SET NULL.
    // Follow-up circles and plans belong to the same disposable demo scenario.
    const demoCircles=(await client.query(`WITH RECURSIVE demo_circle_ids(id) AS (
      SELECT c.id FROM circles c WHERE
        EXISTS(SELECT 1 FROM plans p WHERE p.id=c.source_plan_id AND (p.is_demo OR EXISTS(SELECT 1 FROM users u WHERE u.id=p.organizer_id AND u.is_demo)))
        OR EXISTS(SELECT 1 FROM users u WHERE u.id=c.created_by AND u.is_demo)
      UNION
      SELECT c.id FROM circles c JOIN plans p ON p.id=c.source_plan_id JOIN demo_circle_ids d ON d.id=p.circle_id
    ) SELECT id FROM demo_circle_ids`)).rows.map(r=>r.id as string);
    await client.query("DELETE FROM plans WHERE circle_id=ANY($1::uuid[])",[demoCircles]);
    await client.query("DELETE FROM circles WHERE id=ANY($1::uuid[])",[demoCircles]);
    await client.query("DELETE FROM plans WHERE is_demo OR organizer_id IN(SELECT id FROM users WHERE is_demo)");
    await client.query("DELETE FROM users WHERE is_demo");
    const ids: Record<string, string> = {};
    for (const p of people) {
      const { rows } = await client.query(
        "INSERT INTO users (email, password_hash, email_verified_at, is_demo) VALUES ($1, $2, now(), true) RETURNING id",
        [`${p.key}@demo.frendie.eu`, hash]);
      ids[p.key] = rows[0].id;
      await client.query(
        `INSERT INTO profiles (user_id, display_name, place_id, bio, interests, music_genres, age_confirmed_at, onboarding_completed_at)
         VALUES ($1,$2,$3,$4,$5,$6, now(), now())`,
        [rows[0].id, p.name, p.place, p.bio, p.interests, p.genres]);
      await client.query("INSERT INTO preferences (user_id, group_size, availability) VALUES ($1, 'any', '{}')", [rows[0].id]);
    }
    // Demo-moderator
    const { rows: mod } = await client.query(
      "INSERT INTO users (email, password_hash, email_verified_at, is_demo) VALUES ('beheer@demo.frendie.eu', $1, now(), true) RETURNING id", [hash]);
    await client.query(
      "INSERT INTO profiles (user_id, display_name, place_id, age_confirmed_at, onboarding_completed_at) VALUES ($1, 'Frendie-team', 'blauwestad', now(), now())", [mod[0].id]);
    await client.query("INSERT INTO admin_roles (user_id, role, granted_by) VALUES ($1, 'admin', 'seed')", [mod[0].id]);

    for (const p of plans) {
      const date = addDays(today, p.dayOffset);
      const { rows } = await client.query(
        `INSERT INTO plans (organizer_id, title, description, category, tags, starts_at, ends_at, timezone, place_id, area_label,
                            capacity, cost_type, cost_amount_cents, energy_level, status, is_demo, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'published',true, now()) RETURNING id`,
        [ids[p.org], p.title, p.desc, p.category, p.tags, zonedToUtcIso(date, p.start, TZ), zonedToUtcIso(date, p.end, TZ), TZ,
          p.place, p.area ?? null, p.capacity, p.cost, p.cost === "amount" ? Math.round((p.amount ?? 0) * 100) : null, p.energy]);
      const planId = rows[0].id;
      await client.query("INSERT INTO plan_meeting_details (plan_id, meeting_point) VALUES ($1, $2)", [planId, p.meeting]);
      await client.query("INSERT INTO participations (plan_id, user_id, status, role) VALUES ($1, $2, 'active', 'organizer')", [planId, ids[p.org]]);
      for (const m of p.members) {
        await client.query("INSERT INTO participations (plan_id, user_id, status, role) VALUES ($1, $2, 'active', 'participant')", [planId, ids[m]]);
      }
      for (const [who, body] of p.messages ?? []) {
        await client.query("INSERT INTO messages (plan_id, sender_id, client_id, body) VALUES ($1, $2, gen_random_uuid(), $3)", [planId, ids[who], body]);
      }
      if(p.category==="coffee"&&p.capacity<=5){await client.query("UPDATE plans SET first_timer_friendly=true,host_commitment=true,welcome_text=$2 WHERE id=$1",[planId,"Ik ontvang iedereen persoonlijk. We beginnen met namen en een kop koffie; daarna kiezen we samen ons rondje."]);}
    }
    // Fictieve scenario's voor beschikbaarheid, terugblik en besloten vervolgkringen.
    await client.query("INSERT INTO availability_profiles(user_id,weekly,date_slots) VALUES($1,$2,'[]')",[ids.chantal,JSON.stringify([{weekday:3,startTime:"09:00",endTime:"18:00"},{weekday:6,startTime:"10:00",endTime:"17:00"}])]);
    for(const [index,title] of ["Onze eerste koffietafel (demo)","Wandeling aan het meer (demo)"].entries()){
      const past=await client.query(`INSERT INTO plans(organizer_id,title,description,category,tags,starts_at,ends_at,timezone,place_id,capacity,cost_type,energy_level,status,is_demo,published_at)
       VALUES($1,$2,'Fictief afgelopen plan om de terugblik en vervolgkring uit te proberen.','coffee','{coffee}',now()-make_interval(days=>$3)-interval '2 hours',now()-make_interval(days=>$3),'Europe/Amsterdam','blauwestad',4,'free','calm','completed',true,now()) RETURNING id`,[ids.chantal,title,index?1:7]);
      const pid=past.rows[0].id;
      await client.query("INSERT INTO plan_meeting_details(plan_id,meeting_point) VALUES($1,'Openbare koffietafel bij het informatiebord (demo)')",[pid]);
      for(const who of ["chantal","anna","femke"]){await client.query("INSERT INTO participations(plan_id,user_id,status,role) VALUES($1,$2,'active',$3)",[pid,ids[who],who==="chantal"?"organizer":"participant"]);if(index===0||who!=="chantal"){await client.query("INSERT INTO plan_reconnections(plan_id,user_id,attended,wants_again) VALUES($1,$2,true,true)",[pid,ids[who]]);await client.query("INSERT INTO feedback(plan_id,user_id,attended,would_join_again) VALUES($1,$2,'yes','yes')",[pid,ids[who]]);}}
      if(index===0){await client.query("SELECT set_config('app.user_id',$1,true)",[ids.chantal]);await client.query("SELECT * FROM reconcile_plan_circle($1)",[pid]);await client.query("UPDATE circles SET name='De koffietafel (demo)' WHERE source_plan_id=$1",[pid]);}
    }
    await client.query("COMMIT");
    console.log(`Demo geseed: ${people.length+1} profielen, ${plans.length+2} plannen (${plans.length} gepubliceerd, 2 afgerond), 1 kring.`);
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    await client.end();
  }
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
