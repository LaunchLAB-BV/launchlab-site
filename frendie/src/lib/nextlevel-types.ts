/** Shared transport types for the next-level Frendie flows. Private fields belong only to the current viewer. */
export type WeeklySlot = { weekday: number; startTime: string; endTime: string }; // 1=Monday, 7=Sunday
export type DateSlot = { date: string; startTime: string; endTime: string; available: boolean };
export type AvailabilityDto = { timezone: string; weekly: WeeklySlot[]; dateSlots: DateSlot[]; updatedAt: string | null };
export type AvailabilityInput = Pick<AvailabilityDto, "timezone" | "weekly" | "dateSlots">;
export type PlanMetadata = { firstTimerFriendly: boolean; welcomeText: string | null; hostCommitment: boolean; circleId: string | null; visibility: "public" | "circle" };
export type WaitlistStatus = "none" | "waiting" | "offered" | "accepted" | "expired" | "left" | "ineligible";
export type WaitlistDto = { status: WaitlistStatus; position: number | null; offerExpiresAt: string | null };
export type PlanExperienceDto = {
  planId: string; firstTime: boolean; confirmedAt: string | null; waitlist: WaitlistDto;
  attendance: { attended: boolean | null; wantsAgain: boolean | null; respondedAt: string | null };
  canRespondAfterPlan: boolean; circleId: string | null;
};
export type CircleSummary = { id: string; name: string; sourcePlanId: string | null; createdAt: string; archived: boolean; memberCount: number; viewerRole: "owner" | "member" };
export type CircleMember = { userId: string; displayName: string; role: "owner" | "member" };
export type PollOption = { id: string; startsAt: string; endsAt: string; label: string; votes: number; viewerVoted: boolean };
export type CirclePoll = { id: string; question: string; status: "open" | "closed"; createdAt: string; options: PollOption[] };
export type CirclePlanSummary = { id: string; title: string; startsAt: string; endsAt: string; timezone: string; status: string; visibility: "public" | "circle"; participantCount: number; capacity: number };
export type CircleDetail = CircleSummary & { members: CircleMember[]; polls: CirclePoll[]; plans: CirclePlanSummary[] };
export type CreatePollInput = { question: string; options: { startsAt: string; endsAt: string; label?: string }[] };
export type VoteInput = { optionIds: string[] };
export type NextlevelDashboard<TPlan = unknown> = {
  availability: AvailabilityDto; recommended: TPlan[]; upcoming: TPlan[]; circles: CircleSummary[];
  firstTimeCount: number; pendingFeedback: { id: string; title: string; endsAt: string }[];
};

/** API contract:
 * GET /api/availability -> AvailabilityDto; PUT or PATCH same -> AvailabilityDto (full replacement).
 * GET /api/plans/:id/experience -> PlanExperienceDto; PATCH { firstTime:boolean } -> PlanExperienceDto.
 * POST /api/plans/:id/confirm { confirmed:boolean } -> PlanExperienceDto.
 * POST /api/plans/:id/waitlist {} and DELETE same -> WaitlistDto; POST .../waitlist/accept {} -> {joined:true}.
 * POST /api/plans/:id/reconnect {attended:boolean,wantsAgain:boolean} -> PlanExperienceDto.
 *   wantsAgain=true is explicit consent to a private circle with other opted-in attendees of this plan.
 * GET /api/circles -> {circles:CircleSummary[]}; POST {sourcePlanId:string,name?:string} -> CircleDetail.
 * GET /api/circles/:id -> CircleDetail; PATCH {name:string} owner-only -> CircleDetail;
 * DELETE /api/circles/:id -> {left:true} (leaves own membership, never silently deletes other people's group).
 * POST /api/circles/:id/polls CreatePollInput -> CirclePoll.
 * POST /api/circles/:id/polls/:pollId/votes VoteInput -> CirclePoll (replace own votes).
 * PATCH /api/circles/:id/polls/:pollId {closed:true} owner or poll creator -> CirclePoll.
 * Follow-up plan: existing POST /api/plans with PlanMetadata.circleId and explicit visibility.
 * Server helpers: getNextlevelDashboard(user), getAvailability(user.id), listCircles(user), getCircle(user,id), getPlanExperience(user,id).
 */
