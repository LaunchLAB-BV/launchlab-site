-- Frendie – initieel schema.
-- Conventies:
--  * Alle tijden als timestamptz (UTC opgeslagen); weergave in de tijdzone van het plan.
--  * Publieke profielvelden (profiles) zijn gescheiden van accountgegevens (users).
--  * Exacte ontmoetingsplek staat apart (plan_meeting_details) en is met RLS afgeschermd.
--  * Verwijdergedrag staat per relatie gedocumenteerd (zie ook SPEC.md §Verwijderen).

CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- Accounts (privé) ----------
CREATE TABLE users (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email             citext NOT NULL UNIQUE,
  password_hash     text NOT NULL,
  email_verified_at timestamptz,
  restricted_at     timestamptz,          -- beperkt door moderatie: geen plannen maken/deelnemen/berichten
  restricted_reason text,
  is_demo           boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash   text PRIMARY KEY,           -- sha256 van het cookie-token; het token zelf wordt niet opgeslagen
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);

CREATE TABLE email_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     text NOT NULL CHECK (purpose IN ('verify', 'reset')),
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- Alleen voor ontwikkeling: mails die niet echt verzonden worden.
CREATE TABLE dev_outbox (
  id         bigserial PRIMARY KEY,
  to_email   text NOT NULL,
  subject    text NOT NULL,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------- Publiek profiel ----------
CREATE TABLE profiles (
  user_id                 uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name            text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 40),
  place_id                text,             -- globale plaats uit pilotconfig, geen adres
  bio                     text CHECK (bio IS NULL OR char_length(bio) <= 300),
  interests               text[] NOT NULL DEFAULT '{}',
  music_genres            text[] NOT NULL DEFAULT '{}',
  music_artists           text[] NOT NULL DEFAULT '{}',
  has_avatar              boolean NOT NULL DEFAULT false,
  age_confirmed_at        timestamptz,      -- zelfverklaring 18+, GEEN identiteitscontrole
  onboarding_completed_at timestamptz,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);

-- Privévoorkeuren (alleen voor de gebruiker zelf en de rangschikking).
CREATE TABLE preferences (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  group_size   text NOT NULL DEFAULT 'any' CHECK (group_size IN ('duo', 'small', 'larger', 'any')),
  availability text[] NOT NULL DEFAULT '{}',   -- weekday_day, weekday_evening, weekend_day, weekend_evening
  categories   text[] NOT NULL DEFAULT '{}',
  max_distance_km integer NOT NULL DEFAULT 25 CHECK (max_distance_km BETWEEN 1 AND 200),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE avatars (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data         bytea NOT NULL CHECK (octet_length(data) <= 1048576),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- ---------- Beheer ----------
-- Alleen via servercommando (npm run admin:grant) te zetten; nooit via profielupdate.
CREATE TABLE admin_roles (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  role       text NOT NULL CHECK (role IN ('moderator', 'admin')),
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by text NOT NULL
);

-- ---------- Plannen ----------
CREATE TABLE plans (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id           uuid REFERENCES users(id) ON DELETE SET NULL,  -- blijft bestaan (geannuleerd) als organisator account verwijdert
  title                  text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 80),
  description            text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 1000),
  category               text NOT NULL,
  tags                   text[] NOT NULL DEFAULT '{}',
  starts_at              timestamptz NOT NULL,
  ends_at                timestamptz NOT NULL,
  timezone               text NOT NULL DEFAULT 'Europe/Amsterdam',
  place_id               text NOT NULL,
  area_label             text CHECK (area_label IS NULL OR char_length(area_label) <= 60),
  capacity               integer NOT NULL DEFAULT 4 CHECK (capacity BETWEEN 2 AND 8),
  cost_type              text NOT NULL DEFAULT 'free' CHECK (cost_type IN ('free', 'own', 'amount')),
  cost_amount_cents      integer CHECK (cost_amount_cents IS NULL OR cost_amount_cents BETWEEN 0 AND 100000),
  energy_level           text NOT NULL DEFAULT 'medium' CHECK (energy_level IN ('calm', 'medium', 'active')),
  status                 text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
  is_demo                boolean NOT NULL DEFAULT false,
  hidden_at              timestamptz,      -- verborgen door moderatie
  cancelled_at           timestamptz,
  cancel_reason          text,
  material_change_at     timestamptz,      -- laatste wijziging van tijd of ontmoetingsplek
  material_change_fields text[] NOT NULL DEFAULT '{}',
  published_at           timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at),
  CHECK (ends_at - starts_at <= interval '24 hours'),
  CHECK ((cost_type = 'amount') = (cost_amount_cents IS NOT NULL))
);
CREATE INDEX plans_discover_idx ON plans(status, starts_at) WHERE hidden_at IS NULL;
CREATE INDEX plans_organizer_idx ON plans(organizer_id);
CREATE INDEX plans_place_idx ON plans(place_id);

-- Exacte openbare ontmoetingsplek: alleen voor actieve deelnemers (RLS).
CREATE TABLE plan_meeting_details (
  plan_id       uuid PRIMARY KEY REFERENCES plans(id) ON DELETE CASCADE,
  meeting_point text NOT NULL CHECK (char_length(meeting_point) BETWEEN 3 AND 200),
  practical_info text CHECK (practical_info IS NULL OR char_length(practical_info) <= 500),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- Eén rij per (plan, gebruiker). Status wisselt; voorkomt dubbele deelname.
CREATE TABLE participations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id        uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status         text NOT NULL CHECK (status IN ('active', 'left', 'removed')),
  role           text NOT NULL DEFAULT 'participant' CHECK (role IN ('organizer', 'participant')),
  joined_at      timestamptz NOT NULL DEFAULT now(),
  left_at        timestamptz,
  removed_by     uuid REFERENCES users(id) ON DELETE SET NULL,
  removed_reason text,
  UNIQUE (plan_id, user_id)
);
CREATE INDEX participations_user_idx ON participations(user_id, status);
CREATE INDEX participations_plan_active_idx ON participations(plan_id) WHERE status = 'active';

