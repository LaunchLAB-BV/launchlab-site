import {randomUUID} from "node:crypto";
import {afterAll,beforeEach,describe,it,expect} from "vitest";
import {tx} from "@/server/db";
import {getPlanForViewer,discoverPlans,joinPlan,leavePlan,updatePlan,myPlans} from "@/server/services/plans";
import {joinWaitlist,acceptWaitlistOffer,readWaitlistTx,processWaitlistTx} from "@/server/services/waitlist";
import {getAvailability,saveAvailability,getPlanExperience,reconnectAfterPlan,updatePlanExperience,confirmParticipation} from "@/server/services/nextlevel";
import {getCircle,listCircles,createCirclePoll,voteCirclePoll,closeCirclePoll,leaveCircle,renameCircle} from "@/server/services/circles";
import {postMessage,listMessages,listChats} from "@/server/services/chat";
import {updatePreferences,getOwnProfile} from "@/server/services/profile";
import {blockUser} from "@/server/services/safety";
import {exportAccount,deleteAccount} from "@/server/services/account";
import {submitFeedback} from "@/server/services/feedback";
import {parseDiscoverParams} from "@/lib/discover-params";
import {makeUser,makePlan,owner,resetData,teardown,expectError,movePlanToPast,planInput,futureDate} from "../helpers";
beforeEach(resetData);afterAll(teardown);
const waitState=(userId:string,id:string)=>tx(userId,db=>readWaitlistTx(db,id,userId));

describe("Nextlevel wachtlijst",()=>{
  it("reserveert FIFO zonder stil aanmelden en voorkomt overselling bij gelijktijdige acceptatie",async()=>{
    const [a,b,c,d,e]=await Promise.all(["Host","Lid","Wacht1","Wacht2","Nieuw"].map(n=>makeUser(n)));
    const {id}=await makePlan(a,{capacity:2});await joinPlan(b,id);
    expect(await joinWaitlist(c,id)).toMatchObject({status:"waiting",position:1});
    expect(await joinWaitlist(d,id)).toMatchObject({status:"waiting",position:2});
    await leavePlan(b,id);
    expect((await waitState(c.id,id)).status).toBe("offered");
    expect((await getPlanForViewer(a,id)).participantCount).toBe(1);
    expect((await getPlanForViewer(a,id)).spotsLeft).toBe(0);
    const results=await Promise.allSettled([acceptWaitlistOffer(c,id),acceptWaitlistOffer(c,id),joinPlan(e,id),acceptWaitlistOffer(d,id)]);
    expect(results.slice(0,2).every(r=>r.status==="fulfilled")).toBe(true);
    expect(results.slice(2).every(r=>r.status==="rejected")).toBe(true);
    expect((await getPlanForViewer(a,id)).participantCount).toBe(2);
    expect((await waitState(d.id,id)).status).toBe("waiting");
    expect((await tx(d.id,db=>db.query("SELECT * FROM plan_waitlist WHERE user_id=$1",[c.id]))).rowCount).toBe(0);
  });
  it("verloopt aanbod, biedt de volgende plek aan en controleert blokkades opnieuw",async()=>{
    const [a,b,c,d,e]=await Promise.all(["Host","Lid","Wacht1","Wacht2","Wacht3"].map(n=>makeUser(n)));
    const {id}=await makePlan(a,{capacity:2});await joinPlan(b,id);
    for(const u of [c,d,e])await joinWaitlist(u,id);
    await leavePlan(b,id);
    await owner.query("UPDATE plan_waitlist SET offer_expires_at=now()-interval '1 minute' WHERE plan_id=$1 AND user_id=$2",[id,c.id]);
    await tx(d.id,db=>processWaitlistTx(db,id));
    expect((await waitState(c.id,id)).status).toBe("expired");expect((await waitState(d.id,id)).status).toBe("offered");
    await expectError(acceptWaitlistOffer(c,id),"offer_unavailable");
    await blockUser(a,d.id);await tx(e.id,db=>processWaitlistTx(db,id));
    expect((await waitState(d.id,id)).status).toBe("ineligible");expect((await waitState(e.id,id)).status).toBe("offered");
    await expectError(acceptWaitlistOffer(d,id),"offer_unavailable");
  });
  it("capaciteitswijziging respecteert bestaande reserveringen",async()=>{
    const a=await makeUser("Host"),b=await makeUser("B"),c=await makeUser("C");
    const {id}=await makePlan(a,{capacity:2});await joinPlan(b,id);await joinWaitlist(c,id);
    await updatePlan(a,id,planInput({capacity:3}));expect((await waitState(c.id,id)).status).toBe("offered");
    await expectError(updatePlan(a,id,planInput({capacity:2})),"bad_request");
  });
  it("geeft een gereserveerde plek meteen door wanneer het account wordt verwijderd",async()=>{
    const [a,b,c]=await Promise.all(["Host","Eerste","Volgende"].map(n=>makeUser(n)));
    const {id}=await makePlan(a,{capacity:2});
    expect((await joinWaitlist(b,id)).status).toBe("offered");
    expect((await joinWaitlist(c,id)).status).toBe("waiting");
    await deleteAccount(b,"een-lang-wachtwoord");
    expect((await waitState(c.id,id)).status).toBe("offered");
    expect((await getPlanForViewer(a,id)).participantCount).toBe(1);
  });
});

