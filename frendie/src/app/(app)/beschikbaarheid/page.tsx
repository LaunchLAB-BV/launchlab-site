import {Suspense} from "react";
import {requireUser} from "@/server/session";
import {AvailabilityEditor} from "@/components/nextlevel/AvailabilityEditor";
import {PageSkeleton,PageTitle,LinkButton} from "@/components/ui";
export const metadata={title:"Jouw vrije momenten"};
export default function Page(){return <div className="mx-auto max-w-3xl"><PageTitle sub="Leuke plannen beginnen met een moment dat past." action={<LinkButton href="/voor-jou" variant="quiet">Voor jou</LinkButton>}>Wanneer heb jij tijd?</PageTitle><Suspense fallback={<PageSkeleton/>}><Content/></Suspense></div>;}
async function Content(){await requireUser("/beschikbaarheid");return <AvailabilityEditor/>;}
