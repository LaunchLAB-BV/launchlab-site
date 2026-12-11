-- Private availability, explicit follow-up consent, circles and capacity-reserving waitlists.
ALTER TABLE preferences ADD COLUMN preferred_energy text NOT NULL DEFAULT 'any' CHECK (preferred_energy IN ('any','calm','medium','active'));
ALTER TABLE preferences ADD COLUMN max_budget_cents integer CHECK (max_budget_cents BETWEEN 0 AND 100000);

CREATE TABLE availability_profiles (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  timezone text NOT NULL DEFAULT 'Europe/Amsterdam',
  weekly jsonb NOT NULL DEFAULT '[]', date_slots jsonb NOT NULL DEFAULT '[]',
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (jsonb_typeof(weekly)='array' AND jsonb_typeof(date_slots)='array')
);
ALTER TABLE availability_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY availability_own ON availability_profiles FOR ALL TO frendie_app USING (user_id=app_user_id()) WITH CHECK (user_id=app_user_id());

CREATE TABLE participation_details (
  plan_id uuid NOT NULL, user_id uuid NOT NULL, first_time boolean NOT NULL DEFAULT false,
  confirmed_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(plan_id,user_id),
  FOREIGN KEY(plan_id,user_id) REFERENCES participations(plan_id,user_id) ON DELETE CASCADE
);
ALTER TABLE participation_details ENABLE ROW LEVEL SECURITY;
CREATE POLICY participant_details_read ON participation_details FOR SELECT TO frendie_app
  USING(user_id=app_user_id() OR EXISTS(SELECT 1 FROM plans p WHERE p.id=plan_id AND p.organizer_id=app_user_id()));
CREATE POLICY participant_details_insert ON participation_details FOR INSERT TO frendie_app WITH CHECK(user_id=app_user_id());
CREATE POLICY participant_details_update ON participation_details FOR UPDATE TO frendie_app USING(user_id=app_user_id()) WITH CHECK(user_id=app_user_id());

CREATE TABLE plan_reconnections (
  plan_id uuid NOT NULL, user_id uuid NOT NULL, attended boolean NOT NULL, wants_again boolean NOT NULL,
  responded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(plan_id,user_id),
  FOREIGN KEY(plan_id,user_id) REFERENCES participations(plan_id,user_id) ON DELETE CASCADE,
  CHECK(NOT wants_again OR attended)
);
ALTER TABLE plan_reconnections ENABLE ROW LEVEL SECURITY;
CREATE POLICY reconnect_own ON plan_reconnections FOR ALL TO frendie_app USING(user_id=app_user_id()) WITH CHECK(user_id=app_user_id());

CREATE TABLE circles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(char_length(name) BETWEEN 2 AND 80),
  source_plan_id uuid UNIQUE REFERENCES plans(id) ON DELETE SET NULL,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  archived boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE circle_members (
  circle_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK(role IN ('owner','member')), joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(circle_id,user_id)
);
CREATE UNIQUE INDEX circle_one_owner ON circle_members(circle_id) WHERE role='owner';
CREATE FUNCTION maintain_circle_after_member_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE successor uuid;
BEGIN
 PERFORM 1 FROM circles WHERE id=OLD.circle_id FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM circle_members WHERE circle_id=OLD.circle_id AND role='owner') THEN
  SELECT user_id INTO successor FROM circle_members WHERE circle_id=OLD.circle_id ORDER BY joined_at,user_id LIMIT 1;
  UPDATE circle_members SET role='owner' WHERE circle_id=OLD.circle_id AND user_id=successor;
 END IF;
 UPDATE circles SET archived=(SELECT count(*)<2 FROM circle_members WHERE circle_id=OLD.circle_id) WHERE id=OLD.circle_id;
 RETURN OLD;
