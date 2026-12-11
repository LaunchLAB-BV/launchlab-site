import { Card, PageTitle } from "@/components/ui";

export const metadata = { title: "Communityregels" };

export default function Page() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle sub="Concept voor de pilot">Communityregels</PageTitle>
      <Card className="space-y-5 p-5 leading-relaxed sm:p-6">
        <Rule t="1. Frendie is alleen voor vriendschap">Geen dating, flirten of romantische of seksuele benadering. Ook niet ‘voorzichtig’. Merk je dit bij een ander? Meld het.</Rule>
        <Rule t="2. Iedereen is welkom">Wees vriendelijk en respectvol, ongeacht achtergrond, leeftijd (18+), geloof, gender, geaardheid of beperking. Discriminatie, intimidatie en pesten zijn niet toegestaan.</Rule>
        <Rule t="3. Spreek af op openbare plekken">Eerste ontmoetingen vinden plaats op een openbare plek. Deel geen thuisadres. Laat iemand weten waar je bent.</Rule>
        <Rule t="4. Wees eerlijk en betrouwbaar">Maak echte plannen, met een duidelijke omschrijving en kosten. Kun je niet? Schrijf je tijdig uit, zodat iemand anders je plek kan nemen.</Rule>
        <Rule t="5. Geen verkoop of spam">Frendie is geen plek voor reclame, werving of verkoop.</Rule>
        <Rule t="6. Respecteer privacy">Deel geen gegevens of foto&apos;s van anderen zonder toestemming, ook niet buiten Frendie.</Rule>
        <Rule t="7. Melden en blokkeren">Iets niet in orde? Meld een persoon, plan of bericht. De ander ziet niet wie meldt. Blokkeren kan altijd. Bij direct gevaar: bel 112.</Rule>
        <p className="text-sm text-muted">Bij overtreding kan het Frendie-team een plan verbergen of annuleren, of een account beperken. Deze regels zijn een concept en worden vóór een publieke lancering definitief gemaakt.</p>
      </Card>
    </div>
  );
}

function Rule({ t, children }: { t: string; children: React.ReactNode }) {
  return <section><h2 className="font-bold">{t}</h2><p className="mt-1 text-ink/90">{children}</p></section>;
}
