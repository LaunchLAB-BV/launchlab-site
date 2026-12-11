import { z } from "zod";
import { AVAILABILITY_IDS, CATEGORY_IDS, INTEREST_IDS, MUSIC_GENRES } from "@/config/catalog";
import { isValidPlace, placeById } from "@/config/pilot";
import { tx } from "../db";
import { badRequest, notFound } from "../errors";

const displayName = z.string().trim().min(1, "Vul een voornaam of schermnaam in.").max(40, "Gebruik maximaal 40 tekens.");
const place = z.string().refine(isValidPlace, "Kies een plaats uit de lijst.");
const interests = z.array(z.string().refine((v) => INTEREST_IDS.includes(v))).max(15, "Kies maximaal 15 interesses.");
const genres = z.array(z.string().refine((v) => (MUSIC_GENRES as readonly string[]).includes(v))).max(8);
const artists = z.array(z.string().trim().min(1).max(60)).max(5, "Noem maximaal 5 artiesten.");
const bio = z.string().trim().max(300, "Houd je introductie onder de 300 tekens.").optional().nullable();
const groupSize = z.enum(["duo", "small", "larger", "any"]);
const availability = z.array(z.string().refine((v) => AVAILABILITY_IDS.includes(v))).max(4);
const categories = z.array(z.string().refine((v) => CATEGORY_IDS.includes(v))).max(11);

export const onboardingSchema = z.object({
  displayName,
  ageConfirmed: z.literal(true, { message: "Frendie is voor mensen van 18 jaar en ouder." }),
  placeId: place,
  interests: interests.default([]),
  musicGenres: genres.default([]),
  musicArtists: artists.default([]),
  groupSize: groupSize.default("any"),
  availability: availability.default([]),
  categories: categories.default([]),
  bio,
});

// Bewust GEEN rol-, e-mail- of moderatievelden: onbekende velden worden genegeerd (strip).
export const profileUpdateSchema = z.object({
  displayName: displayName.optional(),
  placeId: place.optional(),
  interests: interests.optional(),
  musicGenres: genres.optional(),
  musicArtists: artists.optional(),
  bio,
});

export const preferencesSchema = z.object({
  groupSize: groupSize.optional(),
  availability: availability.optional(),
  categories: categories.optional(),
  maxDistanceKm: z.number().int().min(1).max(200).optional(),
  preferredEnergy:z.enum(["any","calm","medium","active"]).optional(),
  maxBudgetCents:z.number().int().min(0).max(100000).nullable().optional(),
});

export async function completeOnboarding(userId: string, input: unknown) {
  const d = onboardingSchema.parse(input);
  await tx(userId, async (db) => {
    await db.query(
      `INSERT INTO profiles (user_id, display_name, place_id, bio, interests, music_genres, music_artists, age_confirmed_at, onboarding_completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())
       ON CONFLICT (user_id) DO UPDATE SET display_name = $2, place_id = $3, bio = $4, interests = $5,
         music_genres = $6, music_artists = $7, age_confirmed_at = coalesce(profiles.age_confirmed_at, now()),
         onboarding_completed_at = coalesce(profiles.onboarding_completed_at, now()), updated_at = now()`,
      [userId, d.displayName, d.placeId, d.bio || null, d.interests, d.musicGenres, d.musicArtists],
    );
    await db.query(
      `INSERT INTO preferences (user_id, group_size, availability, categories) VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id) DO UPDATE SET group_size = $2, availability = $3, categories = $4, updated_at = now()`,
      [userId, d.groupSize, d.availability, d.categories],
    );
  });
}

export async function updateProfile(userId: string, input: unknown) {
  const d = profileUpdateSchema.parse(input);
  await tx(userId, async (db) => {
    const { rowCount } = await db.query(
      `UPDATE profiles SET
         display_name = coalesce($2, display_name),
         place_id = coalesce($3, place_id),
         interests = coalesce($4, interests),
         music_genres = coalesce($5, music_genres),
         music_artists = coalesce($6, music_artists),
         bio = CASE WHEN $7::boolean THEN $8 ELSE bio END,
         updated_at = now()
       WHERE user_id = $1`,
      [userId, d.displayName ?? null, d.placeId ?? null, d.interests ?? null, d.musicGenres ?? null, d.musicArtists ?? null,
        d.bio !== undefined, d.bio || null],
    );
    if (!rowCount) throw badRequest("Maak eerst je profiel aan via de onboarding.");
  });
}

export async function updatePreferences(userId: string, input: unknown) {
  const d = preferencesSchema.parse(input);
  await tx(userId, async (db) => {
    await db.query(
      `INSERT INTO preferences (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`, [userId]);
    await db.query(
      `UPDATE preferences SET group_size = coalesce($2, group_size), availability = coalesce($3, availability),
         categories = coalesce($4, categories), max_distance_km = coalesce($5, max_distance_km),
         preferred_energy=coalesce($6,preferred_energy),max_budget_cents=CASE WHEN $7 THEN $8 ELSE max_budget_cents END,updated_at = now()
       WHERE user_id = $1`,
      [userId, d.groupSize ?? null, d.availability ?? null, d.categories ?? null, d.maxDistanceKm ?? null,d.preferredEnergy??null,d.maxBudgetCents!==undefined,d.maxBudgetCents??null],
    );
  });
}

