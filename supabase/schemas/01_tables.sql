-- Internal helpers live here. The Data API only exposes the public schema.
create schema private;

-- Supabase opens every new table, function and sequence in `public` to the browser's roles
-- by default. Turn that off, so that forgetting a `revoke` in a later change leaves the new
-- object closed, not open. Each grant in these files is then a deliberate one.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- One row per player account. Created by the sign-up trigger, never by the browser.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Sign-in name. Not shown to other players.
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9._-]{2,19}$'),
  -- Name shown on the map and in the ranking.
  display_name text not null check (char_length(btrim(display_name)) between 1 and 22),
  course text not null check (char_length(course) between 1 and 40),
  avatar jsonb not null check (jsonb_typeof(avatar) = 'object' and char_length(avatar::text) < 1000),
  created_at timestamptz not null default now()
);

create table public.player_state (
  player_id uuid primary key references public.profiles (id) on delete cascade,
  -- Next level to beat. One past the last level means the game is finished.
  current_level integer not null default 1 check (current_level >= 1),
  -- Lives granted by a teacher, spent one at a time during a level.
  extra_lives integer not null default 0 check (extra_lives >= 0),
  last_completed_on date,
  last_failed_on date,
  last_failed_level integer,
  -- Lives left in today's unfinished attempt at the current level.
  attempt_level integer,
  attempt_on date,
  attempt_lives integer check (attempt_lives between 0 and 3)
);

-- Best result per player and level. Score and ranking are computed from these rows.
create table public.level_results (
  player_id uuid not null references public.profiles (id) on delete cascade,
  level_id integer not null,
  best_score integer not null check (best_score > 0),
  lives_left integer not null check (lives_left between 1 and 3),
  completed_on date not null,
  primary key (player_id, level_id)
);

-- Accounts with teacher powers. Edited from the Supabase dashboard only.
create table public.teachers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text
);

-- Codes accepted at sign-up. Edited from the Supabase dashboard only.
create table public.class_codes (
  code text primary key check (char_length(code) >= 4),
  note text
);

-- Nothing is readable or writable directly: row-level security is on with no policies,
-- and every access goes through the functions in 03_functions.sql.
alter table public.profiles enable row level security;
alter table public.player_state enable row level security;
alter table public.level_results enable row level security;
alter table public.teachers enable row level security;
alter table public.class_codes enable row level security;

revoke all on public.profiles, public.player_state, public.level_results, public.teachers, public.class_codes
  from anon, authenticated;
