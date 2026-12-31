SET local check_function_bodies = off;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON SEQUENCES FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON FUNCTIONS FROM "authenticated";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon";

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" REVOKE ALL ON TABLES FROM "authenticated";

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
$function$;

REVOKE ALL ON FUNCTION "public"."ping"() FROM PUBLIC;

ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" REVOKE ALL ON FUNCTIONS FROM PUBLIC;
