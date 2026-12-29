SET local check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.ping()
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SET search_path TO ''
  AS $function$
  select true
$function$;

GRANT EXECUTE ON FUNCTION "public"."ping"() TO PUBLIC, "anon", "authenticated";

REVOKE ALL ON FUNCTION "public"."ping"() FROM "postgres";

GRANT EXECUTE ON FUNCTION "public"."ping"() TO "postgres";

GRANT EXECUTE ON FUNCTION "public"."ping"() TO "service_role";
