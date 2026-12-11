import {Suspense} from "react";
import {requireUser} from "@/server/session";
import {CircleList} from "@/components/nextlevel/Circles";
import {PageSkeleton,PageTitle} from "@/components/ui";
export const metadata={title:"Mijn kringen"};
export default function Page(){return <div className="mx-auto max-w-5xl"><PageTitle sub="Van een leuk uitje naar mensen die je vaker ziet.">Nog een keer samen.</PageTitle><Suspense fallback={<PageSkeleton/>}><Content/></Suspense></div>;}
async function Content(){await requireUser("/kring");return <CircleList/>;}
