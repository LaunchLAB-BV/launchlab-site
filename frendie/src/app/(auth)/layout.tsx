import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh bg-paper p-4 sm:p-6 lg:p-8">
      <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <aside className="relative hidden overflow-hidden rounded-[2rem] bg-petrol-800 lg:flex lg:flex-col lg:justify-between">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/friends.webp" alt="Vrienden die samen een fijne dag beleven" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-linear-to-t from-[#211a35]/95 via-[#211a35]/20 to-[#211a35]/15" />
          <div className="relative p-10">
            <span className="inline-flex rounded-full border border-white/40 bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur-md">Samen is het leuker</span>
          </div>
          <div className="relative p-10 text-white xl:p-12">
            <h2 className="max-w-md text-5xl font-bold leading-[1.06] tracking-tight xl:text-6xl">Leuke plannen.<br /><span className="text-[#ffbe9c]">Nieuwe vrienden.</span></h2>
            <p className="mt-6 max-w-sm text-lg leading-relaxed text-white/85">Van een spontane koffie tot een nieuw avontuur. Vind mensen met wie het klikt, gewoon bij jou in de buurt.</p>
            <div className="mt-8 flex flex-wrap gap-2 text-sm font-semibold"><span className="rounded-full bg-white/15 px-4 py-2">Kleine groepen</span><span className="rounded-full bg-white/15 px-4 py-2">Jouw interesses</span><span className="rounded-full bg-white/15 px-4 py-2">Echte ontmoetingen</span></div>
          </div>
        </aside>
        <div className="mx-auto flex w-full max-w-lg flex-col justify-center py-4 sm:py-8">
          <div className="mb-8 flex items-center justify-between gap-4 px-1">
            <Link href="/" className="inline-block rounded-lg" aria-label="Frendie, naar de welkomstpagina"><Wordmark size={34} /></Link>
            <Link href="/" className="rounded-lg px-2 py-3 text-sm font-semibold text-muted hover:text-petrol-700">Eerst even rondkijken</Link>
          </div>
          <main id="inhoud">{children}</main>
          <p className="mt-7 text-center text-sm text-muted">Vriendschap begint met iets kleins.</p>
        </div>
      </div>
    </div>
  );
}
