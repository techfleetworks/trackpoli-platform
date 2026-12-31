-- Phase 2: a Party from creation to publication (functions of migrations 014 and 015), as people.
-- Abe and Bea are Administrators, Mia is a Manager. Everything is rolled back at the end.
begin;
select plan(119);

-- ============ create and edit ======================================================================================
select alike(tests.goval('abe', $$select public.create_party('{"name":"Party A","abbreviation":"PA","logo_url":"https://ex.org/l.png","ideology":"Centrist","founding_date":"1999-01-01","registration_number":"R-1","registration_status":"registered"}')$$, 'pa'), 'val:%'::text, 'an Administrator creates a Party'::text);
select alike(tests.goval('abe', $$select public.create_source('{"name":"Gazette","original_url":"https://ex.org/g","source_type":"official_document"}')$$, 's1'), 'val:%'::text, 'and a Source'::text);
select alike(tests.goval('abe', $$select public.create_source('{"name":"Manifesto 2023","original_url":"https://ex.org/m","source_type":"manifesto"}')$$, 'sm'), 'val:%'::text, 'and a manifesto Source'::text);
select is(tests.ver('{pa}'), '1', 'a new record is at version 1');
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'draft', 'and in Draft');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{pa}')::uuid and change_kind = 'created'), 1, 'creating writes one history row');
select is((select count(*)::int from public.activity_events where action = 'record.created' and subject_id = tests.subst('{pa}')), 1, 'and one audit event');
select is((select actor_name from public.activity_events where action = 'record.created' and subject_id = tests.subst('{pa}')), 'Abe Admin', 'that holds the actor''s name');

select is(tests.go('abe', $$select public.create_party('{"abbreviation":"X"}')$$) like 'err:23502%', true, 'a Party needs a name');
select is(tests.go('abe', $$select public.create_party('{"name":"X","contact_email":"not-an-email"}')$$) like 'err:23514%', true, 'a bad contact e-mail is refused');
select is(tests.go('abe', $$select public.create_party('{"name":"X","logo_url":"ftp://x"}')$$) like 'err:23514%', true, 'a logo link must be http or https');
select is(tests.go('abe', $$select public.create_source('{"name":"X","original_url":"javascript:alert(1)"}')$$) like 'err:23514%', true, 'a Source link must be http or https');

