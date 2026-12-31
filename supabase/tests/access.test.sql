-- Reads the catalog and fails if anything in the database is open that should not be.
-- It guards later changes: a new table or function that forgets its access rules shows up here.
begin;
select plan(8);

select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), '')
   from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity),
  '', 'every table has row-level security on'
);
select is(
  (select coalesce(string_agg(c.relname || ' to ' || r.name, ', ' order by c.relname, r.name), '')
   from pg_class c
   cross join (values ('anon'), ('authenticated')) r (name)
   where c.relnamespace = 'public'::regnamespace
     and c.relkind in ('r', 'p', 'v', 'm', 'S')
     and (
       (c.relkind = 'S' and has_sequence_privilege(r.name, c.oid, 'usage, select, update'))
       or (c.relkind <> 'S'
         and has_table_privilege(r.name, c.oid, 'select, insert, update, delete, truncate, references, trigger'))
     )),
  '', 'no table, view or sequence is granted to the browser''s roles'
);
select is(
  (select count(*) from pg_policies where schemaname in ('public', 'private')), 0::bigint,
  'there are no row-level policies: every access goes through a function'
);
select is(
  (select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.proname), '')
   from pg_proc p
   where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')),
  'ping()', 'a visitor who is not signed in can call ping() and nothing else'
);
select is(
  (select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.proname), '')
   from pg_proc p
   cross join (values ('anon'), ('authenticated')) r (name)
   where p.pronamespace = 'private'::regnamespace and has_function_privilege(r.name, p.oid, 'execute')),
  '', 'the browser''s roles cannot call internal helpers'
);
select is(
  (select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.proname), '')
   from pg_proc p
   where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  '', 'every function has a fixed search path'
);
select is(
  (select coalesce(string_agg(d.defaclobjtype::text, ', ' order by d.defaclobjtype), '')
   from pg_default_acl d
   cross join lateral aclexplode(d.defaclacl) a
   where d.defaclrole = 'postgres'::regrole
     and d.defaclnamespace = 'public'::regnamespace
     and a.grantee in ('anon'::regrole, 'authenticated'::regrole)),
  '', 'new objects in public are closed to the browser''s roles by default'
);
select is(
  (select count(*)
   from pg_default_acl d
   cross join lateral aclexplode(d.defaclacl) a
   where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 0 and d.defaclobjtype = 'f' and a.grantee = 0),
  0::bigint, 'and new functions are not callable by everyone by default'
);

select * from finish();
rollback;