export type OwnProfile = {
  userId: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  placeId: string | null;
  placeName: string | null;
  bio: string | null;
  interests: string[];
  musicGenres: string[];
  musicArtists: string[];
  hasAvatar: boolean;
  groupSize: "duo" | "small" | "larger" | "any";
  availability: string[];
  categories: string[];
  maxDistanceKm: number;
  preferredEnergy:"any"|"calm"|"medium"|"active";
  maxBudgetCents:number|null;
};

export async function getOwnProfile(userId: string): Promise<OwnProfile | null> {
  return tx(userId, async (db) => {
    const { rows } = await db.query(
      `SELECT u.email, u.email_verified_at, p.*, pr.group_size, pr.availability, pr.categories, pr.max_distance_km,pr.preferred_energy,pr.max_budget_cents
         FROM users u LEFT JOIN profiles p ON p.user_id = u.id LEFT JOIN preferences pr ON pr.user_id = u.id
        WHERE u.id = $1`,
      [userId],
    );
    const r = rows[0];
    if (!r || !r.display_name) return null;
    return {
      userId, email: r.email, emailVerified: Boolean(r.email_verified_at), displayName: r.display_name,
      placeId: r.place_id, placeName: placeById(r.place_id)?.name ?? null, bio: r.bio, interests: r.interests,
      musicGenres: r.music_genres, musicArtists: r.music_artists, hasAvatar: r.has_avatar,
      groupSize: r.group_size ?? "any", availability: r.availability ?? [], categories: r.categories ?? [],
      maxDistanceKm: r.max_distance_km ?? 25,
      preferredEnergy:r.preferred_energy??"any",maxBudgetCents:r.max_budget_cents??null,
    };
  });
}

export type PublicProfile = {
  userId: string;
  displayName: string;
  placeName: string | null;
  bio: string | null;
  interests: string[];
  musicGenres: string[];
  musicArtists: string[];
  hasAvatar: boolean;
  memberSince: string;
  blockedByMe: boolean;
};

/**
 * Publiek profiel: alleen publieke velden. Nooit e-mail, voorkeuren of moderatiegegevens.
 * Niet zichtbaar als de bekeken persoon de kijker heeft geblokkeerd.
 */
export async function getPublicProfile(viewerId: string, userId: string): Promise<PublicProfile> {
  if (!z.string().uuid().safeParse(userId).success) throw notFound("Dit profiel is niet beschikbaar.");
  return tx(viewerId, async (db) => {
    const { rows } = await db.query(
      `SELECT p.user_id, p.display_name, p.place_id, p.bio, p.interests, p.music_genres, p.music_artists, p.has_avatar, p.created_at,
              EXISTS (SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = p.user_id) AS blocked_by_me,
              EXISTS (SELECT 1 FROM blocks WHERE blocker_id = p.user_id AND blocked_id = $1) AS blocked_me
         FROM profiles p WHERE p.user_id = $2 AND p.onboarding_completed_at IS NOT NULL`,
      [viewerId, userId],
    );
    const r = rows[0];
    if (!r || r.blocked_me) throw notFound("Dit profiel is niet beschikbaar.");
    return {
      userId: r.user_id, displayName: r.display_name, placeName: placeById(r.place_id)?.name ?? null, bio: r.bio,
      interests: r.interests, musicGenres: r.music_genres, musicArtists: r.music_artists, hasAvatar: r.has_avatar,
      memberSince: r.created_at.toISOString(), blockedByMe: r.blocked_by_me,
    };
  });
}

// ---------- Profielfoto ----------
const MAX_AVATAR = 1024 * 1024;
function sniffImage(buf: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length > 12 && buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  return null;
}

export async function setAvatar(userId: string, buf: Buffer) {
  if (buf.length > MAX_AVATAR) throw badRequest("Deze foto is groter dan 1 MB. Kies een kleinere foto.");
  const type = sniffImage(buf);
  if (!type) throw badRequest("Gebruik een JPG-, PNG- of WebP-foto.");
  await tx(userId, async (db) => {
    await db.query(
      `INSERT INTO avatars (user_id, content_type, data) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET content_type = $2, data = $3, updated_at = now()`,
      [userId, type, buf],
    );
    await db.query("UPDATE profiles SET has_avatar = true, updated_at = now() WHERE user_id = $1", [userId]);
  });
}

export async function deleteAvatar(userId: string) {
  await tx(userId, async (db) => {
    await db.query("DELETE FROM avatars WHERE user_id = $1", [userId]);
    await db.query("UPDATE profiles SET has_avatar = false, updated_at = now() WHERE user_id = $1", [userId]);
  });
}

export async function getAvatar(viewerId: string, userId: string) {
  if (!z.string().uuid().safeParse(userId).success) throw notFound();
  return tx(viewerId, async (db) => {
    const { rows } = await db.query(
      `SELECT a.content_type, a.data FROM avatars a
        WHERE a.user_id = $2 AND NOT EXISTS (SELECT 1 FROM blocks WHERE blocker_id = $2 AND blocked_id = $1)`,
      [viewerId, userId],
    );
    return rows[0] ? { contentType: rows[0].content_type as string, data: rows[0].data as Buffer } : null;
  });
}
