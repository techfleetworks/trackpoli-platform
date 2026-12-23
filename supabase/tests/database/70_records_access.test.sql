-- Phase 2: who can read the record tables, that nobody can write them directly, and who can call each function.
begin;
select plan(269);

-- seed one of everything, as the owner, so a "deny" always has a row to hide
select tests.q(tests.goval('abe', $$select public.create_party('{"name":"Party A"}')$$, 'pa'));
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Gazette","original_url":"https://ex.org/g","source_type":"official_document"}')$$, 'sa'));
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Manifesto","original_url":"https://ex.org/m","source_type":"manifesto"}')$$, 'sm'));
select tests.q(tests.go('abe', $$select public.add_citation('{pa}', 1, 'field', 'name', null, '{sa}', 'Name')$$));
select tests.q(tests.go('abe', $$select public.add_manifesto('{pa}', 2, '{sm}', 2023)$$));
select tests.q(tests.go('abe', $$select public.tick_field('{pa}', 3, 'name')$$));
select tests.q(tests.go('abe', $$select public.raise_flag('{pa}', 'name', 'Conflict')$$));
insert into public.acknowledged_warnings (record_id, warning_code, record_version, acknowledged_by) values (tests.subst('{pa}')::uuid, 'single_source', 3, tests.uid('abe'));
insert into public.published_snapshots (record_id, version, data, published_by) values (tests.subst('{pa}')::uuid, 3, '{}', tests.uid('abe'));
insert into public.tags (id, name) values ('00000000-0000-4000-8000-0000000000f1', 'election-2023');
insert into public.record_tags values (tests.subst('{pa}')::uuid, '00000000-0000-4000-8000-0000000000f1');

-- ============ reading: one row per table and person =================================================================
select is(tests.val(who, aal, 'select (count(*) > 0)::text from public.' || tbl), expected, who || ' (' || aal || ') reading ' || tbl)
from (values
  ('anon', 'aal1', 'err:42501'), ('abe', 'aal1', 'val:false'), ('dee', 'aal2', 'val:false'), ('ivy', 'aal2', 'val:false'),
  ('tom', 'aal2', 'val:false'), ('abe', 'aal2', 'val:true'), ('bea', 'aal2', 'val:true'), ('mia', 'aal2', 'val:true'), ('mia', 'aal1', 'val:false')
) as p (who, aal, expected)
cross join (values ('records'), ('parties'), ('sources'), ('party_manifestos'), ('citations'), ('record_history'), ('must_tick_fields'),
                   ('field_ticks'), ('field_flags'), ('acknowledged_warnings'), ('published_snapshots'), ('tags'), ('record_tags')) as t (tbl);

-- ============ writing: nobody has a direct path ======================================================================
select is(tests.run(who, 'aal2', stmt), 'err:42501', who || ': ' || stmt)
from (values ('abe'), ('mia')) as p (who)
cross join (values
  ($$insert into public.records (type, created_by, updated_by) values ('party', '{me}', '{me}')$$),
  ($$update public.records set status = 'published'$$),
  ($$delete from public.records$$),
  ($$insert into public.parties (record_id, name) values (gen_random_uuid(), 'x')$$),
  ($$update public.parties set name = 'x'$$),
  ($$delete from public.parties$$),
  ($$update public.sources set original_url = 'https://x.org'$$),
  ($$delete from public.sources$$),
  ($$insert into public.party_manifestos (party_id, source_id) values (gen_random_uuid(), gen_random_uuid())$$),
  ($$update public.party_manifestos set election_year = 2000$$),
  ($$delete from public.party_manifestos$$),
  ($$insert into public.citations (record_id, subject_kind, field_key, source_id, claim, created_by) values (gen_random_uuid(), 'field', 'name', gen_random_uuid(), 'x', '{me}')$$),
  ($$update public.citations set claim = 'x'$$),
  ($$delete from public.citations$$),
  ($$insert into public.record_history (record_id, record_version, change_kind) values (gen_random_uuid(), 1, 'field')$$),
  ($$update public.record_history set reason = 'x'$$),
  ($$delete from public.record_history$$),
  ($$update public.must_tick_fields set field_key = 'x'$$),
  ($$delete from public.must_tick_fields$$),
  ($$insert into public.field_ticks (record_id, field_key, value_hash, ticked_by) values (gen_random_uuid(), 'name', 'h', '{me}')$$),
  ($$update public.field_ticks set value_hash = 'x'$$),
  ($$delete from public.field_ticks$$),
  ($$update public.field_flags set resolved_at = now()$$),
  ($$delete from public.field_flags$$),
  ($$delete from public.acknowledged_warnings$$),
  ($$update public.published_snapshots set data = '{}'$$),
  ($$delete from public.published_snapshots$$),
  ($$insert into public.tags (name) values ('new')$$),
  ($$update public.tags set name = 'x'$$),
  ($$delete from public.tags$$),
  ($$insert into public.record_tags values (gen_random_uuid(), gen_random_uuid())$$),
  ($$delete from public.record_tags$$),
  ($$truncate public.records$$),
  ($$truncate public.record_history$$)
) as s (stmt);