END $$;
CREATE TRIGGER circle_member_deleted AFTER DELETE ON circle_members FOR EACH ROW EXECUTE FUNCTION maintain_circle_after_member_delete();
CREATE FUNCTION is_circle_member(c uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM circle_members WHERE circle_id=c AND user_id=u)
$$;
CREATE FUNCTION is_circle_owner(c uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM circle_members WHERE circle_id=c AND user_id=u AND role='owner')
$$;
CREATE FUNCTION is_frendie_moderator(u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM admin_roles WHERE user_id=u)
$$;
ALTER TABLE circles ENABLE ROW LEVEL SECURITY;
CREATE POLICY circle_read ON circles FOR SELECT TO frendie_app USING(is_circle_member(id,app_user_id()));
CREATE POLICY circle_update ON circles FOR UPDATE TO frendie_app USING(is_circle_owner(id,app_user_id())) WITH CHECK(is_circle_owner(id,app_user_id()));
ALTER TABLE circle_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY circle_members_read ON circle_members FOR SELECT TO frendie_app USING(is_circle_member(circle_id,app_user_id()));
-- Lock the source before the circle, matching the consent reconciliation order.
-- Create/update/leave actions use this bounded lock to serialize membership changes.
CREATE FUNCTION lock_circle_for_member(c uuid) RETURNS SETOF circles LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE source_id uuid;
BEGIN
 IF NOT is_circle_member(c,app_user_id()) THEN RETURN; END IF;
 SELECT source_plan_id INTO source_id FROM circles WHERE id=c;
 IF source_id IS NOT NULL THEN PERFORM 1 FROM plans WHERE id=source_id FOR UPDATE; END IF;
 PERFORM 1 FROM circles WHERE id=c FOR UPDATE;
 RETURN QUERY SELECT * FROM circles WHERE id=c AND is_circle_member(c,app_user_id());
END $$;

ALTER TABLE plans ADD COLUMN first_timer_friendly boolean NOT NULL DEFAULT false;
ALTER TABLE plans ADD COLUMN welcome_text text CHECK(char_length(welcome_text)<=400);
ALTER TABLE plans ADD COLUMN host_commitment boolean NOT NULL DEFAULT false;
ALTER TABLE plans ADD COLUMN circle_id uuid REFERENCES circles(id) ON DELETE SET NULL;
ALTER TABLE plans ADD COLUMN visibility text NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','circle'));
ALTER TABLE plans ADD CONSTRAINT newcomer_host CHECK(NOT first_timer_friendly OR (capacity<=5 AND host_commitment AND char_length(coalesce(welcome_text,''))>=10));
ALTER TABLE plans ADD CONSTRAINT circle_visibility CHECK(visibility='public' OR circle_id IS NOT NULL);
CREATE INDEX plans_circle_idx ON plans(circle_id,starts_at) WHERE circle_id IS NOT NULL;