describe("Nextlevel beschikbaarheid en warm welkom",()=>{
  it("houdt rooster privé en gebruikt beschikbaarheid, tempo en budget in aanbevelingen",async()=>{
    const a=await makeUser("Host"),b=await makeUser("Zoeker");const date=futureDate(3),weekday=new Date(date+"T12:00:00Z").getUTCDay()||7;
    await saveAvailability(b,{timezone:"Europe/Amsterdam",weekly:[{weekday,startTime:"09:00",endTime:"12:00"}],dateSlots:[]});
    await updatePreferences(b.id,{preferredEnergy:"calm",maxBudgetCents:1000});
    const {id}=await makePlan(a,{energyLevel:"calm",costType:"free"});
    const expensive=await makePlan(a,{costType:"amount",costAmount:"20"});
    expect((await getAvailability(a.id)).weekly).toEqual([]);
    expect((await tx(a.id,db=>db.query("SELECT * FROM availability_profiles WHERE user_id=$1",[b.id]))).rowCount).toBe(0);
    const results=await discoverPlans(b,{});expect(results.plans.map(p=>p.id)).not.toContain(expensive.id);
    expect(results.plans.find(p=>p.id===id)?.reasons).toContain("Past binnen je opgegeven beschikbaarheid");
    expect((await getOwnProfile(b.id))?.maxBudgetCents).toBe(1000);
    await updatePreferences(b.id,{maxBudgetCents:null});expect((await getOwnProfile(b.id))?.maxBudgetCents).toBeNull();
  });
  it("behandelt een budgetmaximum als harde grens en sluit onbekende eigen kosten uit",async()=>{
    const a=await makeUser("Host"),b=await makeUser("Budgetzoeker");
    const free=await makePlan(a,{costType:"free"});
    const exact=await makePlan(a,{costType:"amount",costAmount:"10.00"});
    const over=await makePlan(a,{costType:"amount",costAmount:"10.01"});
    const unknown=await makePlan(a,{costType:"own"});
    await updatePreferences(b.id,{maxBudgetCents:1000});
    const ids=(await discoverPlans(b,{})).plans.map(p=>p.id);
    expect(ids).toEqual(expect.arrayContaining([free.id,exact.id]));
    expect(ids).not.toContain(over.id);expect(ids).not.toContain(unknown.id);
    await updatePreferences(b.id,{maxBudgetCents:0});
    expect((await discoverPlans(b,{})).plans.map(p=>p.id)).toEqual([free.id]);
    await updatePreferences(b.id,{maxBudgetCents:null});
    expect((await discoverPlans(b,{})).plans.map(p=>p.id)).toContain(unknown.id);
  });
  it("handhaaft maximaal vijf en hostbelofte; eerste-keer en bevestiging zijn alleen host/eigen informatie",async()=>{
    const a=await makeUser("Host"),b=await makeUser("Eerste"),c=await makeUser("Ander");
    await expectError(makePlan(a,{firstTimerFriendly:true,hostCommitment:true,welcomeText:"Ik verwelkom iedereen",capacity:6}),"invalid_input");
    await expectError(makePlan(a,{firstTimerFriendly:true,hostCommitment:false,welcomeText:"Ik verwelkom iedereen"}),"invalid_input");
    const {id}=await makePlan(a,{firstTimerFriendly:true,hostCommitment:true,welcomeText:"Ik stel iedereen rustig aan elkaar voor",capacity:5});
    await joinPlan(b,id);await joinPlan(c,id);await updatePlanExperience(b,id,{firstTime:true});await confirmParticipation(b,id,{confirmed:true});
    expect((await getPlanForViewer(a,id)).participants?.find(p=>p.id===b.id)).toMatchObject({firstTime:true,confirmedAt:expect.any(String)});
    expect((await getPlanForViewer(c,id)).participants?.find(p=>p.id===b.id)).not.toHaveProperty("firstTime");
    expect((await tx(c.id,db=>db.query("SELECT * FROM participation_details WHERE user_id=$1",[b.id]))).rowCount).toBe(0);
    expect((await tx(c.id,db=>db.query("UPDATE plans SET title='Niet van mij' WHERE id=$1",[id]))).rowCount).toBe(0);
  });
  it("toont ook het 301e passende plan en ondersteunt bladeren",async()=>{
    const a=await makeUser("Host");const {id}=await makePlan(a);
    await owner.query(`INSERT INTO plans(organizer_id,title,description,category,tags,starts_at,ends_at,timezone,place_id,capacity,status)
      SELECT organizer_id,'Verder plan '||n,description,category,tags,starts_at+make_interval(mins=>n),ends_at+make_interval(mins=>n),timezone,place_id,capacity,status FROM plans CROSS JOIN generate_series(1,305) n WHERE id=$1`,[id]);
    const all=await discoverPlans(null,{radiusKm:null,page:4,limit:100});expect(all.total).toBe(306);expect(all.plans).toHaveLength(6);expect(all.hasMore).toBe(false);
    expect(parseDiscoverParams({pagina:"Infinity"}).page).toBe(1);
    expect((await discoverPlans(null,{radiusKm:null,page:Infinity,limit:Infinity})).plans).toHaveLength(60);
  });
});

