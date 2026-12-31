-- Every read and write of game data. The browser calls the functions in `public`;
-- those in `private` are helpers it cannot reach. All run with the owner's rights
-- (security definer) and identify the caller with auth.uid().

-- Helpers -----------------------------------------------------------------------------

-- The game's calendar day. The daily limit follows the school's clock, not the device's.
create function private.today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Madrid')::date
$$;

create function private.is_teacher(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.teachers where user_id = p_user)
$$;

create function private.last_level()
returns integer
language sql
immutable
set search_path = ''
as $$
  select max(id) from private.level_catalog()
$$;

-- A player in the shape the app uses. With p_full false, only what the ranking shows.
create function private.player_json(p_player uuid, p_full boolean)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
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
$$;

-- Locks and returns the caller's state row, or fails if the caller is not a player.
create function private.lock_my_state()
returns public.player_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.player_state;
begin
  select * into v_state from public.player_state where player_id = auth.uid() for update;
  if not found then
    raise exception 'not-signed-in';
  end if;
  return v_state;
end;
$$;

create function private.require_teacher()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_teacher(auth.uid()) then
    raise exception 'not-a-teacher';
  end if;
end;
$$;

-- Sign-up ------------------------------------------------------------------------------

-- Runs inside every account creation, whichever way the account is made. The account must
-- carry a valid class code and the profile fields; a missing or wrong code, or a bad field,
-- aborts the whole sign-up, so no account exists without a profile. The address must be the
-- placeholder the app builds from the username; with any other domain, a stranger holding a
-- class code could take a username before its owner does.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if not exists (select 1 from public.class_codes where code = v_meta ->> 'class_code') then
    raise exception 'invalid-class-code';
  end if;
  if new.email is null or split_part(new.email, '@', 2) <> 'players.ortoaventura.invalid' then
    raise exception 'invalid-address';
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
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Reads --------------------------------------------------------------------------------

create function public.get_session()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'profile', private.player_json(auth.uid(), true),
    'isTeacher', private.is_teacher(auth.uid())
  )
$$;

-- Everyone on the ranking, for players and teachers only: an account without a profile
-- gets an empty list. Other players' private details are blank unless the caller is a teacher.
create function public.list_players()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(private.player_json(p.id, p.id = auth.uid() or private.is_teacher(auth.uid())) order by p.created_at),
    '[]'::jsonb
  )
  from public.profiles p
  where (exists (select 1 from public.profiles me where me.id = auth.uid()) or private.is_teacher(auth.uid()))
    and not private.is_teacher(p.id)
$$;

-- Player actions -----------------------------------------------------------------------

create function public.update_profile(p_name text, p_course text, p_avatar jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set display_name = btrim(p_name), course = p_course, avatar = p_avatar
  where id = auth.uid();
  if not found then
    raise exception 'not-signed-in';
  end if;
  return private.player_json(auth.uid(), true);
end;
$$;

-- Remembers the lives left in today's attempt at the current level, so leaving and
-- re-entering does not restore them. Lives can only go down here.
create function public.record_lives_left(p_level integer, p_lives integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- Spends one teacher-granted life. On the current level it gives one life back, up to three.
create function public.spend_extra_life(p_level integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- Records a finished level. The score is computed here; the browser only reports the lives left.
create function public.complete_level(p_level integer, p_lives integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- Running out of lives on the current level locks it until the next day.
create function public.fail_level(p_level integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- Teacher actions ----------------------------------------------------------------------

create function public.teacher_grant_life(p_player uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_teacher();
  update public.player_state set extra_lives = extra_lives + 1 where player_id = p_player;
  if not found then
    raise exception 'unknown-player';
  end if;
  return private.player_json(p_player, true);
end;
$$;

create function public.teacher_unlock_next(p_player uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

create function public.teacher_clear_daily_lock(p_player uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
$$;

-- Sets the password a teacher typed for a player and signs that player out everywhere.
-- Only its hash is stored. bcrypt ignores anything past 72 bytes, so longer is refused.
create function public.teacher_set_password(p_player uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_teacher();
  if private.is_teacher(p_player) or not exists (select 1 from public.profiles where id = p_player) then
    raise exception 'unknown-player';
  end if;
  if p_password is null or char_length(p_password) < 6 or octet_length(p_password) > 72 then
    raise exception 'invalid-password';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = p_player;
  delete from auth.sessions where user_id = p_player;
end;
$$;

-- Deletes the player's account and, through the foreign keys, all their game data.
create function public.teacher_remove_player(p_player uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_teacher();
  if private.is_teacher(p_player) or not exists (select 1 from public.profiles where id = p_player) then
    raise exception 'unknown-player';
  end if;
  delete from auth.users where id = p_player;
end;
$$;

-- Who may call what --------------------------------------------------------------------

revoke all on schema private from anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon;

grant execute on function
  public.get_session(),
  public.list_players(),
  public.update_profile(text, text, jsonb),
  public.record_lives_left(integer, integer),
  public.spend_extra_life(integer),
  public.complete_level(integer, integer),
  public.fail_level(integer),
  public.teacher_grant_life(uuid),
  public.teacher_unlock_next(uuid),
  public.teacher_clear_daily_lock(uuid),
  public.teacher_set_password(uuid, text),
  public.teacher_remove_player(uuid)
to authenticated;

-- Keep-alive ---------------------------------------------------------------------------

-- The only function a visitor who is not signed in may call. The scheduled keep-alive
-- workflow calls it so the free-plan project sees a real query and is not paused.
-- It reads nothing and reveals nothing.
create function public.ping()
returns boolean
language sql
stable
set search_path = ''
as $$
  select true
$$;

grant execute on function public.ping() to anon, authenticated;
