import Link from "next/link";
import { Alert, Card, PageTitle } from "@/components/ui";
import { config } from "@/server/config";

export const metadata = { title: "Privacyverklaring (concept)" };

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle sub="Welke gegevens de pilot gebruikt en wat jij kunt instellen">Privacyverklaring (concept)</PageTitle>
      <Alert tone="warning" className="mb-5" title="Deze verklaring is nog een concept">
        Deze pagina beschrijft de huidige pilotfuncties. Voor een publieke lancering moeten onder meer de verantwoordelijke organisatie,
        contactgegevens, grondslagen, afspraken met dienstverleners en de volledige bewaartermijnen worden ingevuld en beoordeeld.
      </Alert>
      <Card className="space-y-7 p-5 leading-relaxed sm:p-7">
        <S t="Account en profiel">
          Frendie bewaart je e-mailadres en een wachtwoordhash. Je profiel bestaat uit je schermnaam, plaats, interesses, muziekvoorkeuren en eventueel een foto en introductie.
          Andere leden kunnen je publieke profiel zien. Je e-mailadres staat daar niet bij. Plannen, deelnames, berichten en meldingen zijn nodig om activiteiten te organiseren en contact te houden.
        </S>
        <S t="Jouw voorkeuren en vrije momenten">
          Groepsgrootte, zoekafstand, gewenst tempo, budget en activiteitenvoorkeuren helpen bij het selecteren van plannen.
          Je kunt ook wekelijkse tijdvakken en uitzonderingen op specifieke datums bewaren. Deze beschikbaarheid is privé: anderen krijgen geen overzicht van je agenda.
          Je kunt deze informatie zelf aanpassen of wissen. Een suggestie schrijft je nooit automatisch in.
        </S>
        <S t="Locatie en ontmoetingsplek">
          Met ‘Gebruik mijn locatie’ bepaalt je browser eenmalig de dichtstbijzijnde plaats in het pilotgebied. De GPS-coördinaten worden daarvoor niet naar Frendie verstuurd of opgeslagen; alleen de gekozen plaats wordt bewaard.
          De organisator vult daarnaast wel een exacte openbare ontmoetingsplek en eventueel praktische informatie in. Die worden opgeslagen en zijn in het plan zichtbaar voor deelnemers.
          Een thuisadres is niet nodig om Frendie te gebruiken.
        </S>
        <S t="Deelnemen en je eerste keer">
          De app bewaart je deelname, eventuele wachtlijstpositie, een aangeboden plek en je bevestiging dat je komt.
          Als je ‘Dit is mijn eerste keer’ aanvinkt, zien jij en de organisator die keuze. Andere deelnemers zien dat label niet bij jouw naam.
          De groepschat is toegankelijk voor de deelnemers die daar op dat moment toegang toe hebben.
        </S>
        <S t="Na een ontmoeting en in een kring">
          Je kunt privé aangeven of je erbij was en nog eens wilt afspreken. Met ‘Ik wil nog eens afspreken’ geef je toestemming voor een besloten kring met andere aanwezigen die daarvoor kiezen.
          Kringleden zien elkaars naam, datumprikkers en vervolgplannen. Je stemmen worden opgeslagen; de datumprikker toont aantallen stemmen en jouw eigen keuzes.
          De kring wordt niet openbaar doordat een lid een openbaar vervolgplan maakt. Mensen die aan zo’n plan meedoen worden niet automatisch kringlid.
          Je kunt je toestemming intrekken of een kring verlaten. De app toont vooraf wat dit betekent voor jouw eigen toekomstige kringplannen.
        </S>
        <S t="E-mail, push en stille uren">
          Je kiest in Instellingen of je updates per e-mail of push wilt, of je afspraakherinneringen wilt en welke stille uren je gebruikt.
          Accountmails, zoals een verificatielink of wachtwoordherstel, horen bij de accountfunctie.
          Push vraagt daarnaast toestemming in je browser. Frendie bewaart daarvoor een technisch afleveradres en sleutels voor de apparaatkoppeling.
          Pushmeldingen bevatten een algemene tekst, zonder chatinhoud of ontmoetingsadres. Je kunt apparaten ontkoppelen en chatupdates per plan dempen.
        </S>
        <S t="Optionele productmeting">
          ‘Help Frendie verbeteren’ staat standaard uit. Als je dit inschakelt, worden gebeurtenissen zoals een plan aanmaken, deelnemen en uitschrijven geregistreerd.
          Ook wordt jouw zelfbevestigde aanwezigheid gebruikt om gezamenlijk te meten of mensen elkaar binnen 30 dagen opnieuw ontmoeten; daarvoor moeten beide personen productmeting toestaan.
          Productgebeurtenissen bevatten geen chatinhoud of exacte ontmoetingsplek. Er zijn geen openbare persoonscores.
          Uitschakelen verwijdert je opgeslagen productgebeurtenissen en sluit je uit van deze meting. Je deelnames en terugblikken blijven beschikbaar voor de functies die je gebruikt.
        </S>
        <S t="Planhulp en optionele AI">
          De gewone planhulp gebruikt zoekregels om je omschrijving om te zetten in voorkeuren. Als je de optie ‘Liever inspreken’ gebruikt, vraagt je browser pas na die klik om microfoontoegang. De browser kan een eigen spraakdienst gebruiken; Frendie ontvangt de herkende tekst en bewaart geen audio-opname. Alleen als AI beschikbaar is én jij die optie aanvinkt, wordt je omschrijving naar de ingestelde AI-dienst gestuurd.
          Deel daarin alleen informatie die nodig is voor je plan. Een voorstel wordt niet automatisch gepubliceerd. Een meegenomen concept wordt tijdelijk in de sessieopslag van je browser bewaard totdat het formulier het heeft overgenomen.
        </S>
        <S t="Moderatie en herbeoordeling">
          Frendie bewaart blokkades, meldingen van gedrag en eventuele bewijsfragmenten, zodat het team meldingen kan behandelen.
          De gemelde persoon ziet niet wie de melding heeft gedaan. Je herbeoordelingsverzoek en de reactie zijn zichtbaar voor jou en het moderatieteam.
          Beheerhandelingen worden vastgelegd. Het team kan gegevens voor beheer en moderatie verwerken; privé betekent hier dat ze niet openbaar zijn voor andere leden.
        </S>
        <S t="Bewaren en opruimen">
          De opruimtaak verwijdert chatberichten {config.chatRetentionDays()} dagen na afloop of annulering van een plan en bewijsfragmenten bij meldingen {config.reportEvidenceRetentionDays()} dagen na afhandeling.
          Meldingen in de app worden na 90 dagen zonder update verwijderd; productgebeurtenissen na 90 dagen.
          Accountgebonden voorkeuren, beschikbaarheid, kringlidmaatschappen, apparaatkoppelingen en herbeoordelingsverzoeken blijven bewaard totdat je ze wijzigt, verwijdert of je account verwijdert.
          De volledige bewaartermijnen voor de pilot worden nog uitgewerkt.
        </S>
        <S t="Zelf je gegevens beheren">
          Via <Link href="/instellingen" className="font-semibold text-petrol-700 underline">Instellingen</Link> kun je een JSON-kopie van je gegevens downloaden en je account verwijderen.
          Bij accountverwijdering verdwijnen onder meer je profiel, eigen berichten, voorkeuren, beschikbaarheid, feedback, stemmen en apparaatkoppelingen.
          Je toekomstige eigen gepubliceerde plannen worden geannuleerd en eigen concepten verwijderd. Gepubliceerde plannen kunnen zonder accountkoppeling blijven bestaan voor de andere deelnemers.
          Meldingen die je hebt gedaan blijven voor moderatie bestaan, zonder koppeling aan je account; gemeld bewijs volgt de aparte bewaartermijn.
        </S>
      </Card>
    </div>
  );
}

function S({ t, children }: { t: string; children: React.ReactNode }) {
  return <section><h2 className="font-bold">{t}</h2><p className="mt-2 text-sm leading-relaxed text-ink/90 sm:text-base">{children}</p></section>;
}
