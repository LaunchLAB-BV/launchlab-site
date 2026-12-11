import {Suspense} from "react";
import {requireUser} from "@/server/session";
import {CircleView} from "@/components/nextlevel/Circles";
import {PageSkeleton} from "@/components/ui";
export const metadata={title:"Jullie kring"};
export default function Page({params}:PageProps<"/kring/[id]">){return <Suspense fallback={<PageSkeleton/>}><Content params={params}/></Suspense>;}
async function Content({params}:{params:Promise<{id:string}>}){const{id}=await params;await requireUser(`/kring/${id}`);return <CircleView key={id} id={id}/>;}