CREATE FUNCTION can_access_plan(p uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
  SELECT EXISTS(SELECT 1 FROM plans WHERE id=p AND (visibility='public' OR is_circle_member(circle_id,u) OR is_frendie_moderator(u)))
$$;
ALTER TABLE plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_scope_select ON plans FOR SELECT TO frendie_app USING(visibility='public' OR is_circle_member(circle_id,app_user_id()) OR is_frendie_moderator(app_user_id()));
-- Mutations require ownership even under the restricted app role. Participant row locks use a bounded function below.
CREATE POLICY plan_scope_insert ON plans FOR INSERT TO frendie_app WITH CHECK(organizer_id=app_user_id() AND (circle_id IS NULL OR is_circle_member(circle_id,app_user_id())));
CREATE POLICY plan_scope_update ON plans FOR UPDATE TO frendie_app USING(organizer_id=app_user_id() OR is_frendie_moderator(app_user_id()))
 WITH CHECK((organizer_id=app_user_id() OR is_frendie_moderator(app_user_id())) AND (visibility='public' OR is_circle_member(circle_id,app_user_id()) OR is_frendie_moderator(app_user_id())));
CREATE POLICY plan_scope_delete ON plans FOR DELETE TO frendie_app USING(organizer_id=app_user_id() OR is_frendie_moderator(app_user_id()));
CREATE FUNCTION lock_plan_for_viewer(p uuid) RETURNS SETOF plans LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT pl.* FROM plans pl WHERE pl.id=p AND app_user_id() IS NOT NULL AND can_access_plan(p,app_user_id())
 AND (pl.status<>'draft' OR pl.organizer_id=app_user_id())
 AND (pl.hidden_at IS NULL OR pl.organizer_id=app_user_id() OR is_active_member(p,app_user_id()) OR is_frendie_moderator(app_user_id())) FOR UPDATE
$$;
CREATE POLICY meeting_circle_scope ON plan_meeting_details AS RESTRICTIVE FOR SELECT TO frendie_app USING(can_access_plan(plan_id,app_user_id()));
CREATE POLICY message_circle_scope ON messages AS RESTRICTIVE FOR SELECT TO frendie_app USING(sender_id=app_user_id() OR can_access_plan(plan_id,app_user_id()));
CREATE POLICY message_circle_insert ON messages AS RESTRICTIVE FOR INSERT TO frendie_app WITH CHECK(can_access_plan(plan_id,app_user_id()));

CREATE TABLE plan_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), plan_id uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status text NOT NULL CHECK(status IN ('waiting','offered','accepted','expired','left','ineligible')),
  queued_at timestamptz NOT NULL DEFAULT now(), offer_expires_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(plan_id,user_id), CHECK((status='offered')=(offer_expires_at IS NOT NULL))
);
CREATE INDEX waitlist_queue_idx ON plan_waitlist(plan_id,queued_at,id) WHERE status IN ('waiting','offered');
ALTER TABLE plan_waitlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY waitlist_own ON plan_waitlist FOR SELECT TO frendie_app USING(user_id=app_user_id());
CREATE POLICY waitlist_insert ON plan_waitlist FOR INSERT TO frendie_app WITH CHECK(user_id=app_user_id());
CREATE POLICY waitlist_update ON plan_waitlist FOR UPDATE TO frendie_app USING(user_id=app_user_id()) WITH CHECK(user_id=app_user_id());

CREATE FUNCTION waitlist_user_eligible(p uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM users a JOIN profiles pr ON pr.user_id=a.id JOIN plans pl ON pl.id=p
  WHERE a.id=u AND a.email_verified_at IS NOT NULL AND a.restricted_at IS NULL AND pr.onboarding_completed_at IS NOT NULL
  AND pl.status='published' AND pl.hidden_at IS NULL AND pl.starts_at>now() AND (pl.visibility='public' OR is_circle_member(pl.circle_id,u))
  AND NOT EXISTS(SELECT 1 FROM participations x WHERE x.plan_id=p AND x.user_id=u AND x.status IN ('active','removed'))
  AND NOT EXISTS(SELECT 1 FROM participations x JOIN blocks b ON (b.blocker_id=u AND b.blocked_id=x.user_id) OR (b.blocked_id=u AND b.blocker_id=x.user_id)
   WHERE x.plan_id=p AND x.status='active'))