-- ============ who may call which function ===========================================================================
-- Application functions: signed-in people, not anon
select is(has_function_privilege(r, f, 'execute'), (r = 'authenticated'), r || ' on ' || f)
from (values ('anon'), ('authenticated')) as roles (r)
cross join (values
  ('public.create_party(jsonb)'), ('public.create_source(jsonb)'), ('public.save_record(uuid,integer,jsonb,text)'),
  ('public.submit_for_review(uuid,integer)'), ('public.tick_field(uuid,integer,text,boolean)'), ('public.unticked_fields(uuid)'),
  ('public.raise_flag(uuid,text,text)'), ('public.resolve_flag(uuid,text)'), ('public.verify_record(uuid,integer)'),
  ('public.request_correction(uuid,integer,text)'), ('public.reject_record(uuid,integer,text)'),
  ('public.add_citation(uuid,integer,public.citation_subject,text,uuid,uuid,text,text)'), ('public.remove_citation(uuid,integer)'),
  ('public.add_manifesto(uuid,integer,uuid,integer)'), ('public.remove_manifesto(uuid,integer,uuid)'),
  ('public.publish_checklist(uuid)'), ('public.publish_record(uuid,integer,text[])'), ('public.unpublish_record(uuid,integer,text)'),
  ('public.discard_changes(uuid,integer)'), ('public.delete_record(uuid,integer)'), ('public.restore_record(uuid)'),
  ('public.recently_deleted()'), ('public.source_used_by(uuid)'), ('public.source_replace(uuid,uuid,text)'), ('public.source_retire(uuid,text)')
) as fns (f);

-- Service functions: the service role only
select is(has_function_privilege(r, f, 'execute'), (r = 'service_role'), r || ' on ' || f)
from (values ('anon'), ('authenticated'), ('service_role')) as roles (r)
cross join (values ('public.purge_deleted_records()'), ('public.link_check_due(integer)'), ('public.record_link_result(uuid,integer,boolean)')) as fns (f);

-- Internal helpers: not callable by the application (the service role is the trusted backend and bypasses
-- row-level security anyway, so it is left out of this check)
select is(has_function_privilege(r, f, 'execute'), false, r || ' on internal helper ' || f)
from (values ('anon'), ('authenticated')) as roles (r)
cross join (values
  ('public.rec_actor()'), ('public.rec_lock(uuid,integer)'), ('public.rec_set_status(uuid,public.record_status,text,text)'),
  ('public.rec_touch_edit(uuid)'), ('public.rec_field_hash(uuid,text)'), ('public.rec_create(public.record_type,jsonb)'),
  ('public.rec_snapshot_data(uuid)')
) as fns (f);

-- Nothing else in public is open to anon or signed-in people beyond what this and Phase 1 name
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype
             and has_function_privilege('anon', p.oid, 'execute')
             and p.proname not in ('current_admin_role', 'is_manager', 'is_aal2', 'has_accepted_current_policies')),
          0, 'anon can call no function other than the four read-only helpers');
select is((select string_agg(distinct p.proname::text, ',' order by p.proname::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prorettype <> 'trigger'::regtype and p.proname like 'rec\_%' escape '\'
             and has_function_privilege('authenticated', p.oid, 'execute')),
          null, 'no rec_ helper is callable by signed-in people');

-- ============ the application functions refuse everyone who is not an active, two-factor, terms-accepted person =====
select is(tests.go(who, $$select public.create_party('{"name":"Should not exist"}')$$, aal), 'err:not_authorised', who || ' (' || aal || ') cannot create a Party')
from (values ('abe', 'aal1'), ('dee', 'aal2'), ('ivy', 'aal2'), ('tom', 'aal2')) as p (who, aal);
select is((select count(*)::int from public.parties where name = 'Should not exist'), 0, 'and nothing was created');
select is(tests.go('abe', $$select public.save_record(gen_random_uuid(), 1, '{}')$$), 'err:not_found', 'an active person gets not_found, not an access error, for a missing record');
select is(tests.go(who, $$select public.recently_deleted()$$, aal), 'err:not_authorised', who || ' cannot list Recently deleted')
from (values ('abe', 'aal1'), ('dee', 'aal2'), ('tom', 'aal2')) as p (who, aal);

select * from finish();
rollback;
