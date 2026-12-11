import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { currentUser } from "@/server/session";
import { config } from "@/server/config";
import { activeRegion } from "@/config/pilot";
import { BottomNav, BottomNavView, DesktopNav, DesktopNavView, HeaderTitle } from "./Nav";
import { NotificationBell } from "./NotificationBell";
import { Avatar, LinkButton } from "./ui";
import { Wordmark } from "./Wordmark";
import { Icon } from "./Icons";
export function AppShell({children}:{children:ReactNode}){
 return <div className="min-h-dvh">
  <aside className="app-sidebar"><Link href="/" aria-label="Frendie, naar de startpagina" className="mx-2 w-fit"><Wordmark size={32}/></Link><Suspense fallback={<DesktopNavView path=""/>}><DesktopNav/></Suspense>
   <div className="mt-auto pt-6"><div className="relative overflow-hidden rounded-2xl bg-petrol-50 p-5"><Icon name="sparkles" size={28} className="mb-3 text-petrol-700"/><p className="text-lg font-extrabold tracking-tight text-petrol-800">Meer samen.<br/>Meer jezelf.</p><p className="mt-2 text-sm leading-relaxed text-muted">Een klein plan kan het begin zijn van iets moois.</p><Link href="/regels" className="mt-4 inline-block text-sm font-bold text-petrol-700 hover:underline">Onze community</Link></div><Suspense fallback={null}><SidebarUser/></Suspense></div>
  </aside>
  <div className="app-workspace"><Suspense fallback={null}><DemoBanner/></Suspense><header className="app-topbar"><Link href="/" aria-label="Frendie, naar de startpagina" className="lg:hidden"><Wordmark size={27}/></Link><Suspense fallback={null}><HeaderTitle/></Suspense><div className="ml-auto flex items-center gap-3"><span className="hidden items-center gap-1.5 rounded-full bg-white px-3 py-2 text-sm font-semibold text-muted sm:inline-flex"><Icon name="pin" size={16}/>{activeRegion().name}</span><Suspense fallback={<div className="size-11"/>}><HeaderUser/></Suspense></div></header>
  <main id="inhoud" className="app-content">{children}</main><Suspense fallback={<BottomNavView path=""/>}><BottomNav/></Suspense></div>
 </div>;
}
async function HeaderUser(){const user=await currentUser();if(!user)return <><LinkButton href="/inloggen" variant="quiet" className="min-h-10 px-3">Inloggen</LinkButton><LinkButton href="/registreren" className="hidden min-h-10 px-4 sm:inline-flex">Aanmelden</LinkButton></>;return <>{user.adminRole&&<Link href="/beheer" className="rounded-lg px-3 py-2 text-sm font-semibold text-petrol-700 hover:bg-petrol-50">Beheer</Link>}<NotificationBell/><Link href="/profiel" className="rounded-full inline-flex" aria-label="Mijn profiel"><Avatar userId={user.id} name={user.displayName??"?"} hasAvatar={user.hasAvatar} size={38}/></Link></>;}
async function SidebarUser(){const user=await currentUser();if(!user)return null;return <Link href="/profiel" className="mt-6 flex items-center gap-3 border-t border-line pt-5"><Avatar userId={user.id} name={user.displayName??"?"} hasAvatar={user.hasAvatar} size={40}/><span className="min-w-0"><span className="block truncate text-sm font-bold">{user.displayName??"Mijn profiel"}</span><span className="text-xs text-muted">Jouw stukje Frendie</span></span><Icon name="chevron" size={16} className="ml-auto shrink-0 text-muted"/></Link>;}
async function DemoBanner(){if(!config.demoMode())return null;return <div className="demo-banner">Je verkent de demo. Plannen en deelnemers met het label ‘Demo’ zijn fictief.</div>;}