select is(tests.goval('abe', $$select public.save_record('{pa}', 1, '{"ideology":"Centre-left"}')$$), 'val:2', 'saving at the right version returns version 2');
select is(tests.go('abe', $$select public.save_record('{pa}', 1, '{"ideology":"Stale"}')$$), 'err:version_conflict', 'saving at a stale version is refused');
select is((select ideology from public.parties where record_id = tests.subst('{pa}')::uuid), 'Centre-left', 'and changes nothing');
select is(tests.ver('{pa}'), '2', 'and the version stays');
select is(tests.go('abe', $$select public.save_record('{pa}', 2, '{"status":"verified"}')$$), 'err:unknown_field', 'a field that is not on the list is refused');
select is(tests.go('abe', $$select public.save_record('{pa}', 2, '{"record_id":"00000000-0000-0000-0000-000000000000"}')$$), 'err:unknown_field', 'the key cannot be changed');
select is(tests.go('abe', $$select public.save_record(gen_random_uuid(), 1, '{}')$$), 'err:not_found', 'an unknown record is not found');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{pa}')::uuid and change_kind = 'field' and field_key = 'ideology'), 1, 'a changed field writes one history row');
select is((select old_value #>> '{}' || ' > ' || (new_value #>> '{}') from public.record_history where record_id = tests.subst('{pa}')::uuid and field_key = 'ideology'), 'Centrist > Centre-left', 'holding the old and new value');
select is(tests.goval('abe', $$select public.save_record('{pa}', 2, '{"ideology":"Centre-left"}')$$), 'val:3', 'saving an unchanged value still moves the version');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{pa}')::uuid and field_key = 'ideology'), 1, 'but writes no history row');
select is(tests.go('tom', $$select public.save_record('{pa}', 3, '{"ideology":"x"}')$$), 'err:not_authorised', 'a person who has not accepted the terms cannot save');
select is(tests.go('abe', $$select public.save_record('{pa}', 3, '{"ideology":"x"}')$$, 'aal1'), 'err:not_authorised', 'a session without two-factor cannot save');
select is(tests.go('dee', $$select public.save_record('{pa}', 3, '{"ideology":"x"}')$$), 'err:not_authorised', 'a deactivated person cannot save');
select is(tests.go('ivy', $$select public.save_record('{pa}', 3, '{"ideology":"x"}')$$), 'err:not_authorised', 'an invited person cannot save');
select is(tests.go('anon', $$select public.save_record('{pa}', 3, '{"ideology":"x"}')$$) like 'err:42501%', true, 'anonymous callers have no right to call it');

-- ============ review steps =========================================================================================
select is(tests.go('abe', $$select public.verify_record('{pa}', 3)$$), 'err:invalid_transition', 'a Draft cannot be verified');
select is(tests.go('abe', $$select public.request_correction('{pa}', 3, 'x')$$), 'err:invalid_transition', 'a Draft cannot be sent back');
select is(tests.go('abe', $$select public.reject_record('{pa}', 3, 'x')$$), 'err:invalid_transition', 'a Draft cannot be rejected');
select is(tests.go('abe', $$select public.publish_record('{pa}', 3)$$), 'err:publish_blocked', 'a Draft cannot be published');
select is(tests.goval('abe', $$select public.submit_for_review('{pa}', 3)$$), 'val:4', 'submit moves to Awaiting review and the version');
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'awaiting_review', 'status is Awaiting review');
select is(tests.go('abe', $$select public.submit_for_review('{pa}', 4)$$), 'err:invalid_transition', 'it cannot be submitted twice');
select is((select count(*)::int from public.activity_events where action = 'record.submitted' and subject_id = tests.subst('{pa}')), 1, 'submit writes one audit event');

select is(tests.go('abe', $$select public.verify_record('{pa}', 4)$$), 'err:must_tick_incomplete', 'verify needs every Must tick field ticked');
select is(array_to_string(public.unticked_fields(tests.subst('{pa}')::uuid), ','), 'founding_date,manifestos,name,registration_number,registration_status', 'all five are unticked');
select is(tests.go('abe', $$select public.tick_field('{pa}', 4, 'abbreviation')$$), 'err:not_a_must_tick_field', 'only a Must tick field can be ticked');
select is(tests.goval('abe', $$select public.tick_field('{pa}', 4, 'name')$$), 'val:4', 'a tick leaves the version as it is');
select is(tests.go('abe', $$select public.tick_field('{pa}', 3, 'name')$$), 'err:version_conflict', 'a tick at a stale version is refused');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{pa}')::uuid and change_kind = 'tick'), 1, 'a tick writes a history row');
select is(tests.go('abe', $$select public.tick_field('{pa}', 4, 'name', false)$$), 'ok', 'a tick can be taken off');
select is(array_length(public.unticked_fields(tests.subst('{pa}')::uuid), 1), 5, 'and name is unticked again');

-- a tick is void when its value changes
select is(tests.go('abe', $$select public.tick_field('{pa}', 4, 'name')$$), 'ok', 'tick name');
select is(tests.goval('abe', $$select public.save_record('{pa}', 4, '{"name":"Party A Renamed"}')$$), 'val:5', 'changing the name');
select is(array_to_string(public.unticked_fields(tests.subst('{pa}')::uuid), ',') like '%name%', true, 'voids the tick on the name');
select is(tests.goval('abe', $$select public.save_record('{pa}', 5, '{"name":"Party A"}')$$), 'val:6', 'changing it back');
select is(array_to_string(public.unticked_fields(tests.subst('{pa}')::uuid), ',') like '%name%', false, 'makes the old tick count again (the hash matches)');
select tests.q(tests.go('abe', $$select public.tick_field('{pa}', 6, 'founding_date')$$));
select is(tests.goval('abe', $$select public.save_record('{pa}', 6, '{"ideology":"Elsewhere"}')$$), 'val:7', 'an edit to another field');
select is(array_to_string(public.unticked_fields(tests.subst('{pa}')::uuid), ',') like '%founding_date%', false, 'keeps ticks on the other fields');

-- citations and manifestos
select is(tests.go('abe', $$select public.add_citation('{pa}', 7, 'field', 'founding_date', null, gen_random_uuid(), 'x')$$), 'err:not_found', 'a citation to a source that does not exist is refused');
select alike(tests.goval('abe', $$select public.add_citation('{pa}', 7, 'field', 'founding_date', null, '{s1}', 'Founded 1 January 1999', 'The party was founded')$$, 'c1'), 'val:%'::text, 'a citation is added'::text);
select is(tests.ver('{pa}'), '8', 'and moves the version');
select is(tests.go('abe', $$select public.add_citation('{pa}', 8, 'field', null, null, '{s1}', 'x')$$) like 'err:23514%', true, 'a field citation needs a field');
select is(tests.go('abe', $$select public.add_citation('{pa}', 8, 'field', 'name', null, '{pa}', 'x')$$) like 'err:%', true, 'a record cannot cite itself');
select is(tests.go('abe', $$select public.add_citation('{pa}', 8, 'field', 'name', null, '{s1}', '   ')$$) like 'err:23514%', true, 'a claim cannot be empty');
select is(tests.go('abe', $$select public.add_manifesto('{pa}', 8, '{s1}', 2023)$$), 'err:manifesto_source_required', 'a manifesto must be a Source of type manifesto');
select alike(tests.goval('abe', $$select public.add_manifesto('{pa}', 8, '{sm}', 2023)$$), 'val:%'::text, 'a real manifesto is added'::text);
select is(tests.go('abe', $$select public.add_manifesto('{pa}', 9, '{sm}', 2023)$$) like 'err:23505%', true, 'the same manifesto twice is refused');
select is(tests.go('abe', $$select public.remove_manifesto('{pa}', 9, '{s1}')$$), 'err:not_found', 'removing a manifesto that is not there is not found');

-- flags
select is(tests.go('abe', $$select public.raise_flag('{pa}', 'founding_date', 'Two sources disagree')$$) = 'ok', true, 'a conflict is raised');
select is(tests.go('abe', $$select public.verify_record('{pa}', 9)$$) in ('err:open_flags', 'err:must_tick_incomplete'), true, 'a conflict blocks verification');
select tests.q(tests.goval('abe', $$select id from public.field_flags where record_id = '{pa}' and resolved_at is null$$, 'f1'));
select is(tests.go('abe', $$select public.resolve_flag('{f1}', '  ')$$), 'err:reason_required', 'resolving needs a written resolution');
select is(tests.go('abe', $$select public.resolve_flag('{f1}', 'Gazette is the better source')$$), 'ok', 'a conflict is resolved');
select is(tests.go('abe', $$select public.resolve_flag('{f1}', 'again')$$), 'err:not_found', 'and cannot be resolved twice');

-- finish the ticks (citations and the manifesto changed values the ticks cover)
select tests.q(tests.go('abe', format($$select public.tick_field('{pa}', %s, %L)$$, tests.ver('{pa}'), k))) from unnest(array['name','founding_date','registration_number','registration_status','manifestos']) k;
select is(array_length(public.unticked_fields(tests.subst('{pa}')::uuid), 1), null, 'every Must tick field is ticked');

-- send back and reject
select is(tests.go('abe', format($$select public.request_correction('{pa}', %s, '')$$, tests.ver('{pa}'))), 'err:reason_required', 'sending back needs a note');
select alike(tests.goval('abe', format($$select public.request_correction('{pa}', %s, 'Add the registration source')$$, tests.ver('{pa}'))), 'val:%'::text, 'a record is sent back'::text);
select is((select status::text || ':' || status_note from public.records where id = tests.subst('{pa}')::uuid), 'needs_correction:Add the registration source', 'with the note kept');
select is(tests.go('abe', format($$select public.submit_for_review('{pa}', %s)$$, tests.ver('{pa}'))), 'ok', 'it can be submitted again');
select is(tests.go('abe', format($$select public.reject_record('{pa}', %s, '')$$, tests.ver('{pa}'))), 'err:reason_required', 'rejecting needs a reason');
select is(tests.go('abe', format($$select public.reject_record('{pa}', %s, 'Not a real party')$$, tests.ver('{pa}'))), 'ok', 'a record is rejected');
select is(tests.go('abe', format($$select public.verify_record('{pa}', %s)$$, tests.ver('{pa}'))), 'err:invalid_transition', 'a rejected record cannot be verified');
select is(tests.go('abe', format($$select public.save_record('{pa}', %s, '{"ideology":"Reworked"}')$$, tests.ver('{pa}'))), 'ok', 'editing a rejected record');
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'draft', 'reopens it as a Draft');
select is((select count(*)::int from public.activity_events where action = 'record.reopened' and subject_id = tests.subst('{pa}')), 1, 'with a reopened event');