$$;
-- Process writes run through this bounded function so other people's queue rows stay private under RLS.
CREATE FUNCTION process_plan_waitlist(p uuid) RETURNS TABLE(user_id uuid,event text) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE pl plans%ROWTYPE; w plan_waitlist%ROWTYPE; slots integer;
BEGIN
 SELECT * INTO pl FROM plans WHERE id=p FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 FOR w IN SELECT * FROM plan_waitlist q WHERE q.plan_id=p AND q.status IN ('waiting','offered') ORDER BY q.queued_at,q.id LOOP
  IF w.status='offered' AND w.offer_expires_at<=now() THEN
   UPDATE plan_waitlist SET status='expired',offer_expires_at=NULL,updated_at=now() WHERE id=w.id;
   user_id:=w.user_id; event:='expired'; RETURN NEXT;
  ELSIF NOT waitlist_user_eligible(p,w.user_id) THEN
   UPDATE plan_waitlist SET status='ineligible',offer_expires_at=NULL,updated_at=now() WHERE id=w.id;
  END IF;
 END LOOP;
 -- Rotate bounded background batches even while a full plan has no status changes.
 UPDATE plan_waitlist SET updated_at=now() WHERE plan_id=p AND status IN ('waiting','offered');
 IF pl.status<>'published' OR pl.hidden_at IS NOT NULL OR pl.starts_at<=now() THEN RETURN; END IF;
 SELECT pl.capacity-(SELECT count(*) FROM participations a WHERE a.plan_id=p AND a.status='active')
                   -(SELECT count(*) FROM plan_waitlist q WHERE q.plan_id=p AND q.status='offered' AND q.offer_expires_at>now()) INTO slots;
 IF slots<=0 THEN RETURN; END IF;
 FOR w IN SELECT * FROM plan_waitlist q WHERE q.plan_id=p AND q.status='waiting' ORDER BY q.queued_at,q.id LIMIT slots LOOP
  UPDATE plan_waitlist SET status='offered',offer_expires_at=least(now()+interval '2 hours',pl.starts_at),updated_at=now() WHERE id=w.id;
  user_id:=w.user_id; event:='offered'; RETURN NEXT;
 END LOOP;
