import Link from "next/link";
import { Icon } from "@/components/Icons";
import { Suspense } from "react";
import { InstallPrompt } from "@/components/profile/InstallPrompt";
import { LogoutButton } from "@/components/profile/LogoutButton";
import { ResendVerification } from "@/components/profile/ResendVerification";
import { Alert, Avatar, Badge, Card, LinkButton, PageSkeleton, PageTitle } from "@/components/ui";
import { AVAILABILITY, CATEGORIES, GROUP_SIZES, interestLabel } from "@/config/catalog";
import { getOwnProfile } from "@/server/services/profile";
import { requireUser } from "@/server/session";

export const metadata = { title: "Profiel" };

export default function Page() {
  return <Suspense fallback={<PageSkeleton />}><Content /></Suspense>;
}

async function Content() {
  const user = await requireUser("/profiel");
  const p = (await getOwnProfile(user.id))!;
  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-up">
      <PageTitle action={<LinkButton href="/profiel/bewerken" variant="ghost">Profiel bewerken</LinkButton>}>Profiel</PageTitle>
      {!p.emailVerified && (
        <Alert tone="warning" title="Je e-mailadres is nog niet bevestigd">
          <p>Bevestig je e-mailadres om plannen te maken en mee te doen.</p>
          <div className="mt-3"><ResendVerification /></div>
        </Alert>
      )}
      <Card className="overflow-hidden">
        <div className="profile-cover" aria-hidden/>
        <div className="p-6 sm:p-8">
        <div className="-mt-16 relative flex items-end gap-5">
          <Avatar userId={user.id} name={p.displayName} hasAvatar={p.hasAvatar} size={88} />
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight">{p.displayName}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted"><Icon name="pin" size={14}/>{p.placeName ?? "Geen plaats gekozen"}</p>
          </div>
        </div>
        {p.bio && <p className="mt-4 whitespace-pre-line">{p.bio}</p>}
        <p className="mt-4 text-sm text-muted">Zo zien andere leden je profiel. Je e-mailadres en voorkeuren zijn privé.</p>
        <Section title="Interesses">{p.interests.length ? p.interests.map((i) => <Badge key={i} tone="petrol">{interestLabel(i)}</Badge>) : <Empty />}</Section>
        <Section title="Muziek">{[...p.musicGenres, ...p.musicArtists].length ? [...p.musicGenres, ...p.musicArtists].map((g) => <Badge key={g}>{g}</Badge>) : <Empty />}</Section>
        </div>
      </Card>
      <Card className="p-6 sm:p-8">
        <h2 className="text-lg font-bold">Mijn voorkeuren <span className="text-sm font-normal text-muted">(privé)</span></h2>
        <Section title="Soort activiteiten">{p.categories.length ? p.categories.map((c) => <Badge key={c}>{CATEGORIES.find((x) => x.id === c)?.label}</Badge>) : <Empty />}</Section>
        <Section title="Groepsgrootte"><Badge>{GROUP_SIZES.find((g) => g.id === p.groupSize)?.label}</Badge></Section>
        <Section title="Meestal beschikbaar">{p.availability.length ? p.availability.map((a) => <Badge key={a}>{AVAILABILITY.find((x) => x.id === a)?.label}</Badge>) : <Empty />}</Section>
        <Section title="Zoekafstand"><Badge>Binnen {p.maxDistanceKm} km</Badge></Section>
        <Section title="Tempo"><Badge>{({any:"Maakt me niet uit",calm:"Rustig",medium:"Gemiddeld",active:"Actief"})[p.preferredEnergy??"any"]}</Badge></Section>
        <Section title="Activiteitenbudget"><Badge>{p.maxBudgetCents==null?"Geen voorkeur":new Intl.NumberFormat("nl-NL",{style:"currency",currency:"EUR"}).format(p.maxBudgetCents/100)+" maximaal"}</Badge></Section>
        <LinkButton href="/beschikbaarheid" variant="ghost" className="mt-5"><Icon name="calendar" size={18}/>Mijn vrije momenten</LinkButton>
      </Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-bold">Account</h2>
        <p className="text-sm"><span className="text-muted">E-mail:</span> {p.email}</p>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/instellingen" variant="ghost">Instellingen en privacy</LinkButton>
          <LogoutButton />
        </div>
        <InstallPrompt />
        <p className="text-sm text-muted">
          <Link href="/regels" className="underline">Communityregels</Link> · <Link href="/privacy" className="underline">Privacyverklaring (concept)</Link>
        </p>
      </Card>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold text-muted">{title}</h3>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
function Empty() {
  return <span className="text-sm text-muted">Nog niets ingevuld</span>;
}
