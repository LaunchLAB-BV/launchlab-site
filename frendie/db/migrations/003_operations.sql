-- Opt-in kanalen, duurzame bezorging, productmeting en moderatieberoep.
CREATE TABLE notification_preferences (
 user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 email boolean NOT NULL DEFAULT false, push boolean NOT NULL DEFAULT false,
 reminders boolean NOT NULL DEFAULT true, quiet_start time NOT NULL DEFAULT '22:00', quiet_end time NOT NULL DEFAULT '08:00',
 analytics boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY preferences_own ON notification_preferences FOR ALL TO frendie_app USING(user_id=app_user_id()) WITH CHECK(user_id=app_user_id());

CREATE TABLE push_subscriptions (
 endpoint text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 p256dh text NOT NULL, auth text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_user_idx ON push_subscriptions(user_id);
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY push_own ON push_subscriptions FOR ALL TO frendie_app USING(user_id=app_user_id()) WITH CHECK(user_id=app_user_id());

CREATE TABLE plan_notification_preferences (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, plan_id uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
 muted boolean NOT NULL DEFAULT false, PRIMARY KEY(user_id,plan_id)
);
ALTER TABLE plan_notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY plan_notification_own ON plan_notification_preferences FOR ALL TO frendie_app USING(user_id=app_user_id()) WITH CHECK(user_id=app_user_id());

CREATE TABLE notification_deliveries (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 notification_id bigint NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 channel text NOT NULL CHECK(channel IN('email','push')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','sending','sent','failed','skipped','preview')),
 attempts integer NOT NULL DEFAULT 0, locked_at timestamptz, next_attempt_at timestamptz NOT NULL DEFAULT now(),
 last_error_code text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(notification_id,channel)
);
CREATE INDEX notification_delivery_due ON notification_deliveries(next_attempt_at) WHERE status IN('pending','sending');
ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY delivery_own_read ON notification_deliveries FOR SELECT TO frendie_app USING(user_id=app_user_id() OR is_frendie_moderator(app_user_id()));

CREATE FUNCTION queue_notification_delivery() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE pref notification_preferences%ROWTYPE; channel_name text;
BEGIN
 IF NEW.read_at IS NOT NULL THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND (OLD.read_at IS NULL OR NEW.updated_at=OLD.updated_at) THEN RETURN NEW; END IF;
 SELECT * INTO pref FROM notification_preferences WHERE user_id=NEW.user_id;
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF NEW.type='plan_reminder' AND NOT pref.reminders THEN RETURN NEW; END IF;
 IF NEW.type='chat_activity' AND EXISTS(SELECT 1 FROM plan_notification_preferences WHERE user_id=NEW.user_id AND plan_id=NEW.plan_id AND muted) THEN RETURN NEW; END IF;
 FOREACH channel_name IN ARRAY ARRAY['email','push'] LOOP
  IF (channel_name='email' AND pref.email) OR (channel_name='push' AND pref.push) THEN
   INSERT INTO notification_deliveries(notification_id,user_id,channel) VALUES(NEW.id,NEW.user_id,channel_name)
   ON CONFLICT(notification_id,channel) DO UPDATE SET status='pending',attempts=0,next_attempt_at=now(),locked_at=NULL,last_error_code=NULL,updated_at=now()
   WHERE notification_deliveries.status NOT IN('pending','sending') AND notification_deliveries.updated_at<now()-interval '15 minutes';
  END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER notification_delivery_queue AFTER INSERT OR UPDATE ON notifications FOR EACH ROW EXECUTE FUNCTION queue_notification_delivery();

CREATE TABLE rate_limit_buckets (key_hash text NOT NULL, window_start bigint NOT NULL, hits integer NOT NULL, expires_at timestamptz NOT NULL, PRIMARY KEY(key_hash,window_start));
CREATE INDEX rate_expiry_idx ON rate_limit_buckets(expires_at);
CREATE FUNCTION consume_rate_limit(k text,limit_count integer,window_ms integer) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE w bigint; n integer;
BEGIN
 IF k !~ '^[a-f0-9]{64}$' OR limit_count<1 OR limit_count>10000 OR window_ms<1000 OR window_ms>86400000 THEN RAISE EXCEPTION 'invalid rate limit'; END IF;
 w:=floor(extract(epoch from clock_timestamp())*1000/window_ms);
 INSERT INTO rate_limit_buckets(key_hash,window_start,hits,expires_at) VALUES(k,w,1,to_timestamp((w+1)*window_ms/1000.0))
 ON CONFLICT(key_hash,window_start) DO UPDATE SET hits=least(rate_limit_buckets.hits+1,limit_count+1) RETURNING hits INTO n;
 RETURN n<=limit_count;
END $$;
REVOKE ALL ON FUNCTION consume_rate_limit(text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consume_rate_limit(text,integer,integer) TO frendie_app;

CREATE TABLE product_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_type text NOT NULL CHECK(event_type IN('plan_created','plan_joined','plan_left')), entity_id uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_events_time ON product_events(created_at,event_type);
ALTER TABLE product_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY product_event_read ON product_events FOR SELECT TO frendie_app USING(user_id=app_user_id() OR is_frendie_moderator(app_user_id()));
CREATE POLICY product_event_delete ON product_events FOR DELETE TO frendie_app USING(user_id=app_user_id());
CREATE FUNCTION record_product_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE uid uuid; ev text; entity uuid;
BEGIN
 IF TG_TABLE_NAME='plans' THEN
  uid:=NEW.organizer_id;entity:=NEW.id;ev:='plan_created';
  IF NEW.is_demo THEN RETURN NEW; END IF;
 ELSE
  uid:=NEW.user_id;entity:=NEW.plan_id;
  IF NEW.role='organizer' OR EXISTS(SELECT 1 FROM plans WHERE id=NEW.plan_id AND is_demo) THEN RETURN NEW; END IF;
  IF TG_OP='INSERT' AND NEW.status='active' THEN ev:='plan_joined';
  ELSIF TG_OP='UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
   IF NEW.status='active' THEN ev:='plan_joined'; ELSIF OLD.status='active' THEN ev:='plan_left'; END IF;
  END IF;
 END IF;
 IF ev IS NOT NULL AND EXISTS(SELECT 1 FROM notification_preferences WHERE user_id=uid AND analytics) THEN
  INSERT INTO product_events(user_id,event_type,entity_id) VALUES(uid,ev,entity);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER product_plan_created AFTER INSERT ON plans FOR EACH ROW EXECUTE FUNCTION record_product_event();
CREATE TRIGGER product_participation AFTER INSERT OR UPDATE ON participations FOR EACH ROW EXECUTE FUNCTION record_product_event();

CREATE TABLE job_runs (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,started_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz,status text NOT NULL DEFAULT 'running' CHECK(status IN('running','success','failed')),counts jsonb NOT NULL DEFAULT '{}',error_code text);
ALTER TABLE job_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY job_admin_read ON job_runs FOR SELECT TO frendie_app USING(is_frendie_moderator(app_user_id()));
ALTER TABLE reports ADD COLUMN assigned_to uuid REFERENCES users(id) ON DELETE SET NULL;
CREATE TABLE moderation_appeals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 report_id uuid REFERENCES reports(id) ON DELETE SET NULL,reason text NOT NULL CHECK(length(reason) BETWEEN 20 AND 2000),
 status text NOT NULL DEFAULT 'open' CHECK(status IN('open','in_review','upheld','changed')),
 review_note text,reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE moderation_appeals ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX one_open_appeal ON moderation_appeals(user_id,coalesce(report_id,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE status IN('open','in_review');
CREATE POLICY appeal_read ON moderation_appeals FOR SELECT TO frendie_app USING(user_id=app_user_id() OR is_frendie_moderator(app_user_id()));
CREATE POLICY appeal_insert ON moderation_appeals FOR INSERT TO frendie_app WITH CHECK(user_id=app_user_id() AND status='open' AND review_note IS NULL AND reviewed_by IS NULL);
CREATE POLICY appeal_update ON moderation_appeals FOR UPDATE TO frendie_app USING(is_frendie_moderator(app_user_id())) WITH CHECK(is_frendie_moderator(app_user_id()));

GRANT SELECT,INSERT,UPDATE,DELETE ON notification_preferences,push_subscriptions,plan_notification_preferences TO frendie_app;
GRANT SELECT ON notification_deliveries,job_runs TO frendie_app;
GRANT SELECT,DELETE ON product_events TO frendie_app;
GRANT SELECT,INSERT,UPDATE ON moderation_appeals TO frendie_app;
REVOKE ALL ON FUNCTION queue_notification_delivery(),record_product_event() FROM PUBLIC;

-- Alleen geaggregeerde cijfers voor moderators; privévoorkeuren blijven door RLS afgeschermd.
CREATE FUNCTION pilot_funnel_metrics() RETURNS TABLE(consenting_users integer,first_attendees integer,mature_cohort integer,repeated_with_same_person integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF NOT is_frendie_moderator(app_user_id()) THEN RAISE EXCEPTION 'moderator required' USING ERRCODE='42501'; END IF;
 RETURN QUERY WITH attendance AS (
 SELECT f.user_id,f.plan_id,p.ends_at FROM feedback f JOIN plans p ON p.id=f.plan_id JOIN notification_preferences pref ON pref.user_id=f.user_id
 WHERE pref.analytics AND f.attended='yes' AND NOT p.is_demo AND p.status IN('published','completed') AND p.ends_at<=now()),
 first_attendance AS (SELECT user_id,min(ends_at) AS first_at FROM attendance GROUP BY user_id),
 mature AS (SELECT * FROM first_attendance WHERE first_at<=now()-interval '30 days'),
 repeats AS (SELECT DISTINCT m.user_id FROM mature m JOIN attendance a ON a.user_id=m.user_id JOIN attendance b ON b.user_id=m.user_id AND b.plan_id<>a.plan_id AND b.ends_at>a.ends_at AND b.ends_at<=m.first_at+interval '30 days'
 JOIN attendance peer_a ON peer_a.plan_id=a.plan_id AND peer_a.user_id<>m.user_id JOIN attendance peer_b ON peer_b.plan_id=b.plan_id AND peer_b.user_id=peer_a.user_id)
 SELECT (SELECT count(*)::int FROM notification_preferences WHERE analytics),(SELECT count(*)::int FROM first_attendance),(SELECT count(*)::int FROM mature),(SELECT count(*)::int FROM repeats);
END $$;
REVOKE ALL ON FUNCTION pilot_funnel_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION pilot_funnel_metrics() TO frendie_app;