END $$;
CREATE FUNCTION plan_reserved_places(p uuid,except_user uuid DEFAULT NULL) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT count(*)::integer FROM plan_waitlist WHERE plan_id=p AND status='offered' AND offer_expires_at>now() AND (except_user IS NULL OR user_id<>except_user)
$$;
CREATE FUNCTION my_waitlist_position(p uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT CASE WHEN mine.status='waiting' THEN (SELECT count(*)::integer FROM plan_waitlist q WHERE q.plan_id=p AND q.status='waiting' AND (q.queued_at,q.id)<=(mine.queued_at,mine.id)) ELSE NULL END
 FROM plan_waitlist mine WHERE mine.plan_id=p AND mine.user_id=app_user_id()
$$;
CREATE FUNCTION pending_waitlist_plan_ids() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT plan_id FROM plan_waitlist WHERE status IN ('waiting','offered') GROUP BY plan_id ORDER BY min(updated_at) LIMIT 500
$$;

CREATE TABLE circle_polls (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), circle_id uuid NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
 created_by uuid REFERENCES users(id) ON DELETE SET NULL, question text NOT NULL CHECK(char_length(question) BETWEEN 3 AND 150),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE circle_poll_options (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), poll_id uuid NOT NULL REFERENCES circle_polls(id) ON DELETE CASCADE,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, label text NOT NULL DEFAULT '' CHECK(char_length(label)<=80),
 UNIQUE(poll_id,id), CHECK(ends_at>starts_at)
);
CREATE TABLE circle_poll_votes (
 poll_id uuid NOT NULL, option_id uuid NOT NULL, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(option_id,user_id),
 FOREIGN KEY(poll_id,option_id) REFERENCES circle_poll_options(poll_id,id) ON DELETE CASCADE
);
CREATE FUNCTION can_access_circle_poll(p uuid,u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM circle_polls WHERE id=p AND is_circle_member(circle_id,u))
$$;
ALTER TABLE circle_polls ENABLE ROW LEVEL SECURITY;
CREATE POLICY poll_read ON circle_polls FOR SELECT TO frendie_app USING(is_circle_member(circle_id,app_user_id()));
CREATE POLICY poll_insert ON circle_polls FOR INSERT TO frendie_app WITH CHECK(created_by=app_user_id() AND is_circle_member(circle_id,app_user_id()));
CREATE POLICY poll_update ON circle_polls FOR UPDATE TO frendie_app USING(created_by=app_user_id() OR is_circle_owner(circle_id,app_user_id())) WITH CHECK(is_circle_member(circle_id,app_user_id()));
ALTER TABLE circle_poll_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY option_read ON circle_poll_options FOR SELECT TO frendie_app USING(can_access_circle_poll(poll_id,app_user_id()));
CREATE POLICY option_insert ON circle_poll_options FOR INSERT TO frendie_app WITH CHECK(EXISTS(SELECT 1 FROM circle_polls p WHERE p.id=poll_id AND p.created_by=app_user_id()));
ALTER TABLE circle_poll_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY votes_read ON circle_poll_votes FOR SELECT TO frendie_app USING(can_access_circle_poll(poll_id,app_user_id()));
CREATE POLICY votes_insert ON circle_poll_votes FOR INSERT TO frendie_app WITH CHECK(user_id=app_user_id() AND can_access_circle_poll(poll_id,app_user_id()) AND EXISTS(SELECT 1 FROM circle_polls p WHERE p.id=poll_id AND p.status='open'));
CREATE POLICY votes_delete ON circle_poll_votes FOR DELETE TO frendie_app USING(user_id=app_user_id());
CREATE FUNCTION replace_circle_votes(p uuid,choices uuid[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE poll circle_polls%ROWTYPE; uid uuid:=app_user_id(); c uuid;
BEGIN
 SELECT circle_id INTO c FROM circle_polls WHERE id=p;
 PERFORM 1 FROM lock_circle_for_member(c);
 IF NOT FOUND THEN RAISE EXCEPTION 'Deze datumprikker is niet beschikbaar.' USING ERRCODE='P0001'; END IF;
 SELECT * INTO poll FROM circle_polls WHERE id=p FOR UPDATE;
 IF NOT FOUND OR NOT is_circle_member(poll.circle_id,uid) THEN RAISE EXCEPTION 'Deze datumprikker is niet beschikbaar.' USING ERRCODE='P0001'; END IF;
 IF poll.status<>'open' THEN RAISE EXCEPTION 'Deze datumprikker is gesloten.' USING ERRCODE='P0001'; END IF;
 IF cardinality(choices)>10 OR EXISTS(SELECT 1 FROM unnest(choices) x WHERE NOT EXISTS(SELECT 1 FROM circle_poll_options o WHERE o.poll_id=p AND o.id=x)) THEN
  RAISE EXCEPTION 'Kies geldige datums uit deze datumprikker.' USING ERRCODE='P0001'; END IF;
 DELETE FROM circle_poll_votes WHERE poll_id=p AND user_id=uid;
 INSERT INTO circle_poll_votes(poll_id,option_id,user_id) SELECT p,x,uid FROM unnest(choices) x ON CONFLICT DO NOTHING;
END $$;

-- Only mutually consenting, self-reported attendees enter a circle. Declines never leave this function.
CREATE FUNCTION reconcile_plan_circle(p uuid) RETURNS TABLE(circle_id uuid,added_user_id uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE pl plans%ROWTYPE; c uuid; candidate record; chosen uuid[]:='{}'; uid uuid; first_uid uuid;
BEGIN
 SELECT * INTO pl FROM plans WHERE id=p FOR UPDATE;
 IF NOT FOUND OR pl.status NOT IN ('published','completed') OR pl.ends_at>now() THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM plan_reconnections r WHERE r.plan_id=p AND r.user_id=app_user_id() AND r.attended AND r.wants_again) THEN RETURN; END IF;
 SELECT id INTO c FROM circles WHERE source_plan_id=p;
 IF c IS NOT NULL THEN SELECT coalesce(array_agg(m.user_id),'{}') INTO chosen FROM circle_members m WHERE m.circle_id=c; END IF;
 FOR candidate IN SELECT r.user_id FROM plan_reconnections r JOIN participations pa ON pa.plan_id=r.plan_id AND pa.user_id=r.user_id
  JOIN users u ON u.id=r.user_id WHERE r.plan_id=p AND r.attended AND r.wants_again AND pa.status='active' AND u.restricted_at IS NULL
  ORDER BY r.responded_at,r.user_id LOOP
  IF NOT candidate.user_id=ANY(chosen) AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.blocker_id=candidate.user_id AND b.blocked_id=ANY(chosen)) OR (b.blocked_id=candidate.user_id AND b.blocker_id=ANY(chosen))) THEN
   chosen:=array_append(chosen,candidate.user_id);
  END IF;
 END LOOP;
 IF cardinality(chosen)<2 THEN RETURN; END IF;
 IF c IS NULL THEN
  first_uid:=chosen[1];
  INSERT INTO circles(name,source_plan_id,created_by) VALUES(left('Samen · '||pl.title,80),p,first_uid) RETURNING id INTO c;
 END IF;
 FOREACH uid IN ARRAY chosen LOOP
  INSERT INTO circle_members(circle_id,user_id,role) VALUES(c,uid,CASE WHEN NOT EXISTS(SELECT 1 FROM circle_members m WHERE m.circle_id=c AND m.role='owner') THEN 'owner' ELSE 'member' END) ON CONFLICT DO NOTHING;
  IF FOUND THEN circle_id:=c; added_user_id:=uid; RETURN NEXT; END IF;
 END LOOP;
 UPDATE circles SET archived=false WHERE id=c;
