SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION private.handle_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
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
  where (exists (select 1 from public.profiles me where me.id = auth.uid()) or private.is_teacher(auth.uid()))
    and not private.is_teacher(p.id)
$function$;