-- ---------- Chat ----------
CREATE TABLE messages (
  id         bigserial PRIMARY KEY,
  plan_id    uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  sender_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id  uuid NOT NULL,               -- idempotentiesleutel van de client; retry = zelfde sleutel
  body       text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, sender_id, client_id)
);
CREATE INDEX messages_plan_idx ON messages(plan_id, id);

-- ---------- Notificaties binnen de app ----------
CREATE TABLE notifications (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       text NOT NULL,
  plan_id    uuid REFERENCES plans(id) ON DELETE CASCADE,
  data       jsonb NOT NULL DEFAULT '{}',
  dedupe_key text,                         -- bv. 'chat:<plan>' zodat chatactiviteit één melding blijft
  read_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX notifications_dedupe_idx ON notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;
CREATE INDEX notifications_user_idx ON notifications(user_id, updated_at DESC);

-- ---------- Veiligheid ----------
CREATE TABLE blocks (
  blocker_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX blocks_blocked_idx ON blocks(blocked_id);

CREATE TABLE reports (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id        uuid REFERENCES users(id) ON DELETE SET NULL,   -- melding blijft bij verwijdering melder
  target_type        text NOT NULL CHECK (target_type IN ('user', 'plan', 'message')),
  target_user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  target_plan_id     uuid REFERENCES plans(id) ON DELETE SET NULL,
  target_message_id  bigint,                                         -- geen FK: bericht kan door bewaartermijn verdwijnen
  reason             text NOT NULL,
  details            text CHECK (details IS NULL OR char_length(details) <= 1000),
  evidence           jsonb,              -- momentopname (bv. berichttekst); apart bewaarbeleid
  evidence_purged_at timestamptz,
  status             text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  resolution_note    text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  closed_at          timestamptz
);
CREATE INDEX reports_status_idx ON reports(status, created_at);

CREATE TABLE feedback (
  plan_id          uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attended         text CHECK (attended IN ('yes', 'no')),
  pleasant         text CHECK (pleasant IN ('yes', 'neutral', 'no')),
  would_join_again text CHECK (would_join_again IN ('yes', 'maybe', 'no')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (plan_id, user_id)
);

CREATE TABLE admin_audit_log (
  id          bigserial PRIMARY KEY,
  actor_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  action      text NOT NULL,
  target_type text NOT NULL,
  target_id   text NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- ---------- Row Level Security ----------
-- De app zet per transactie: set_config('app.user_id', <uuid>, true).
CREATE FUNCTION app_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

-- SECURITY DEFINER zodat de controle zelf niet door RLS op andere tabellen wordt beperkt.
CREATE FUNCTION is_active_member(p_plan uuid, p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM participations
    WHERE plan_id = p_plan AND user_id = p_user AND status = 'active'
  )
$$;

CREATE FUNCTION chat_writable(p_plan uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM plans
    WHERE id = p_plan AND status = 'published' AND hidden_at IS NULL AND ends_at > now()
  )
$$;

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_meeting_details ENABLE ROW LEVEL SECURITY;

-- Lezen: alleen actieve deelnemers, en nooit berichten van iemand die de lezer heeft geblokkeerd.
-- Uitzondering: je eigen berichten blijven leesbaar voor je data-export (de app toont chats alleen aan actieve deelnemers).
CREATE POLICY messages_select ON messages FOR SELECT TO frendie_app
USING (
  sender_id = app_user_id()
  OR (
    is_active_member(plan_id, app_user_id())
    AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = app_user_id() AND b.blocked_id = messages.sender_id)
  )
);
-- Schrijven: alleen als jezelf, als actieve deelnemer, in een nog schrijfbare chat.
CREATE POLICY messages_insert ON messages FOR INSERT TO frendie_app
WITH CHECK (
  sender_id = app_user_id()
  AND is_active_member(plan_id, app_user_id())
  AND chat_writable(plan_id)
);

CREATE POLICY meeting_select ON plan_meeting_details FOR SELECT TO frendie_app
USING (is_active_member(plan_id, app_user_id()));
CREATE POLICY meeting_write ON plan_meeting_details FOR ALL TO frendie_app
USING (EXISTS (SELECT 1 FROM plans p WHERE p.id = plan_id AND p.organizer_id = app_user_id()))
WITH CHECK (EXISTS (SELECT 1 FROM plans p WHERE p.id = plan_id AND p.organizer_id = app_user_id()));

-- ---------- Rechten voor de app-rol ----------
GRANT USAGE ON SCHEMA public TO frendie_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO frendie_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO frendie_app;
-- De app mag beheerrollen lezen maar niet toekennen of wijzigen.
REVOKE INSERT, UPDATE, DELETE ON admin_roles FROM frendie_app;
-- Het beheerlog is alleen aanvullend.
REVOKE UPDATE, DELETE ON admin_audit_log FROM frendie_app;
-- Berichten worden alleen door de opruimtaak (eigenaar) verwijderd, of via cascade.
REVOKE UPDATE, DELETE ON messages FROM frendie_app;
