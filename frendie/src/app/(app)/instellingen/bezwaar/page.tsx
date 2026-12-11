import Link from "next/link";
import {Suspense} from "react";
import {requireUser} from "@/server/session";
import {PageTitle,PageSkeleton} from "@/components/ui";
import {Appeals} from "@/components/nextlevel/Appeals";
export const metadata={title:"Herbeoordeling"};
export default function Page(){return <><PageTitle sub="Ruimte voor jouw kant van het verhaal.">Herbeoordeling</PageTitle><Suspense fallback={<PageSkeleton/>}><Content/></Suspense></>;}
async function Content(){await requireUser("/instellingen/bezwaar");return <div className="mx-auto max-w-2xl space-y-4"><Link href="/instellingen" className="inline-flex min-h-10 items-center text-sm font-bold text-petrol-700 hover:underline">Terug naar instellingen</Link><Appeals/></div>;}