async function group(){
  const [a,b,c]=await Promise.all(["Host","Deelnemer","Buitenstaander"].map(n=>makeUser(n)));
  const {id}=await makePlan(a,{capacity:4});await joinPlan(b,id);await joinPlan(c,id);await movePlanToPast(id);
  return {a,b,c,id};
}
describe("Nextlevel wederzijdse toestemming en kringen",()=>{
  it("maakt pas een kring bij twee opt-ins en houdt weigeringen privé, ook voor de host",async()=>{
    const {a,b,c,id}=await group();
    await reconnectAfterPlan(a,id,{attended:true,wantsAgain:false});
    expect((await reconnectAfterPlan(b,id,{attended:true,wantsAgain:true})).circleId).toBeNull();
    const result=await reconnectAfterPlan(c,id,{attended:true,wantsAgain:true});expect(result.circleId).toBeTruthy();
    const circle=await getCircle(b,result.circleId!);expect(circle.members.map(m=>m.userId).sort()).toEqual([b.id,c.id].sort());
    expect(await listCircles(a)).toEqual([]);await expectError(getCircle(a,circle.id),"not_found");
    expect((await tx(a.id,db=>db.query("SELECT user_id FROM plan_reconnections"))).rows.map(r=>r.user_id)).toEqual([a.id]);
    expect((await owner.query("SELECT attended,would_join_again FROM feedback WHERE plan_id=$1 AND user_id=$2",[id,b.id])).rows[0]).toEqual({attended:"yes",would_join_again:"yes"});
    await reconnectAfterPlan(b,id,{attended:true,wantsAgain:false});expect(await listCircles(b)).toEqual([]);expect((await getCircle(c,circle.id)).archived).toBe(true);
  });
  it("verhindert voorafgaande of ongefundeerde toestemming en sluit niet-deelnemers uit",async()=>{
    const a=await makeUser("Host"),b=await makeUser("GeenLid");const {id}=await makePlan(a);
    await expectError(reconnectAfterPlan(a,id,{attended:true,wantsAgain:true}),"not_finished");
    await movePlanToPast(id);await expectError(reconnectAfterPlan(b,id,{attended:true,wantsAgain:true}),"forbidden");
    await expectError(reconnectAfterPlan(a,id,{attended:false,wantsAgain:true}),"invalid_input");
  });
  it("intrekken werkt ook met eigen vervolgplannen en bewaart concepten zonder ze te publiceren",async()=>{
    const {a,b,c,id}=await group();
    await reconnectAfterPlan(a,id,{attended:true,wantsAgain:true});
    const circleId=(await reconnectAfterPlan(b,id,{attended:true,wantsAgain:true})).circleId!;
    await reconnectAfterPlan(c,id,{attended:true,wantsAgain:true});
    const hosted=await makePlan(a,{circleId,visibility:"circle"});await joinPlan(b,hosted.id);
    const draft=await makePlan(a,{circleId,visibility:"circle",publish:false});
    const other=await makePlan(b,{circleId,visibility:"circle",capacity:2});await joinPlan(a,other.id);await joinWaitlist(c,other.id);
    await reconnectAfterPlan(a,id,{attended:true,wantsAgain:false});
    expect(await listCircles(a)).toEqual([]);
    expect((await getPlanForViewer(b,hosted.id)).status).toBe("cancelled");
    expect((await getPlanForViewer(a,draft.id))).toMatchObject({status:"draft",circleId:null,visibility:"public"});
    expect((await discoverPlans(null,{radiusKm:null})).plans.map(p=>p.id)).not.toContain(draft.id);
    expect((await waitState(c.id,other.id)).status).toBe("offered");
    expect((await owner.query("SELECT type FROM notifications WHERE plan_id=$1 AND user_id=$2 AND type='plan_cancelled'",[hosted.id,b.id])).rowCount).toBe(1);
    expect((await owner.query("SELECT attended,would_join_again FROM feedback WHERE plan_id=$1 AND user_id=$2",[id,a.id])).rows[0]).toEqual({attended:"yes",would_join_again:"no"});
  });
  it("oude feedback maakt geen kringtoestemming en kan expliciete toestemming niet tegenspreken",async()=>{
    const {a,b,id}=await group();
    await submitFeedback(a,id,{attended:"yes",pleasant:"yes",wouldJoinAgain:"yes"});
    expect((await reconnectAfterPlan(b,id,{attended:true,wantsAgain:true})).circleId).toBeNull();
    const circleId=(await reconnectAfterPlan(a,id,{attended:true,wantsAgain:true})).circleId!;
    await expectError(submitFeedback(a,id,{attended:"no",wouldJoinAgain:"no"}),"use_reconnect");
    await submitFeedback(a,id,{pleasant:"neutral"});
    expect((await owner.query("SELECT attended,pleasant,would_join_again FROM feedback WHERE plan_id=$1 AND user_id=$2",[id,a.id])).rows[0]).toEqual({attended:"yes",pleasant:"neutral",would_join_again:"yes"});
    await leaveCircle(a,circleId);
    expect((await owner.query("SELECT would_join_again FROM feedback WHERE plan_id=$1 AND user_id=$2",[id,a.id])).rows[0].would_join_again).toBe("no");
  });
  it("kringzichtbaarheid geldt voor ontdekken, detail, privéchat en na verlaten",async()=>{
    const {a,b,c,id}=await group();await reconnectAfterPlan(a,id,{attended:true,wantsAgain:true});const circleId=(await reconnectAfterPlan(b,id,{attended:true,wantsAgain:true})).circleId!;
    const followup=await makePlan(a,{circleId,visibility:"circle"});await joinPlan(b,followup.id);
    await postMessage(a,followup.id,{clientId:randomUUID(),body:"Alleen voor de kring"});
    expect((await discoverPlans(c,{radiusKm:null})).plans.map(p=>p.id)).not.toContain(followup.id);
    await expectError(getPlanForViewer(c,followup.id),"not_found");await expectError(getPlanForViewer(null,followup.id),"not_found");
    await expectError(joinPlan(c,followup.id),"not_found");await expectError(listMessages(c,followup.id),"not_found");
    expect((await tx(c.id,db=>db.query("SELECT * FROM plans WHERE id=$1",[followup.id]))).rowCount).toBe(0);
    await movePlanToPast(followup.id);
    await owner.query("INSERT INTO admin_roles(user_id,role,granted_by) VALUES($1,'moderator',$2)",[b.id,a.id]);
    await leaveCircle(b,circleId);await expectError(getPlanForViewer(b,followup.id),"not_found");await expectError(listMessages(b,followup.id),"not_found");
    expect((await myPlans(b)).past.map(p=>p.id)).not.toContain(followup.id);
    expect((await listChats(b)).map(p=>p.planId)).not.toContain(followup.id);
  });
  it("datumprikker controleert lidmaatschap, opties, eigenaarschap en gesloten stemmen",async()=>{
    const {a,b,c,id}=await group();await reconnectAfterPlan(a,id,{attended:true,wantsAgain:true});const circleId=(await reconnectAfterPlan(b,id,{attended:true,wantsAgain:true})).circleId!;
    const options=[3,4].map(d=>({startsAt:new Date(Date.now()+d*86400000).toISOString(),endsAt:new Date(Date.now()+d*86400000+3600000).toISOString()}));
    const poll=await createCirclePoll(a,circleId,{question:"Wanneer spreken we af?",options});
    await expectError(voteCirclePoll(c,circleId,poll.id,{optionIds:[poll.options[0].id]}),"not_found");
    await expectError(voteCirclePoll(b,circleId,poll.id,{optionIds:[randomUUID()]}),"bad_request");
    const voted=await voteCirclePoll(b,circleId,poll.id,{optionIds:[poll.options[0].id,poll.options[0].id]});expect(voted.options[0]).toMatchObject({votes:1,viewerVoted:true});
    await expectError(renameCircle(b,circleId,{name:"Andere naam"}),"forbidden");
    await expectError(closeCirclePoll(b,circleId,poll.id,{closed:true}),"forbidden");
    await closeCirclePoll(a,circleId,poll.id,{closed:true});await expectError(voteCirclePoll(b,circleId,poll.id,{optionIds:[]}),"poll_closed");
  });
  it("export bevat eigen nieuwe gegevens en accountverwijdering draagt kringbeheer over",async()=>{
    const {a,b,id}=await group();await saveAvailability(a,{timezone:"Europe/Amsterdam",weekly:[],dateSlots:[]});
    await reconnectAfterPlan(a,id,{attended:true,wantsAgain:true});const circleId=(await reconnectAfterPlan(b,id,{attended:true,wantsAgain:true})).circleId!;
    const exported=await exportAccount(a);expect(exported.availability.timezone).toBe("Europe/Amsterdam");expect(exported.reconnectionPreferences).toHaveLength(1);expect(exported.circles).toHaveLength(1);
    await deleteAccount(a,"een-lang-wachtwoord");expect((await getCircle(b,circleId)).viewerRole).toBe("owner");
    expect((await owner.query("SELECT * FROM availability_profiles WHERE user_id=$1",[a.id])).rowCount).toBe(0);
  });
});
