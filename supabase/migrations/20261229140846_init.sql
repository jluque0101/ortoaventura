SET local check_function_bodies = off;

CREATE SCHEMA "private";

CREATE TABLE "public"."class_codes" (
  "code" text NOT NULL,
  "note" text,
  CONSTRAINT "class_codes_code_check" CHECK ((char_length(code) >= 4)),
  CONSTRAINT "class_codes_pkey" PRIMARY KEY (code)
);

ALTER TABLE "public"."class_codes"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."class_codes" FROM "anon", "authenticated";

CREATE TABLE "public"."level_results" (
  "player_id"    uuid    NOT NULL,
  "level_id"     integer NOT NULL,
  "best_score"   integer NOT NULL,
  "lives_left"   integer NOT NULL,
  "completed_on" date    NOT NULL,
  CONSTRAINT "level_results_best_score_check" CHECK ((best_score > 0)),
  CONSTRAINT "level_results_lives_left_check" CHECK (((lives_left >= 1) AND (lives_left <= 3))),
  CONSTRAINT "level_results_pkey" PRIMARY KEY (player_id, level_id)
);

ALTER TABLE "public"."level_results"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."level_results" FROM "anon", "authenticated";

CREATE TABLE "public"."player_state" (
  "player_id"         uuid    NOT NULL,
  "current_level"     integer NOT NULL DEFAULT 1,
  "extra_lives"       integer NOT NULL DEFAULT 0,
  "last_completed_on" date,
  "last_failed_on"    date,
  "last_failed_level" integer,
  "attempt_level"     integer,
  "attempt_on"        date,
  "attempt_lives"     integer,
  CONSTRAINT "player_state_attempt_lives_check" CHECK (((attempt_lives >= 0) AND (attempt_lives <= 3))),
  CONSTRAINT "player_state_current_level_check" CHECK ((current_level >= 1)),
  CONSTRAINT "player_state_extra_lives_check" CHECK ((extra_lives >= 0)),
  CONSTRAINT "player_state_pkey" PRIMARY KEY (player_id)
);

ALTER TABLE "public"."player_state"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."player_state" FROM "anon", "authenticated";

CREATE TABLE "public"."profiles" (
  "id"           uuid                     NOT NULL,
  "username"     text                     NOT NULL,
  "display_name" text                     NOT NULL,
  "course"       text                     NOT NULL,
  "avatar"       jsonb                    NOT NULL,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "profiles_avatar_check" CHECK (((jsonb_typeof(avatar) = 'object'::text) AND (char_length((avatar)::text) < 1000))),
  CONSTRAINT "profiles_course_check" CHECK (((char_length(course) >= 1) AND (char_length(course) <= 40))),
  CONSTRAINT "profiles_display_name_check" CHECK (((char_length(btrim(display_name)) >= 1) AND (char_length(btrim(display_name)) <= 22))),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id),
  CONSTRAINT "profiles_username_check" CHECK ((username ~ '^[a-z0-9][a-z0-9._-]{2,19}$'::text)),
  CONSTRAINT "profiles_username_key" UNIQUE (username)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."profiles" FROM "anon", "authenticated";

CREATE TABLE "public"."teachers" (
  "user_id" uuid NOT NULL,
  "note"    text,
  CONSTRAINT "teachers_pkey" PRIMARY KEY (user_id)
);

ALTER TABLE "public"."teachers"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."teachers" FROM "anon", "authenticated";

CREATE OR REPLACE FUNCTION private.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if not (v_meta ? 'class_code') then
    return new;
  end if;
  if not exists (select 1 from public.class_codes where code = v_meta ->> 'class_code') then
    raise exception 'invalid-class-code';
  end if;

  insert into public.profiles (id, username, display_name, course, avatar)
  values (
    new.id,
    split_part(new.email, '@', 1),
    btrim(v_meta ->> 'name'),
    v_meta ->> 'course',
    v_meta -> 'avatar'
  );
  insert into public.player_state (player_id) values (new.id);
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION private.is_teacher (
  p_user uuid
)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select exists (select 1 from public.teachers where user_id = p_user)
$function$;

CREATE OR REPLACE FUNCTION private.last_level()
  RETURNS integer
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
  select max(id) from private.level_catalog()
$function$;

