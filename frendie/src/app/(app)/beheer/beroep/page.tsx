import Link from "next/link";
import {Suspense} from "react";
import {requireUser} from "@/server/session";
import {isModerator} from "@/server/services/guards";
import {PageTitle,PageSkeleton,Alert} from "@/components/ui";
import {Appeals} from "@/components/nextlevel/Appeals";
export const metadata={title:"Herbeoordelingen"};
export default function Page(){return <><PageTitle sub="Beoordeel context, motiveer je reactie en herstel waar nodig.">Herbeoordelingen</PageTitle><Suspense fallback={<PageSkeleton/>}><Content/></Suspense></>;}
async function Content(){const u=await requireUser("/beheer/beroep");return isModerator(u)?<div className="mx-auto max-w-3xl space-y-4"><Link href="/beheer" className="inline-flex min-h-10 items-center text-sm font-bold text-petrol-700 hover:underline">Terug naar moderatie</Link><Appeals admin/></div>:<Alert tone="error">Alleen het moderatieteam heeft toegang.</Alert>;}
