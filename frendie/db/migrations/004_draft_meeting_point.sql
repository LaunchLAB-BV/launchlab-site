-- A private draft may be saved before its exact meeting point is known.
-- Service validation still requires at least three characters for publication
-- and for every change to an already published plan.
ALTER TABLE plan_meeting_details
  DROP CONSTRAINT plan_meeting_details_meeting_point_check;
ALTER TABLE plan_meeting_details
  ADD CONSTRAINT plan_meeting_details_meeting_point_check
  CHECK (meeting_point = '' OR char_length(meeting_point) BETWEEN 3 AND 200);
