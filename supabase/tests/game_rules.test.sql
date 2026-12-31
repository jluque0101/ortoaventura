-- Tries to break each rule the database is responsible for.
begin;
select plan(47);

-- Helpers: act as a signed-in user, or go back to the test's own (admin) role.
create function pg_temp.act_as(p_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;
create function pg_temp.as_admin() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
end;
$$;
create function pg_temp.sign_up(p_id uuid, p_username text, p_code text) returns void language sql as $$
  insert into auth.users (id, aud, role, email, raw_user_meta_data)
  values (
    p_id, 'authenticated', 'authenticated', p_username || '@players.ortoaventura.invalid',
    jsonb_build_object('class_code', p_code, 'name', initcap(p_username), 'course', '1º ESO', 'avatar', '{"skin":"warm"}'::jsonb)
  );
$$;
-- New functions are closed to the browser's roles by default; the role helpers must work from them.
grant execute on function pg_temp.act_as(uuid), pg_temp.as_admin() to anon, authenticated;
-- Moves a player's dated state one day into the past, as if a night had gone by.
create function pg_temp.next_day(p_player uuid) returns void language sql as $$
  update public.player_state
  set last_completed_on = last_completed_on - 1, last_failed_on = last_failed_on - 1, attempt_on = attempt_on - 1
  where player_id = p_player;
$$;

\set ana '''00000000-0000-0000-0000-00000000000a'''
\set bea '''00000000-0000-0000-0000-00000000000b'''
\set profe '''00000000-0000-0000-0000-00000000000c'''
\set sinperfil '''00000000-0000-0000-0000-00000000000d'''

insert into public.class_codes (code) values ('faro-2027');

-- Sign-up ------------------------------------------------------------------------------

select throws_ok(
  $$ select pg_temp.sign_up('00000000-0000-0000-0000-0000000000ff', 'intruso', 'adivinado') $$,
  'invalid-class-code', 'a wrong class code aborts the sign-up'
);
select is(
  (select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000ff'), 0::bigint,
  'and leaves no account behind'
);

select throws_ok(
  $$ insert into auth.users (id, aud, role, email)
     values ('00000000-0000-0000-0000-0000000000fe', 'authenticated', 'authenticated', 'intruso@example.com') $$,
  'invalid-class-code', 'a sign-up with no class code is aborted too'
);
select is(
  (select count(*) from auth.users where id = '00000000-0000-0000-0000-0000000000fe'), 0::bigint,
  'and leaves no account behind either'
);

select throws_ok(
  $$ insert into auth.users (id, aud, role, email, raw_user_meta_data)
     values ('00000000-0000-0000-0000-0000000000fd', 'authenticated', 'authenticated', 'ana@example.com',
             '{"class_code":"faro-2027","name":"Ana","course":"1º ESO","avatar":{"skin":"warm"}}') $$,
  'invalid-address', 'a sign-up from an address that is not the app''s placeholder is aborted, even with the class code'
);
select is(
  (select count(*) from public.profiles where username = 'ana'), 0::bigint,
  'so it cannot take a username'
);

select pg_temp.sign_up(:ana, 'ana', 'faro-2027');
select pg_temp.sign_up(:bea, 'bea', 'faro-2027');
select pg_temp.sign_up(:profe, 'profe', 'faro-2027');
insert into public.teachers (user_id) values (:profe);
-- An account left without a profile, like one made before a class code was required.
select pg_temp.sign_up(:sinperfil, 'sinperfil', 'faro-2027');
delete from public.profiles where id = :sinperfil;

select is(
  (select username || '/' || display_name from public.profiles where id = :ana), 'ana/Ana',
  'a valid sign-up creates the profile from the account'
);
select is((select current_level from public.player_state where player_id = :ana), 1, 'and starts at level 1');

-- Direct access ------------------------------------------------------------------------

select set_config('role', 'anon', true);
select throws_ok($$ select public.list_players() $$, '42501', null, 'a visitor who is not signed in cannot call game functions');
select is(public.ping(), true, 'but can call the keep-alive ping');
select pg_temp.as_admin();

select pg_temp.act_as(:ana);
select throws_ok($$ select * from public.profiles $$, '42501', null, 'a player cannot read tables directly');
select throws_ok(
  $$ update public.player_state set current_level = 53 $$, '42501', null,
  'a player cannot write tables directly'
);
select throws_ok($$ select private.player_json(auth.uid(), true) $$, '42501', null, 'a player cannot call internal helpers');

-- Completing levels --------------------------------------------------------------------

select is(
  public.complete_level(1, 3) -> 'pointsDelta', '1300'::jsonb,
  'completing a level with all lives scores 1300'
);
select is(public.get_session() #> '{profile,currentLevel}', '2'::jsonb, 'and unlocks the next level');
select is(public.get_session() #> '{profile,perfectLevels}', '1'::jsonb, 'and counts as a perfect level');
select throws_ok($$ select public.complete_level(2, 3) $$, 'completed-today', 'only one new level per day');
select throws_ok($$ select public.complete_level(5, 3) $$, 'level-locked', 'a locked level cannot be completed');
select throws_ok($$ select public.complete_level(1, 4) $$, 'invalid-lives', 'lives must be 1 to 3');
select throws_ok($$ select public.complete_level(999, 3) $$, 'unknown-level', 'the level must exist');
select is(
  public.complete_level(1, 1) -> 'pointsDelta', '0'::jsonb,
  'replaying a level with a worse result adds nothing'
);
select is(public.get_session() #> '{profile,score}', '1300'::jsonb, 'and keeps the best score');

-- Lives across a quit ------------------------------------------------------------------

select pg_temp.as_admin();
select pg_temp.next_day(:ana);
select pg_temp.act_as(:ana);

select is(
  public.record_lives_left(2, 1) #> '{attempt,livesLeft}', '1'::jsonb,
  'lives lost on the current level are remembered'
);
select is(
  public.record_lives_left(2, 3) #> '{attempt,livesLeft}', '1'::jsonb,
  'and cannot be raised by reporting a higher number'
);
select is(
  public.complete_level(2, 3) -> 'pointsDelta', '1000'::jsonb,
  'the score uses the remembered lives, not the reported ones'
);

-- Failing and extra lives --------------------------------------------------------------

select pg_temp.as_admin();
select pg_temp.next_day(:ana);
select pg_temp.act_as(:ana);

select is(public.spend_extra_life(3) #> '{extraLives}', '0'::jsonb, 'an extra life cannot be spent when there is none');
select throws_ok($$ select public.teacher_grant_life(auth.uid()) $$, 'not-a-teacher', 'a player cannot grant themselves lives');
select throws_ok(
  $$ select public.teacher_set_password('00000000-0000-0000-0000-00000000000b', 'clave-nueva') $$, 'not-a-teacher',
  'a player cannot set another player''s password'
);

select pg_temp.act_as(:profe);
select is(public.teacher_grant_life(:ana) -> 'extraLives', '1'::jsonb, 'a teacher grants an extra life');

select pg_temp.act_as(:ana);
select public.record_lives_left(3, 1);
select is(
  public.spend_extra_life(3) #> '{attempt,livesLeft}', '2'::jsonb,
  'spending it gives one life back on the current attempt'
);
select is(public.get_session() #> '{profile,extraLives}', '0'::jsonb, 'and uses it up');

select public.fail_level(3);
select throws_ok($$ select public.complete_level(3, 3) $$, 'failed-today', 'a failed level stays locked for the day');
select lives_ok($$ select public.complete_level(1, 3) $$, 'but earlier levels can still be replayed');

select pg_temp.act_as(:profe);
select public.teacher_clear_daily_lock(:ana);
select pg_temp.act_as(:ana);
select lives_ok($$ select public.complete_level(3, 2) $$, 'until a teacher lifts the lock');

-- Boss levels and the end of the game ---------------------------------------------------

select pg_temp.as_admin();
update public.player_state set current_level = 7, last_completed_on = null where player_id = :bea;
select pg_temp.act_as(:bea);
select is(public.complete_level(7, 3) -> 'pointsDelta', '1800'::jsonb, 'a boss level scores 1800 with all lives');

select pg_temp.as_admin();
update public.player_state set current_level = 53, last_completed_on = null where player_id = :bea;
select pg_temp.act_as(:bea);
select is(
  public.complete_level(53, 1) #> '{profile,currentLevel}', '54'::jsonb,
  'finishing the last level ends the game one past it'
);

-- What players see of each other --------------------------------------------------------

select is(jsonb_array_length(public.list_players()), 2, 'the ranking lists players and leaves out teachers');
select is(
  (select p ->> 'username' || '|' || (p ->> 'score') || '|' || (p -> 'completedLevels')::text
   from jsonb_array_elements(public.list_players()) p where p ->> 'name' = 'Ana'),
  '|3400|{}',
  'another player''s sign-in name and per-level detail are hidden, their score is not'
);

select pg_temp.act_as(:sinperfil);
select is(public.list_players(), '[]'::jsonb, 'an account without a profile sees an empty ranking');
select is(public.get_session(), '{"profile": null, "isTeacher": false}'::jsonb, 'and has no session to play with');
select throws_ok($$ select public.complete_level(1, 3) $$, 'not-signed-in', 'and cannot play');

select pg_temp.act_as(:profe);
select is(
  (select p ->> 'username' from jsonb_array_elements(public.list_players()) p where p ->> 'name' = 'Ana'), 'ana',
  'a teacher sees the full record'
);

-- Teacher account actions ---------------------------------------------------------------

select is(public.teacher_unlock_next(:ana) -> 'currentLevel', '5'::jsonb, 'a teacher unlocks the next level');
select throws_ok(
  $$ select public.teacher_set_password('00000000-0000-0000-0000-00000000000a', 'corta') $$, 'invalid-password',
  'a teacher cannot set a password shorter than 6 characters'
);
select lives_ok(
  $$ select public.teacher_set_password('00000000-0000-0000-0000-00000000000a', 'clave-nueva') $$,
  'a teacher sets a player''s password'
);
select pg_temp.as_admin();
select ok(
  (select encrypted_password = extensions.crypt('clave-nueva', encrypted_password) and encrypted_password like '$2%'
   from auth.users where id = :ana),
  'and it is stored hashed'
);
select pg_temp.act_as(:profe);
select public.teacher_remove_player(:bea);
select pg_temp.as_admin();
select is(
  (select count(*) from public.profiles where id = :bea) + (select count(*) from auth.users where id = :bea), 0::bigint,
  'removing a player deletes the account and all their data'
);

select * from finish();
rollback;