CREATE OR REPLACE FUNCTION private.level_catalog()
  RETURNS TABLE (
    id      integer,
    is_boss boolean
  )
  LANGUAGE sql
  IMMUTABLE
  SET search_path TO ''
  AS $function$
  values
    (1, false),
    (2, false),
    (3, false),
    (4, false),
    (5, false),
    (6, false),
    (7, true),
    (8, false),
    (9, false),
    (10, false),
    (11, false),
    (12, false),
    (13, false),
    (14, false),
    (15, false),
    (16, false),
    (17, false),
    (18, false),
    (19, false),
    (20, false),
    (21, false),
    (22, false),
    (23, false),
    (24, false),
    (25, false),
    (26, false),
    (27, true),
    (28, false),
    (29, false),
    (30, false),
    (31, false),
    (32, false),
    (33, false),
    (34, false),
    (35, false),
    (36, false),
    (37, false),
    (38, false),
    (39, false),
    (40, false),
    (41, false),
    (42, true),
    (43, false),
    (44, false),
    (45, false),
    (46, false),
    (47, false),
    (48, false),
    (49, false),
    (50, false),
    (51, false),
    (52, false),
    (53, true)
$function$;

CREATE OR REPLACE FUNCTION private.lock_my_state()
  RETURNS public.player_state
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_state public.player_state;
begin
  select * into v_state from public.player_state where player_id = auth.uid() for update;
  if not found then
    raise exception 'not-signed-in';
  end if;
  return v_state;
end;
$function$;

CREATE OR REPLACE FUNCTION private.player_json (
  p_player uuid,
  p_full   boolean
)
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select jsonb_build_object(
    'id', p.id,
    'username', case when p_full then p.username else '' end,
    'name', p.display_name,
    'course', p.course,
    'avatar', p.avatar,
    'currentLevel', s.current_level,
    'score', coalesce(r.score, 0),
    'perfectLevels', coalesce(r.perfect, 0),
    'extraLives', case when p_full then s.extra_lives else 0 end,
    'lastCompletedDate', case when p_full then s.last_completed_on end,
    'lastFailedDate', case when p_full then s.last_failed_on end,
    'lastFailedLevelId', case when p_full then s.last_failed_level end,
    'attempt', case
      when p_full and s.attempt_level is not null then
        jsonb_build_object('levelId', s.attempt_level, 'date', s.attempt_on, 'livesLeft', s.attempt_lives)
    end,
    'completedLevels', case when p_full then coalesce(r.levels, '{}'::jsonb) else '{}'::jsonb end
  )
  from public.profiles p
  join public.player_state s on s.player_id = p.id
  left join lateral (
    select
      sum(lr.best_score)::integer as score,
      (count(*) filter (where lr.lives_left = 3))::integer as perfect,
      jsonb_object_agg(
        lr.level_id::text,
        jsonb_build_object('score', lr.best_score, 'livesLeft', lr.lives_left, 'date', lr.completed_on)
      ) as levels
    from public.level_results lr
    where lr.player_id = p.id
  ) r on true
  where p.id = p_player
$function$;

CREATE OR REPLACE FUNCTION private.require_teacher()
  RETURNS void
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  if auth.uid() is null or not private.is_teacher(auth.uid()) then
    raise exception 'not-a-teacher';
  end if;
end;
$function$;

CREATE OR REPLACE FUNCTION private.today()
  RETURNS date
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select (now() at time zone 'Europe/Madrid')::date
$function$;

