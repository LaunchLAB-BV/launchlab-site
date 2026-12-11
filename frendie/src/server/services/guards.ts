import { AppError } from "../errors";
import type { SessionUser } from "./auth";

/** Voorwaarden om iets te doen dat anderen raakt (plan maken, deelnemen, berichten sturen). */
export function assertCanParticipate(user: SessionUser) {
  if (!user.emailVerified) {
    throw new AppError(403, "email_unverified", "Bevestig eerst je e-mailadres via de link in je mail. Geen mail ontvangen? Vraag een nieuwe aan op je profiel.");
  }
  if (!user.onboarded) {
    throw new AppError(403, "not_onboarded", "Maak eerst je profiel af voordat je meedoet.");
  }
  if (user.restricted) {
    throw new AppError(403, "restricted", "Je account is tijdelijk beperkt door het Frendie-team. Neem contact op als je denkt dat dit niet klopt.");
  }
}

export function isModerator(user: SessionUser) {
  return user.adminRole === "moderator" || user.adminRole === "admin";
}