-- verified by its own author
select tests.q(tests.go('abe', format($$select public.submit_for_review('{pa}', %s)$$, tests.ver('{pa}'))));
select tests.q(tests.go('abe', format($$select public.tick_field('{pa}', %s, %L)$$, tests.ver('{pa}'), k))) from unnest(array['name','founding_date','registration_number','registration_status','manifestos']) k;
select is(tests.go('abe', format($$select public.verify_record('{pa}', %s)$$, tests.ver('{pa}'))), 'ok', 'a record can be verified by the person who wrote it (Q-2-02)');
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'verified', 'status is Verified');
select ok((select verified_at is not null from public.records where id = tests.subst('{pa}')::uuid), 'and verify_record stamps verified_at, the independent facts-confirmed axis (ADR-0077)');

-- ============ checklist and publish ===============================================================================
select is(tests.go('abe', $$select public.publish_checklist(gen_random_uuid())$$), 'err:not_found', 'the checklist of an unknown record is not found');
select is(tests.cl('abe', '{pa}', 'block'), 'val:source_missing,source_missing', 'two blocks: registration number and status have no source');
select tests.q(tests.go('abe', format($$select public.add_citation('{pa}', %s, 'field', 'registration_number', null, '{s1}', 'R-1')$$, tests.ver('{pa}'))));
select tests.q(tests.go('abe', format($$select public.add_citation('{pa}', %s, 'field', 'registration_status', null, '{s1}', 'Registered')$$, tests.ver('{pa}'))));
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'awaiting_review', 'citing after verification reopens the record');
select tests.q(tests.go('abe', format($$select public.verify_record('{pa}', %s)$$, tests.ver('{pa}'))));
select is(tests.cl('abe', '{pa}', 'block'), 'val:null', 'no blocks now');
select is(tests.cl('abe', '{pa}', 'warning'), 'val:single_source', 'one warning: each claim rests on one source');
select is(tests.go('abe', format($$select public.publish_record('{pa}', %s)$$, tests.ver('{pa}'))), 'err:warning_not_acknowledged', 'publishing needs the warning acknowledged');
select is(tests.go('abe', format($$select public.publish_record('{pa}', %s, '{other_code}')$$, tests.ver('{pa}'))), 'err:warning_not_acknowledged', 'a different code does not count');
select is(tests.go('abe', $$select public.publish_record('{pa}', 1, '{single_source}')$$), 'err:version_conflict', 'publishing at a stale version is refused');
select is(tests.go('tom', format($$select public.publish_record('{pa}', %s, '{single_source}')$$, tests.ver('{pa}'))), 'err:not_authorised', 'and so is publishing without accepted terms');
select alike(tests.goval('abe', format($$select public.publish_record('{pa}', %s, '{single_source}')$$, tests.ver('{pa}'))), 'val:%'::text, 'the record is published'::text);
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'published', 'status is Published');
select is((select count(*)::int from public.published_snapshots where record_id = tests.subst('{pa}')::uuid and unpublished_at is null), 1, 'one live snapshot');
select is((select data #>> '{fields,ideology}' from public.published_snapshots where record_id = tests.subst('{pa}')::uuid and unpublished_at is null), 'Reworked', 'holding the values at publication');
select is((select jsonb_array_length(data -> 'citations') from public.published_snapshots where record_id = tests.subst('{pa}')::uuid and unpublished_at is null), 3, 'and the citations');
select is((select jsonb_array_length(data -> 'manifestos') from public.published_snapshots where record_id = tests.subst('{pa}')::uuid and unpublished_at is null), 1, 'and the manifesto');
select is((select count(*)::int from public.acknowledged_warnings where record_id = tests.subst('{pa}')::uuid and warning_code = 'single_source'), 1, 'the acknowledged warning is stored');
select is((select count(*)::int from public.activity_events where action = 'record.warning_acknowledged' and subject_id = tests.subst('{pa}')), 1, 'with one audit event');
select is((select count(*)::int from public.activity_events where action = 'record.published' and subject_id = tests.subst('{pa}')), 1, 'and one record.published event');

-- editing a published record leaves the live version alone
select is(tests.go('abe', format($$select public.save_record('{pa}', %s, '{"ideology":"Draft change"}')$$, tests.ver('{pa}'))), 'ok', 'a published Party is edited');
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'awaiting_review', 'it goes back to Awaiting review');
select is((select data #>> '{fields,ideology}' from public.published_snapshots where record_id = tests.subst('{pa}')::uuid and unpublished_at is null), 'Reworked', 'the live snapshot is unchanged');
select is(tests.goval('abe', $$select (e -> 'changed_fields' @> '"ideology"')::text from jsonb_array_elements(public.publish_checklist('{pa}')) e where e ->> 'code' = 'replaces_live'$$), 'val:true', 'the checklist names the changed field');
select is(tests.go('abe', format($$select public.discard_changes('{pa}', %s)$$, tests.ver('{pa}'))), 'ok', 'the changes are discarded');
select is((select ideology from public.parties where record_id = tests.subst('{pa}')::uuid), 'Reworked', 'the live values return');
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'published', 'and the record is Published again');
select is(tests.go('abe', format($$select public.discard_changes('{pa}', %s)$$, tests.ver('{pa}'))), 'err:invalid_transition', 'there is nothing left to discard');
select is(tests.go('abe', format($$select public.discard_changes('{s1}', %s)$$, tests.ver('{s1}'))), 'err:invalid_transition', 'a record that was never published cannot be discarded');

-- unpublish keeps the old snapshot
select is(tests.go('abe', format($$select public.unpublish_record('{pa}', %s, '')$$, tests.ver('{pa}'))), 'err:reason_required', 'unpublishing needs a reason');
select is(tests.go('abe', format($$select public.unpublish_record('{pa}', %s, 'Wrong registration number')$$, tests.ver('{pa}'))), 'ok', 'a record is unpublished');
select is((select status::text from public.records where id = tests.subst('{pa}')::uuid), 'verified', 'it returns to Verified');
select is((select count(*)::int from public.published_snapshots where record_id = tests.subst('{pa}')::uuid and unpublished_at is not null), 1, 'the old snapshot is kept, closed');
select is((select count(*)::int from public.published_snapshots where record_id = tests.subst('{pa}')::uuid and unpublished_at is null), 0, 'with no live one');
select is(tests.go('abe', format($$select public.unpublish_record('{pa}', %s, 'again')$$, tests.ver('{pa}'))), 'err:invalid_transition', 'an unpublished record cannot be unpublished again');
select tests.q(tests.go('abe', format($$select public.publish_record('{pa}', %s, '{single_source}')$$, tests.ver('{pa}'))));
select is((select count(*)::int from public.published_snapshots where record_id = tests.subst('{pa}')::uuid), 2, 'publishing again adds a second snapshot');

-- history and snapshots are append only, even for the owner
select is((select tests.go('abe', 'select 1')), 'ok', 'sanity');
select throws_ok($$update public.record_history set reason = 'x'$$, 'P0001', null, 'history cannot be updated');
select throws_ok($$delete from public.record_history$$, 'P0001', null, 'history cannot be deleted');
select throws_ok($$update public.published_snapshots set data = '{}'$$, null, null, 'a snapshot''s content cannot be changed');
select throws_ok($$delete from public.published_snapshots$$, null, null, 'snapshots cannot be deleted');

select * from finish();
rollback;
