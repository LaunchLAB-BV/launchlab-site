"""
Browser-e2e voor Frendie (Playwright + Chrome), tegen een draaiende productiebuild.
Controleert de eerste gebruikersreis en de belangrijkste acceptatiecriteria met echte browsersessies.

Gebruik:  bash tests/e2e/run.sh   (bouwt, start server op :3100 tegen frendie_test, draait dit script)
Uitvoer:  per controle GESLAAGD/MISLUKT + screenshots in tests/e2e/screenshots/
"""
import json, os, re, subprocess, sys, time, uuid
from playwright.sync_api import sync_playwright, expect, Page, BrowserContext

BASE = os.environ.get("E2E_BASE", "http://localhost:3100")
SHOTS = os.path.join(os.path.dirname(__file__), "screenshots")
os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get("CHROME_PATH", "/usr/bin/google-chrome")
PW = "een-lang-wachtwoord-123"
RUN = uuid.uuid4().hex[:6]
results: list[tuple[str, bool, str]] = []
_pages: list = []
expect.set_options(timeout=10000)


def database_query(sql, params=None):
    """Use pg from the project; never put a credential-bearing URL in argv."""
    code = """
import pg from 'pg';
const chunks=[];for await(const chunk of process.stdin)chunks.push(chunk);
const {sql,params}=JSON.parse(Buffer.concat(chunks).toString());
const db=new pg.Client({connectionString:process.env.MIGRATION_DATABASE_URL});
try{await db.connect();const result=await db.query(sql,params);console.log(JSON.stringify(result.rows));}
finally{await db.end();}
"""
    result = subprocess.run(["node", "--input-type=module", "-e", code],
                            input=json.dumps({"sql": sql, "params": params or []}),
                            capture_output=True, text=True, check=True,
                            cwd=os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
    return json.loads(result.stdout)


def check(name: str, fn):
    try:
        detail = fn() or ""
        results.append((name, True, str(detail)))
        print(f"  GESLAAGD  {name} {detail}")
    except Exception as e:  # noqa: BLE001
        try:
            for i, pg in enumerate(_pages):
                pg.screenshot(path=os.path.join(SHOTS, f"fail-{len(results)}-{i}.png"))
        except Exception:  # noqa: BLE001
            pass
        msg = " | ".join(l.strip() for l in str(e).splitlines()[:4] if l.strip())[:400]
        results.append((name, False, msg))
        print(f"  MISLUKT   {name}: {msg}")


def shot(page: Page, name: str, full=True):
    page.screenshot(path=os.path.join(SHOTS, f"{name}.png"), full_page=full)


def no_overflow(page: Page, label: str):
    sw, iw = page.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    assert sw <= iw, f"horizontale overflow op {label}: {sw} > {iw}"


def outbox_link(page: Page, email: str, kind="verifieer") -> str:
    for _ in range(20):
        r = page.request.get(f"{BASE}/api/dev/outbox?to={email}")
        mails = r.json().get("mails", [])
        for m in mails:
            mm = re.search(r"(https?://\S+/" + kind + r"\?token=[\w-]+)", m["body"])
            if mm:
                return mm.group(1)
        time.sleep(0.3)
    raise AssertionError(f"geen {kind}-mail voor {email}")


def register_and_onboard(page: Page, name: str, place="Blauwestad", verify=True) -> str:
    email = f"{name.lower()}-{RUN}@e2e.frendie.eu"
    page.goto(f"{BASE}/registreren")
    page.wait_for_load_state("networkidle")
    page.get_by_label("E-mailadres").fill(email)
    page.get_by_label("Wachtwoord", exact=False).first.fill(PW)
    page.get_by_role("button", name="Account aanmaken").click()
    page.wait_for_url("**/onboarding")
    page.get_by_label("Hoe mogen anderen je noemen?").fill(name)
    page.get_by_text("Ik ben 18 jaar of ouder").click()
    page.get_by_role("button", name="Volgende").click()
    page.get_by_label("Plaats", exact=True).select_option(label=place)
    page.get_by_role("button", name="Volgende").click()
    page.get_by_text("livemuziek", exact=True).click()
    page.get_by_text("koffie", exact=True).click()
    page.get_by_role("button", name="Volgende").click()
    page.get_by_role("button", name="Volgende").click()
    page.get_by_role("button", name="Naar de plannen").click()
    page.wait_for_url("**/voor-jou**")
    if verify:
        link = outbox_link(page, email).replace("http://localhost:3100", BASE)
        page.goto(link)
        page.get_by_role("button", name="Bevestig mijn e-mailadres").click()
        expect(page.get_by_text("Je e-mailadres is bevestigd")).to_be_visible()
    return email


def login(page: Page, email: str, return_to: str | None = None):
    # Met return_to blijven we op de door de app gemaakte login-URL; zo testen we de echte terugkeerroute.
    if return_to is None:
        page.goto(f"{BASE}/inloggen")
    page.get_by_label("E-mailadres").fill(email)
    page.get_by_label("Wachtwoord").fill(PW)
    page.get_by_role("button", name="Inloggen").click()
    page.wait_for_url(f"{BASE}{return_to or '/voor-jou'}")


def logout(page: Page):
    page.goto(f"{BASE}/profiel")
    page.get_by_role("button", name="Uitloggen").first.click()
    page.wait_for_url("**/inloggen")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox", *json.loads(os.environ.get("CHROME_EXTRA_ARGS", "[]"))])
        mobile = dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2, locale="nl-NL", timezone_id="Europe/Amsterdam")
        desktop = dict(viewport={"width": 1280, "height": 860}, locale="nl-NL", timezone_id="Europe/Amsterdam")
        ctxA: BrowserContext = browser.new_context(**mobile)
        ctxB: BrowserContext = browser.new_context(**desktop)
        ctxC: BrowserContext = browser.new_context(**mobile)
        A, B, C = ctxA.new_page(), ctxB.new_page(), ctxC.new_page()
        _pages.extend([A, B, C])
        state: dict = {}

        print("Eerste gebruikersreis")

        def welcome():
            A.goto(BASE + "/")
            expect(A.get_by_role("heading", name=re.compile("Leuke plannen"))).to_be_visible()
            no_overflow(A, "welkom (mobiel)")
            shot(A, "01-welkom-mobiel")
        check("Welkomstpagina rendert op mobiel zonder overflow", welcome)

        def a_registers():
            state["a"] = register_and_onboard(A, f"Anouk")
            shot(A, "02-ontdekken-leeg-mobiel")
        check("A registreert, doorloopt onboarding en bevestigt e-mail", a_registers)

        def empty_feed():
            A.goto(f"{BASE}/ontdekken")
            expect(A.get_by_role("heading", name="De leukste plannen beginnen bij jou", exact=True)).to_be_visible()
            expect(A.get_by_role("link", name="Maak zelf een plan", exact=True).first).to_be_visible()
        check("12a. Lege feed toont bruikbare vervolgstap", empty_feed)

        def a_creates_plan():
            A.goto(f"{BASE}/plannen/nieuw")
            A.wait_for_load_state("networkidle")
            A.get_by_label("Titel").fill(f"Koffie en een rondje haven {RUN}")
            A.get_by_label("Soort activiteit").select_option("coffee")
            A.get_by_label("Omschrijving").fill("Rustig koffie drinken en daarna een klein rondje langs het water.")
            A.locator("summary").filter(has_text="Interesses toevoegen").click()
            A.get_by_text("koffie", exact=True).click()
            expect(A.get_by_role("checkbox", name="koffie", exact=True)).to_be_checked()
            A.get_by_label("Plaats", exact=True).select_option(label="Blauwestad")
            A.get_by_label("Exacte ontmoetingsplek").fill("Jachthaven Blauwestad, bij de fietsenstalling")
            A.get_by_label("Eén persoon minder").click()
            A.get_by_label("Eén persoon minder").click()  # 4 -> 2 (organisator + 1)
            no_overflow(A, "plan maken (mobiel)")
            shot(A, "03-plan-maken-mobiel")
            A.get_by_role("button", name="Plan publiceren").click()
            A.wait_for_url(re.compile(r"/plannen/[0-9a-f-]{36}\?nieuw=1"))
            state["plan"] = re.search(r"/plannen/([0-9a-f-]{36})", A.url).group(1)
            expect(A.get_by_text("Je plan staat online!")).to_be_visible()
            expect(A.get_by_text("Jachthaven Blauwestad, bij de fietsenstalling")).to_be_visible()
            shot(A, "04-plan-detail-organisator-mobiel")
            return state["plan"]
        check("A publiceert een plan (capaciteit 2)", a_creates_plan)

        def b_registers_and_joins():
            state["b"] = register_and_onboard(B, "Bas")
            B.goto(f"{BASE}/ontdekken")
            card = B.get_by_role("link", name=re.compile(f"Koffie en een rondje haven {RUN}"))
            expect(card).to_be_visible()
            expect(card.locator("xpath=ancestor::article").get_by_text("Past bij je interesse in koffie", exact=True)).to_be_visible()
            shot(B, "05-ontdekken-desktop")
            card.click()
            expect(B.get_by_text("De exacte openbare ontmoetingsplek zie je zodra je meedoet")).to_be_visible()
            join = B.get_by_role("button", name="Ik doe mee")
            join.dblclick()  # dubbelklik mag geen dubbele deelname geven
            expect(B.get_by_text("Je doet mee!")).to_be_visible()
            expect(B.get_by_text("Jachthaven Blauwestad, bij de fietsenstalling")).to_be_visible()
            shot(B, "06-plan-detail-deelnemer-desktop")
            B.goto(f"{BASE}/mijn-plannen")
            expect(B.get_by_role("link", name=re.compile(f"Koffie en een rondje haven {RUN}"))).to_be_visible()
        check("B registreert apart, vindt het plan, doet mee en ziet het onder Mijn plannen", b_registers_and_joins)

        def double_click_db():
            rows = database_query("SELECT count(*)::int AS n FROM participations WHERE plan_id=$1", [state["plan"]])
            assert rows[0]["n"] == 2, f"verwacht 2 deelnames, kreeg {rows[0]['n']}"
            return "(2 deelnames in database)"
        check("5. Dubbelklik op ‘Ik doe mee’ gaf geen dubbele deelname", double_click_db)

        def chat_realtime():
            A.goto(f"{BASE}/plannen/{state['plan']}/chat")
            expect(A.get_by_text("Live verbonden")).to_be_visible()
            B.goto(f"{BASE}/plannen/{state['plan']}/chat")
            expect(B.get_by_text("Live verbonden")).to_be_visible()
            B.get_by_label("Bericht", exact=True).fill("Hoi Anouk! Ik herken je aan je gele jas?")
            B.get_by_role("button", name="Stuur").click()
            expect(A.get_by_text("Hoi Anouk! Ik herken je aan je gele jas?")).to_be_visible()  # realtime, zonder herladen
            A.get_by_label("Bericht", exact=True).fill("Klopt, tot zaterdag!")
            A.keyboard.press("Enter")
            expect(B.get_by_text("Klopt, tot zaterdag!")).to_be_visible()
            no_overflow(A, "chat (mobiel)")
            shot(A, "07-chat-mobiel", full=False)
            shot(B, "08-chat-desktop", full=False)
        check("Beide gebruikers wisselen realtime berichten uit in de planchat", chat_realtime)

        def chat_focus_catchup():
            # Alleen dit extra tabblad mist de live-signalen. De normale A/B-SSE-test hierboven blijft echt.
            pg = ctxA.new_page()
            pg.add_init_script("""
                window.__frendieSilentStream = false;
                window.EventSource = class extends EventTarget {
                    constructor() {
                        super();
                        this.readyState = 1;
                        window.__frendieSilentStream = true;
                    }
                    close() { this.readyState = 2; }
                };
            """)
            try:
                pg.goto(f"{BASE}/plannen/{state['plan']}/chat")
                expect(pg.get_by_label("Bericht", exact=True)).to_be_visible()
                pg.wait_for_function("window.__frendieSilentStream === true")
                pg.bring_to_front()
                text = f"Gemist bericht tijdens achtergrondgebruik {RUN}"
                response = B.request.post(f"{BASE}/api/plans/{state['plan']}/messages",
                                          headers={"Origin": BASE},
                                          data={"clientId": str(uuid.uuid4()), "body": text})
                assert response.ok, f"chatbericht plaatsen gaf {response.status}"
                expect(pg.get_by_text(text, exact=True)).to_have_count(0)
                with pg.expect_response(lambda r: f"/api/plans/{state['plan']}/messages?after=" in r.url) as synced:
                    pg.evaluate("window.dispatchEvent(new Event('focus'))")
                assert synced.value.ok, f"catch-up gaf {synced.value.status}"
                expect(pg.get_by_text(text, exact=True)).to_be_visible()
                no_overflow(pg, "chat na focusherstel (mobiel)")
                return "(gemist SSE-signaal; echte API-catch-up bij focus, zonder paginaherlading)"
            finally:
                pg.close()
        check("Chat haalt een gemist bericht op zodra het tabblad opnieuw focus krijgt", chat_focus_catchup)

        def persistence():
            B.reload()
            expect(B.get_by_text("Klopt, tot zaterdag!")).to_be_visible()
            logout(B)
            B.goto(f"{BASE}/mijn-plannen")
            B.wait_for_url("**/inloggen**")
            login(B, state["b"])
            B.goto(f"{BASE}/mijn-plannen")
            expect(B.get_by_role("link", name=re.compile(f"Koffie en een rondje haven {RUN}"))).to_be_visible()
            B.goto(f"{BASE}/plannen/{state['plan']}/chat")
            expect(B.get_by_text("Hoi Anouk! Ik herken je aan je gele jas?")).to_be_visible()
            expect(B.get_by_label("Bericht", exact=True)).to_be_visible()
        check("2. Na verversen, uitloggen en opnieuw inloggen blijven gegevens en rechten correct", persistence)

        print("Toegang en lifecycle")

        def third_user():
            state["c"] = register_and_onboard(C, "Cas")
            C.goto(f"{BASE}/plannen/{state['plan']}")
            expect(C.get_by_text("De exacte openbare ontmoetingsplek zie je zodra je meedoet")).to_be_visible()
            assert C.get_by_text("Jachthaven Blauwestad").count() == 0
            assert C.get_by_role("link", name="Bas", exact=True).count() == 0, "deelnemersnaam zichtbaar voor niet-deelnemer"
            expect(C.get_by_text("Dit plan is vol.")).to_be_visible()
            r = C.request.get(f"{BASE}/api/plans/{state['plan']}/messages")
            assert r.status == 403, f"messages-API gaf {r.status}"
            r2 = C.request.get(f"{BASE}/api/plans/{state['plan']}/stream")
            assert r2.status == 403, f"stream-API gaf {r2.status}"
            r3 = C.request.get(f"{BASE}/api/plans/{state['plan']}")
            body = r3.json()
            assert body["meeting"] is None and body["participants"] is None, "privévelden in plan-API"
            assert "fietsenstalling" not in r3.text()
            C.goto(f"{BASE}/plannen/{state['plan']}/chat")
            expect(C.get_by_text("Alleen voor deelnemers")).to_be_visible()
            shot(C, "09-plan-niet-deelnemer-mobiel")
        check("3. Derde gebruiker leest geen chat, exacte plek of deelnemers (UI én API)", third_user)

        def anon_share_link():
            ctx = browser.new_context(**desktop)
            pg = ctx.new_page()
            r = pg.request.get(f"{BASE}/api/plans/{state['plan']}")
            j = r.json()
            assert j["organizer"] is None and j["meeting"] is None and j["participants"] is None
            pg.goto(f"{BASE}/plannen/{state['plan']}")
            expect(pg.get_by_role("link", name="Aanmelden en meedoen")).to_be_visible()
            assert pg.get_by_text("fietsenstalling").count() == 0
            ctx.close()
        check("Gedeelde planlink toont uitgelogd alleen publieke informatie", anon_share_link)

        def revoke_on_open_connection():
            B.goto(f"{BASE}/plannen/{state['plan']}/chat")
            expect(B.get_by_text("Live verbonden")).to_be_visible()
            # Uitschrijven via de API in een tweede tabblad, terwijl de chat-SSE open staat.
            other = ctxB.new_page()
            r = other.request.post(f"{BASE}/api/plans/{state['plan']}/leave")
            assert r.ok, r.text()
            other.close()
            expect(B.get_by_text("Je hebt geen toegang meer tot deze chat")).to_be_visible()
            A.goto(f"{BASE}/plannen/{state['plan']}/chat")
            A.get_by_label("Bericht", exact=True).fill("Geheim na vertrek van B")
            A.get_by_role("button", name="Stuur").click()
            expect(A.get_by_text("Geheim na vertrek van B")).to_be_visible()
            time.sleep(1.5)
            assert B.get_by_text("Geheim na vertrek van B").count() == 0, "B ontving bericht na intrekking"
            r = B.request.get(f"{BASE}/api/plans/{state['plan']}/messages")
            assert r.status == 403
        check("6. Uitschrijven trekt chattoegang ook op een bestaande realtimeverbinding in", revoke_on_open_connection)

        def spot_freed():
            C.goto(f"{BASE}/plannen/{state['plan']}")
            C.get_by_role("button", name="Ik doe mee").click()
            expect(C.get_by_text("Je doet mee!")).to_be_visible()
        check("6b. De vrijgekomen plaats kan door een ander worden ingenomen", spot_freed)

        def change_visible():
            A.goto(f"{BASE}/plannen/{state['plan']}/bewerken")
            A.wait_for_load_state("networkidle")
            A.get_by_label("Begintijd").fill("15:00")
            expect(A.get_by_label("Begintijd")).to_have_value("15:00")
            A.get_by_label("Eindtijd").fill("16:30")
            A.get_by_role("button", name="Wijzigingen opslaan").click()
            A.wait_for_url("**bijgewerkt=1")
            C.goto(f"{BASE}/plannen/{state['plan']}")
            expect(C.get_by_text("Dit plan is gewijzigd")).to_be_visible()
            expect(C.get_by_text(re.compile("15:00–16:30"))).to_be_visible()
            C.goto(f"{BASE}/meldingen")
            expect(C.get_by_text(re.compile("is gewijzigd: tijd"))).to_be_visible()
            shot(C, "10-meldingen-mobiel")
        check("8. Tijdwijziging is zichtbaar voor bestaande deelnemer + melding", change_visible)

        def expired_session():
            database_query("DELETE FROM sessions WHERE user_id=(SELECT id FROM users WHERE email=$1)", [state["c"]])
            C.goto(f"{BASE}/plannen/{state['plan']}")  # pagina laadt (publiek deel), sessie is weg
            C.goto(f"{BASE}/mijn-plannen")
            C.wait_for_url("**/inloggen**")
            expect(C.get_by_role("heading", name=re.compile(r"^Welkom terug\.?$"))).to_be_visible()
            login(C, state["c"], return_to="/mijn-plannen")
            # API-actie met verlopen sessie in de client: verwijder sessie terwijl chat open staat en verstuur.
            C.goto(f"{BASE}/plannen/{state['plan']}/chat")
            expect(C.get_by_label("Bericht", exact=True)).to_be_visible()
            database_query("DELETE FROM sessions WHERE user_id=(SELECT id FROM users WHERE email=$1)", [state["c"]])
            C.get_by_label("Bericht", exact=True).fill("Dit gaat mis")
            C.get_by_role("button", name="Stuur").click()
            C.wait_for_url("**/inloggen?verlopen=1**")
            expect(C.get_by_text("Je sessie is verlopen")).to_be_visible()
            login(C, state["c"], return_to=f"/plannen/{state['plan']}/chat")
            expect(C.get_by_label("Bericht", exact=True)).to_be_visible()
        check("12b. Verlopen sessie leidt naar inloggen met uitleg en terugkeer", expired_session)

        def cancel_visible():
            A.goto(f"{BASE}/plannen/{state['plan']}")
            A.get_by_role("button", name="Plan annuleren").click()
            A.get_by_label("Korte toelichting (optioneel)").fill("Helaas ziek")
            A.get_by_role("dialog").get_by_role("button", name="Plan annuleren").click()
            expect(A.get_by_text("Dit plan is geannuleerd").first).to_be_visible()
            C.goto(f"{BASE}/plannen/{state['plan']}")
            expect(C.get_by_text("Dit plan is geannuleerd")).to_be_visible()
            expect(C.get_by_text("Toelichting: Helaas ziek")).to_be_visible()
            C.goto(f"{BASE}/plannen/{state['plan']}/chat")
            expect(C.get_by_text("Dit plan is geannuleerd. De chat is alleen nog te lezen.")).to_be_visible()
            r = B.request.post(f"{BASE}/api/plans/{state['plan']}/join")
            assert r.status == 409, f"join op geannuleerd plan gaf {r.status}"
        check("7+8. Annulering zichtbaar bij deelnemer, chat alleen-lezen, geen nieuwe deelname", cancel_visible)

        def report_flow():
            A.goto(f"{BASE}/plannen/nieuw")
            A.wait_for_load_state("networkidle")
            A.get_by_label("Titel").fill(f"Bordspellen {RUN}")
            A.get_by_label("Soort activiteit").select_option("boardgames")
            A.get_by_label("Omschrijving").fill("Een avond Catan en Codenames, beginners welkom.")
            A.get_by_label("Plaats", exact=True).select_option(label="Blauwestad")
            A.get_by_label("Exacte ontmoetingsplek").fill("Bibliotheek, begane grond")
            A.get_by_role("button", name="Plan publiceren").click()
            A.wait_for_url(re.compile(r"/plannen/[0-9a-f-]{36}"))
            plan2 = re.search(r"/plannen/([0-9a-f-]{36})", A.url).group(1)
            C.goto(f"{BASE}/plannen/{plan2}")
            C.get_by_role("button", name="Dit plan melden").click()
            C.get_by_text("Spam of reclame").click()
            C.get_by_role("button", name="Melding versturen").click()
            expect(C.get_by_text("Bedankt voor je melding")).to_be_visible()
            C.get_by_role("dialog").get_by_role("button", name="Sluiten", exact=True).click()
            C.goto(f"{BASE}/beheer")
            expect(C.get_by_text("Geen toegang")).to_be_visible()
            # Moderator aanwijzen via het servercommando (eigenaarsrol)
            env = dict(os.environ)
            out = subprocess.run(["node", "--import", "tsx", "scripts/admin-grant.ts", state["b"], "moderator"], capture_output=True, text=True, env=env, cwd=os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
            assert out.returncode == 0, out.stderr
            B.goto(f"{BASE}/beheer")
            expect(B.get_by_text("Spam of reclame").first).to_be_visible()
            B.get_by_text("Spam of reclame").first.click()
            expect(B.get_by_text(f"Bordspellen {RUN}").first).to_be_visible()
            shot(B, "11-beheer-melding-desktop")
            B.get_by_role("button", name="Plan verbergen").click()
            expect(B.get_by_text("Actie uitgevoerd")).to_be_visible()
            C.goto(f"{BASE}/plannen/{plan2}")
            expect(C.get_by_role("heading", name="Niet gevonden")).to_be_visible()
        check("10. Melding komt bij moderatie; gewone gebruiker heeft geen toegang; moderator verbergt plan", report_flow)

        def geo_denied():
            ctx = browser.new_context(**mobile)  # geen geolocatie-toestemming verleend
            pg = ctx.new_page()
            email = f"geo-{RUN}@e2e.frendie.eu"
            pg.goto(f"{BASE}/registreren")
            pg.get_by_label("E-mailadres").fill(email)
            pg.get_by_label("Wachtwoord", exact=False).first.fill(PW)
            pg.get_by_role("button", name="Account aanmaken").click()
            pg.wait_for_url("**/onboarding")
            pg.get_by_label("Hoe mogen anderen je noemen?").fill("Geo")
            pg.get_by_text("Ik ben 18 jaar of ouder").click()
            pg.get_by_role("button", name="Volgende").click()
            pg.get_by_role("button", name=re.compile("Gebruik mijn locatie")).click()
            expect(pg.get_by_text(re.compile("kies hierboven zelf een plaats", re.I))).to_be_visible()
            pg.get_by_label("Plaats", exact=True).select_option(label="Winschoten")
            pg.get_by_role("button", name="Volgende").click()
            expect(pg.get_by_role("heading", name="Waar word jij blij van?")).to_be_visible()
            shot(pg, "12-onboarding-locatie-geweigerd-mobiel")
            ctx.close()
        check("12c. Geweigerde locatiepermissie geeft handmatige plaatskeuze", geo_denied)

        def failed_save():
            A.goto(f"{BASE}/plannen/nieuw")
            A.get_by_role("button", name="Plan publiceren").click()
            expect(A.get_by_text("Het plan is nog niet opgeslagen")).to_be_visible()
            expect(A.get_by_text("Geef je plan een titel van minimaal 3 tekens.").first).to_be_visible()
        check("12d. Mislukte opslag toont uitleg hoe verder te gaan", failed_save)

        print("Herstel en bewaren van instellingen")

        def availability_persists():
            A.goto(f"{BASE}/beschikbaarheid")
            A.get_by_role("button", name="Vast moment toevoegen", exact=True).click()
            A.get_by_label("Dag", exact=True).first.select_option("5")
            A.get_by_label("Vanaf", exact=True).first.fill("18:00")
            A.get_by_label("Tot", exact=True).first.fill("20:00")
            with A.expect_response(lambda r: r.url == f"{BASE}/api/availability" and r.request.method == "PUT") as saved:
                A.get_by_role("button", name="Mijn momenten opslaan", exact=True).click()
            assert saved.value.ok, f"beschikbaarheid opslaan gaf {saved.value.status}"
            expect(A.get_by_text("Opgeslagen. We gebruiken je vrije momenten voor de plannen op Voor jou.", exact=True)).to_be_visible()
            A.reload()
            expect(A.get_by_label("Dag", exact=True).first).to_have_value("5")
            expect(A.get_by_label("Vanaf", exact=True).first).to_have_value("18:00")
            expect(A.get_by_label("Tot", exact=True).first).to_have_value("20:00")
            no_overflow(A, "beschikbaarheid (mobiel)")
            shot(A, "16-beschikbaarheid-bewaard-mobiel")
            return "(vrijdag 18:00–20:00 na volledige herlading)"
        check("Beschikbaarheid wordt opgeslagen en blijft na herladen behouden", availability_persists)

        def notification_preferences_persist():
            A.goto(f"{BASE}/instellingen")
            reminders = A.get_by_role("checkbox", name=re.compile(r"^Herinneringen aan afspraken"))
            expect(reminders).to_be_checked()
            reminders.uncheck()
            A.get_by_label("Vanaf", exact=True).fill("21:15")
            A.get_by_label("Tot", exact=True).fill("07:45")
            with A.expect_response(lambda r: r.url == f"{BASE}/api/notification-preferences" and r.request.method == "PATCH") as saved:
                A.get_by_role("button", name="Voorkeuren opslaan", exact=True).click()
            assert saved.value.ok, f"voorkeuren opslaan gaf {saved.value.status}"
            expect(A.get_by_text("Je voorkeuren zijn opgeslagen.", exact=True)).to_be_visible()
            A.reload()
            expect(A.get_by_role("checkbox", name=re.compile(r"^Herinneringen aan afspraken"))).not_to_be_checked()
            expect(A.get_by_label("Vanaf", exact=True)).to_have_value("21:15")
            expect(A.get_by_label("Tot", exact=True)).to_have_value("07:45")
            no_overflow(A, "meldingsvoorkeuren (mobiel)")
            shot(A, "17-meldingsvoorkeuren-bewaard-mobiel")
            return "(herinneringen uit; stille uren 21:15–07:45 na herladen)"
        check("Meldingsvoorkeuren en stille uren blijven na herladen behouden", notification_preferences_persist)

        def uncertain_plan_save():
            A.goto(f"{BASE}/plannen/nieuw")
            title = f"Plan met onzekere bevestiging {RUN}"
            description = "Deze ingevulde tekst moet blijven staan als de serverbevestiging ontbreekt."
            meeting = "Openbare ingang van de bibliotheek"
            A.get_by_label("Titel", exact=True).fill(title)
            A.get_by_label("Soort activiteit", exact=True).select_option("coffee")
            A.get_by_label("Omschrijving", exact=True).fill(description)
            A.get_by_label("Plaats", exact=True).select_option(label="Blauwestad")
            A.get_by_label("Exacte ontmoetingsplek", exact=True).fill(meeting)
            attempts = []
            endpoint = f"{BASE}/api/plans"

            def unavailable(route):
                if route.request.method == "POST":
                    attempts.append(route.request.post_data_json)
                    route.fulfill(status=502, content_type="text/html", body="<h1>Bad gateway</h1>")
                else:
                    route.continue_()

            A.route(endpoint, unavailable)
            try:
                publish = A.get_by_role("button", name="Plan publiceren", exact=True)
                publish.click()
                expect(A.get_by_text("Controleer of je plan is opgeslagen", exact=True)).to_be_visible()
                expect(A.get_by_label("Titel", exact=True)).to_have_value(title)
                expect(A.get_by_label("Omschrijving", exact=True)).to_have_value(description)
                expect(A.get_by_label("Exacte ontmoetingsplek", exact=True)).to_have_value(meeting)
                expect(publish).to_be_disabled()
                expect(A.get_by_role("button", name="Opslaan als concept", exact=True)).to_be_disabled()
                review = A.get_by_role("link", name="Controleer Mijn plannen (nieuw tabblad)", exact=True)
                expect(review).to_have_attribute("target", "_blank")
                assert len(attempts) == 1, "de schrijfactie is automatisch herhaald"
                A.get_by_role("checkbox", name=re.compile(r"^Ik heb gecontroleerd: dit plan staat er nog niet")).check()
                expect(publish).to_be_enabled()
                expect(A.get_by_role("button", name="Opslaan als concept", exact=True)).to_be_enabled()
                assert len(attempts) == 1, "bevestiging mag niet vanzelf een nieuwe schrijfactie starten"
                no_overflow(A, "onzekere planopslag (mobiel)")
                shot(A, "18-planopslag-onzeker-mobiel")
                return "(HTTP502 geïnjecteerd; tekst behouden, één POST, retry pas na expliciete controle)"
            finally:
                A.unroute(endpoint, unavailable)
        check("Onzekere planopslag bewaart invoer en voorkomt onbedoeld opnieuw publiceren", uncertain_plan_save)

        def responsive():
            pages = ["/voor-jou", "/ontdekken", "/mijn-plannen", "/berichten", "/meldingen", "/profiel", "/profiel/bewerken", "/beschikbaarheid", "/instellingen", "/plannen/nieuw", "/regels", "/privacy"]
            for path in pages:
                for pg, label in ((A, "mobiel"), (B, "desktop")):
                    pg.goto(BASE + path)
                    pg.wait_for_load_state("networkidle")
                    no_overflow(pg, f"{path} ({label})")
            A.goto(f"{BASE}/profiel")
            shot(A, "13-profiel-mobiel")
            A.goto(f"{BASE}/mijn-plannen")
            shot(A, "14-mijn-plannen-mobiel")
            B.goto(f"{BASE}/plannen/nieuw")
            shot(B, "15-plan-maken-desktop")
            return f"({len(pages) * 2} pagina-weergaven)"
        check("13. Hoofdschermen zonder horizontale overflow op mobiel (390px) en desktop (1280px)", responsive)

        def keyboard():
            ctx = browser.new_context(**desktop)
            pg = ctx.new_page()
            pg.goto(f"{BASE}/inloggen")
            pg.get_by_label("E-mailadres").wait_for()
            pg.wait_for_load_state("networkidle")
            pg.keyboard.press("Tab")
            first = pg.evaluate("document.activeElement.textContent")
            assert "Naar de inhoud" in first, f"eerste tabstop: {first!r}"
            seen = []
            for _ in range(4):
                pg.keyboard.press("Tab")
                seen.append(pg.evaluate("document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.tagName"))
                if seen[-1] == "email":
                    break
            assert "email" in seen, f"e-mailveld niet bereikt met Tab: {seen}"
            outline = pg.evaluate("getComputedStyle(document.activeElement).outlineStyle")
            assert outline != "none", "geen zichtbare focus"
            ctx.close()
            return f"(volgorde: skiplink → {' → '.join(seen)})"
        check("Toetsenbord: skiplink en logische focusvolgorde op inloggen", keyboard)

        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n{len(results) - len(failed)} geslaagd, {len(failed)} mislukt")
    with open(os.path.join(os.path.dirname(__file__), "last-run.json"), "w") as f:
        json.dump([{"check": n, "ok": ok, "detail": d} for n, ok, d in results], f, ensure_ascii=False, indent=2)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