CREATE OR REPLACE FUNCTION public.complete_level (
  p_level integer,
  p_lives integer
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_uid uuid := auth.uid();
  v_state public.player_state := private.lock_my_state();
  v_today date := private.today();
  v_teacher boolean := private.is_teacher(v_uid);
  v_lives integer := p_lives;
  v_is_boss boolean;
  v_earned integer;
  v_previous integer;
  v_delta integer;
  v_advancing boolean := p_level = v_state.current_level;
begin
  select c.is_boss into v_is_boss from private.level_catalog() c where c.id = p_level;
  if not found then
    raise exception 'unknown-level';
  end if;
  if p_lives is null or p_lives not between 1 and 3 then
    raise exception 'invalid-lives';
  end if;

  if not v_teacher then
    if p_level > v_state.current_level then
      raise exception 'level-locked';
    end if;
    if v_advancing then
      if v_state.last_completed_on = v_today then
        raise exception 'completed-today';
      end if;
      if v_state.last_failed_on = v_today and v_state.last_failed_level = p_level then
        raise exception 'failed-today';
      end if;
      if v_state.attempt_level = p_level and v_state.attempt_on = v_today then
        if v_state.attempt_lives <= 0 then
          raise exception 'failed-today';
        end if;
        v_lives := least(p_lives, v_state.attempt_lives);
      end if;
    end if;
  end if;

  v_earned := case when v_is_boss then 1500 else 1000 end
    + case v_lives when 3 then 300 when 2 then 100 else 0 end;

  select lr.best_score into v_previous
  from public.level_results lr
  where lr.player_id = v_uid and lr.level_id = p_level;
  -- Replaying a level only adds the improvement over the previous best.
  v_delta := case when v_previous is null then v_earned else greatest(0, v_earned - v_previous) end;

  insert into public.level_results (player_id, level_id, best_score, lives_left, completed_on)
  values (v_uid, p_level, v_earned, v_lives, v_today)
  on conflict (player_id, level_id) do update
  set
    best_score = greatest(public.level_results.best_score, excluded.best_score),
    lives_left = greatest(public.level_results.lives_left, excluded.lives_left),
    completed_on = excluded.completed_on;

  update public.player_state
  set
    current_level = case when v_advancing then least(private.last_level() + 1, p_level + 1) else current_level end,
    last_completed_on = case when v_advancing and not v_teacher then v_today else last_completed_on end,
    attempt_level = case when attempt_level = p_level then null else attempt_level end,
    attempt_on = case when attempt_level = p_level then null else attempt_on end,
    attempt_lives = case when attempt_level = p_level then null else attempt_lives end
  where player_id = v_uid;

  return jsonb_build_object('profile', private.player_json(v_uid, true), 'pointsDelta', v_delta);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."complete_level"(integer, integer) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.fail_level (
  p_level integer
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_state public.player_state := private.lock_my_state();
begin
  if not private.is_teacher(auth.uid()) and p_level = v_state.current_level then
    update public.player_state
    set
      last_failed_on = private.today(),
      last_failed_level = p_level,
      attempt_level = null,
      attempt_on = null,
      attempt_lives = null
    where player_id = auth.uid();
  end if;
  return private.player_json(auth.uid(), true);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."fail_level"(integer) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.get_session()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select jsonb_build_object(
    'profile', private.player_json(auth.uid(), true),
    'isTeacher', private.is_teacher(auth.uid())
  )
$function$;

REVOKE ALL ON FUNCTION "public"."get_session"() FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.list_players()
  RETURNS jsonb
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
  select coalesce(
    jsonb_agg(private.player_json(p.id, p.id = auth.uid() or private.is_teacher(auth.uid())) order by p.created_at),
    '[]'::jsonb
  )
  from public.profiles p
  where auth.uid() is not null
    and not private.is_teacher(p.id)
$function$;

REVOKE ALL ON FUNCTION "public"."list_players"() FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.record_lives_left (
  p_level integer,
  p_lives integer
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_state public.player_state := private.lock_my_state();
  v_today date := private.today();
  v_lives integer := 3;
begin
  if private.is_teacher(auth.uid()) or p_level <> v_state.current_level then
    return private.player_json(auth.uid(), true);
  end if;
  if v_state.attempt_level = p_level and v_state.attempt_on = v_today then
    v_lives := v_state.attempt_lives;
  end if;

  update public.player_state
  set attempt_level = p_level, attempt_on = v_today, attempt_lives = greatest(0, least(v_lives, p_lives))
  where player_id = auth.uid();
  return private.player_json(auth.uid(), true);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."record_lives_left"(integer, integer) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.spend_extra_life (
  p_level integer
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_state public.player_state := private.lock_my_state();
  v_today date := private.today();
begin
  if v_state.extra_lives <= 0 then
    return private.player_json(auth.uid(), true);
  end if;

  update public.player_state
  set
    extra_lives = extra_lives - 1,
    attempt_lives = case
      when attempt_level = p_level and attempt_on = v_today then least(3, attempt_lives + 1)
      else attempt_lives
    end
  where player_id = auth.uid();
  return private.player_json(auth.uid(), true);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."spend_extra_life"(integer) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.teacher_clear_daily_lock (
  p_player uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  perform private.require_teacher();
  update public.player_state
  set
    last_completed_on = null,
    last_failed_on = null,
    last_failed_level = null,
    attempt_level = null,
    attempt_on = null,
    attempt_lives = null
  where player_id = p_player;
  if not found then
    raise exception 'unknown-player';
  end if;
  return private.player_json(p_player, true);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."teacher_clear_daily_lock"(uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.teacher_grant_life (
  p_player uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  perform private.require_teacher();
  update public.player_state set extra_lives = extra_lives + 1 where player_id = p_player;
  if not found then
    raise exception 'unknown-player';
  end if;
  return private.player_json(p_player, true);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."teacher_grant_life"(uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.teacher_remove_player (
  p_player uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  perform private.require_teacher();
  if private.is_teacher(p_player) or not exists (select 1 from public.profiles where id = p_player) then
    raise exception 'unknown-player';
  end if;
  delete from auth.users where id = p_player;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."teacher_remove_player"(uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.teacher_reset_password (
  p_player uuid
)
  RETURNS text
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  -- No look-alike characters (0/o, 1/l/i).
  v_alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_bytes bytea := extensions.gen_random_bytes(8);
  v_password text := '';
begin
  perform private.require_teacher();
  if private.is_teacher(p_player) or not exists (select 1 from public.profiles where id = p_player) then
    raise exception 'unknown-player';
  end if;

  for i in 0..7 loop
    v_password := v_password || substr(v_alphabet, (get_byte(v_bytes, i) % length(v_alphabet)) + 1, 1);
  end loop;

  update auth.users
  set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')), updated_at = now()
  where id = p_player;
  delete from auth.sessions where user_id = p_player;
  return v_password;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."teacher_reset_password"(uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.teacher_unlock_next (
  p_player uuid
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  perform private.require_teacher();
  update public.player_state
  set
    current_level = least(private.last_level() + 1, current_level + 1),
    last_failed_on = null,
    last_failed_level = null,
    attempt_level = null,
    attempt_on = null,
    attempt_lives = null
  where player_id = p_player;
  if not found then
    raise exception 'unknown-player';
  end if;
  return private.player_json(p_player, true);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."teacher_unlock_next"(uuid) FROM PUBLIC, "anon";

CREATE OR REPLACE FUNCTION public.update_profile (
  p_name   text,
  p_course text,
  p_avatar jsonb
)
  RETURNS jsonb
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  update public.profiles
  set display_name = btrim(p_name), course = p_course, avatar = p_avatar
  where id = auth.uid();
  if not found then
    raise exception 'not-signed-in';
  end if;
  return private.player_json(auth.uid(), true);
end;
$function$;

REVOKE ALL ON FUNCTION "public"."update_profile"(text, text, jsonb) FROM PUBLIC, "anon";

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."level_results"
  ADD CONSTRAINT "level_results_player_id_fkey" FOREIGN KEY (player_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."player_state"
  ADD CONSTRAINT "player_state_player_id_fkey" FOREIGN KEY (player_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

ALTER TABLE "public"."teachers"
  ADD CONSTRAINT "teachers_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_user();

REVOKE ALL ON FUNCTION "private"."handle_new_user"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."is_teacher"(uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."last_level"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."level_catalog"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."lock_my_state"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."player_json"(uuid, boolean) FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."require_teacher"() FROM PUBLIC;

REVOKE ALL ON FUNCTION "private"."today"() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION "public"."complete_level"(integer, integer) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."complete_level"(integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."complete_level"(integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."complete_level"(integer, integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."fail_level"(integer) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."fail_level"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."fail_level"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."fail_level"(integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."get_session"() TO "authenticated";

REVOKE ALL ON FUNCTION "public"."get_session"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_session"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."get_session"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."list_players"() TO "authenticated";

REVOKE ALL ON FUNCTION "public"."list_players"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_players"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."list_players"() TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."record_lives_left"(integer, integer) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."record_lives_left"(integer, integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_lives_left"(integer, integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."record_lives_left"(integer, integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."spend_extra_life"(integer) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."spend_extra_life"(integer) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."spend_extra_life"(integer) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."spend_extra_life"(integer) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."teacher_clear_daily_lock"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."teacher_clear_daily_lock"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_clear_daily_lock"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_clear_daily_lock"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."teacher_grant_life"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."teacher_grant_life"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_grant_life"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_grant_life"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."teacher_remove_player"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."teacher_remove_player"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_remove_player"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_remove_player"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."teacher_reset_password"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."teacher_reset_password"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_reset_password"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_reset_password"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."teacher_unlock_next"(uuid) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."teacher_unlock_next"(uuid) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_unlock_next"(uuid) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_unlock_next"(uuid) TO "service_role";

GRANT EXECUTE ON FUNCTION "public"."update_profile"(text, text, jsonb) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."update_profile"(text, text, jsonb) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."update_profile"(text, text, jsonb) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."update_profile"(text, text, jsonb) TO "service_role";

REVOKE ALL ON TABLE "public"."class_codes" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."class_codes" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."class_codes" TO "service_role";

REVOKE ALL ON TABLE "public"."level_results" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."level_results" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."level_results" TO "service_role";

REVOKE ALL ON TABLE "public"."player_state" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."player_state" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."player_state" TO "service_role";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "service_role";

REVOKE ALL ON TABLE "public"."teachers" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."teachers" TO "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."teachers" TO "service_role";
