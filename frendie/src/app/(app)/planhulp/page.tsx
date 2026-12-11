import {Suspense} from "react";
import {requireUser} from "@/server/session";
import {PlanHelper} from "@/components/nextlevel/PlanHelper";
import {PageSkeleton} from "@/components/ui";
export const metadata={title:"Planhulp"};
export default function Page(){return <Suspense fallback={<PageSkeleton/>}><Content/></Suspense>;}
async function Content(){await requireUser("/planhulp");return <PlanHelper/>;}