END $$;

CREATE FUNCTION leave_circle(c uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE uid uuid:=app_user_id(); successor uuid;
BEGIN
 PERFORM 1 FROM circles WHERE id=c FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM circle_members WHERE circle_id=c AND user_id=uid) THEN RETURN; END IF;
 IF EXISTS(SELECT 1 FROM plans WHERE circle_id=c AND organizer_id=uid AND status IN ('draft','published') AND ends_at>now()) THEN
  RAISE EXCEPTION 'Annuleer of rond eerst je eigen plannen in deze kring af.' USING ERRCODE='P0001';
 END IF;
 UPDATE participations pa SET status='left',left_at=now() FROM plans p WHERE pa.plan_id=p.id AND p.circle_id=c AND p.visibility='circle' AND pa.user_id=uid AND pa.status='active' AND p.ends_at>now();
 DELETE FROM circle_poll_votes v USING circle_polls p WHERE v.poll_id=p.id AND p.circle_id=c AND v.user_id=uid;
 UPDATE plan_reconnections r SET wants_again=false,responded_at=now() FROM circles x WHERE x.id=c AND x.source_plan_id=r.plan_id AND r.user_id=uid;
 UPDATE feedback f SET would_join_again='no' FROM circles x WHERE x.id=c AND x.source_plan_id=f.plan_id AND f.user_id=uid;
 DELETE FROM circle_members WHERE circle_id=c AND user_id=uid;
 IF NOT EXISTS(SELECT 1 FROM circle_members WHERE circle_id=c AND role='owner') THEN
  SELECT user_id INTO successor FROM circle_members WHERE circle_id=c ORDER BY joined_at,user_id LIMIT 1;
  UPDATE circle_members SET role='owner' WHERE circle_id=c AND user_id=successor;
 END IF;
 UPDATE circles SET archived=(SELECT count(*)<2 FROM circle_members WHERE circle_id=c) WHERE id=c;
END $$;

GRANT SELECT,INSERT,UPDATE,DELETE ON availability_profiles,participation_details,plan_reconnections,plan_waitlist,circle_polls,circle_poll_options,circle_poll_votes TO frendie_app;
GRANT SELECT,UPDATE ON circles TO frendie_app;
GRANT SELECT ON circle_members TO frendie_app;
REVOKE ALL ON FUNCTION process_plan_waitlist(uuid),reconcile_plan_circle(uuid),leave_circle(uuid),replace_circle_votes(uuid,uuid[]),lock_plan_for_viewer(uuid),lock_circle_for_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION process_plan_waitlist(uuid),reconcile_plan_circle(uuid),leave_circle(uuid),replace_circle_votes(uuid,uuid[]),lock_plan_for_viewer(uuid),lock_circle_for_member(uuid) TO frendie_app;
