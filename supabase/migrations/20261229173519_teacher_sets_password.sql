SET local check_function_bodies = off;

DROP FUNCTION "public"."teacher_reset_password"(uuid);

CREATE OR REPLACE FUNCTION public.teacher_set_password (
  p_player   uuid,
  p_password text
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
  if p_password is null or char_length(p_password) < 6 or octet_length(p_password) > 72 then
    raise exception 'invalid-password';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where id = p_player;
  delete from auth.sessions where user_id = p_player;
end;
$function$;

REVOKE ALL ON FUNCTION "public"."teacher_set_password"(uuid, text) FROM PUBLIC, "anon";

GRANT EXECUTE ON FUNCTION "public"."teacher_set_password"(uuid, text) TO "authenticated";

REVOKE ALL ON FUNCTION "public"."teacher_set_password"(uuid, text) FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_set_password"(uuid, text) TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."teacher_set_password"(uuid, text) TO "service_role";
