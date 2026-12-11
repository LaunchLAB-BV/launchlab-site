"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";
import { Icon, type IconName } from "./Icons";
const items: {href:string;label:string;icon:IconName}[] = [
 {href:"/voor-jou",label:"Voor jou",icon:"sun"},
 {href:"/ontdekken",label:"Ontdekken",icon:"compass"},
 {href:"/mijn-plannen",label:"Mijn plannen",icon:"calendar"},
 {href:"/kring",label:"Mijn kringen",icon:"users"},
 {href:"/berichten",label:"Berichten",icon:"chat"},
 {href:"/planhulp",label:"Planhulp",icon:"sparkles"},
 {href:"/profiel",label:"Mijn profiel",icon:"user"},
];
function isActive(path:string,href:string){return path===href || path.startsWith(href+"/");}
export function DesktopNav(){return <DesktopNavView path={usePathname()}/>;}
export function DesktopNavView({path}:{path:string}){
 return <nav aria-label="Hoofdmenu" className="mt-8 flex flex-col gap-1">
  <p className="eyebrow mb-2 px-4 text-muted/80">Jouw Frendie</p>
  {items.map(i=><Link key={i.href} href={i.href} aria-current={isActive(path,i.href)?"page":undefined} className={cx("flex min-h-11 items-center gap-3 rounded-xl px-4 text-[.95rem] font-semibold transition-colors",isActive(path,i.href)?"bg-petrol-50 text-petrol-700":"text-muted hover:bg-paper hover:text-ink")}><Icon name={i.icon} size={21}/>{i.label}</Link>)}
  <Link href="/plannen/nieuw" className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-petrol-700 px-4 text-[.95rem] font-bold text-white shadow-sm transition-colors hover:bg-petrol-800"><Icon name="plus" size={19}/>Maak een plan</Link>
 </nav>;
}
export function HeaderTitle(){const path=usePathname();const title=items.find(i=>isActive(path,i.href))?.label??(path.includes("/plannen/")?"Samen iets leuks doen":"Welkom bij Frendie");return <p className="hidden items-center gap-2 text-sm text-muted lg:flex"><span>Jouw wereld</span><span className="text-line">/</span><span className="font-semibold text-ink">{title}</span></p>;}
export function BottomNav(){return <BottomNavView path={usePathname()}/>;}
export function BottomNavView({path}:{path:string}){
 const mobile=[items[0],items[1],items[3],items[4]];
 const render=(i:typeof items[number])=><Link key={i.href} href={i.href} aria-current={isActive(path,i.href)?"page":undefined} className={cx("flex min-h-[68px] flex-1 flex-col items-center justify-center gap-1 text-[.8125rem] font-semibold",isActive(path,i.href)?"text-petrol-700":"text-muted")}><span className={cx("flex h-7 w-12 items-center justify-center rounded-full",isActive(path,i.href)&&"bg-petrol-50")}><Icon name={i.icon} size={21}/></span>{i.href==="/kring"?"Kringen":i.label}</Link>;
 return <nav aria-label="Hoofdmenu" className="bottom-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur-xl lg:hidden"><div className="mx-auto flex max-w-lg items-stretch px-1">{mobile.slice(0,2).map(render)}<div className="flex flex-1 flex-col items-center justify-center"><Link href="/plannen/nieuw" aria-label="Maak een plan" className="-mt-5 flex size-13 items-center justify-center rounded-2xl bg-petrol-700 text-white shadow-lg shadow-petrol-700/20 ring-4 ring-white"><Icon name="plus" size={26}/></Link><span className="mt-1 text-[.8125rem] font-semibold text-muted">Maken</span></div>{mobile.slice(2).map(render)}</div></nav>;
}
