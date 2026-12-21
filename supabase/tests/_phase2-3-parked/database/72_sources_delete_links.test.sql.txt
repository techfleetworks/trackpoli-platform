-- Phase 2: Sources (replace, retire, used-by), duplicates, deleting and restoring, the 30-day purge and the link checker.
begin;
select plan(84);

select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Gazette","original_url":"https://ex.org/g","source_type":"official_document","publication_date":"2026-01-01"}')$$, 'sa'));
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Gazette copy","original_url":"https://ex.org/g2","source_type":"official_document"}')$$, 'sb'));
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Manifesto 2019","original_url":"https://ex.org/m19","source_type":"manifesto"}')$$, 'sm'));
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Manifesto 2019 scan","original_url":"https://ex.org/m19b","source_type":"manifesto"}')$$, 'sm2'));
select tests.q(tests.goval('abe', $$select public.create_party('{"name":"Party A"}')$$, 'pa'));
select tests.q(tests.goval('abe', $$select public.create_party('{"name":"Party B"}')$$, 'pb'));
select tests.q(tests.go('abe', $$select public.add_citation('{pa}', 1, 'field', 'name', null, '{sa}', 'Registered as Party A')$$));
select tests.q(tests.go('abe', $$select public.add_manifesto('{pa}', 2, '{sm}', 2019)$$));
select tests.q(tests.go('abe', $$select public.add_citation('{pb}', 1, 'field', 'name', null, '{sa}', 'Registered as Party B')$$));

-- ============ used by =============================================================================================
select is(tests.goval('abe', $$select string_agg(name || ':' || via, ',' order by name || via) from public.source_used_by('{sa}')$$), 'val:Party A:citation,Party B:citation', 'used-by lists the records that cite a Source');
select is(tests.goval('abe', $$select string_agg(name || ':' || via, ',') from public.source_used_by('{sm}')$$), 'val:Party A:manifesto', 'and the manifestos');
select is(tests.goval('abe', $$select count(*)::text from public.source_used_by('{sb}')$$), 'val:0', 'an unused Source is used by nothing');
select is(tests.go('anon', $$select * from public.source_used_by('{sa}')$$) like 'err:42501%', true, 'anonymous callers cannot ask');

-- ============ delete rules ========================================================================================
select is(tests.go('abe', format($$select public.delete_record('{sa}', %s)$$, tests.ver('{sa}'))), 'err:record_is_cited', 'a cited Source cannot be deleted');
select is(tests.go('abe', format($$select public.delete_record('{sm}', %s)$$, tests.ver('{sm}'))), 'err:record_is_cited', 'nor can a Source cited as a manifesto');
select is(tests.go('abe', format($$select public.delete_record('{sa}', 99)$$)), 'err:version_conflict', 'a stale version is refused');
select is(tests.go('tom', format($$select public.delete_record('{sb}', %s)$$, tests.ver('{sb}'))), 'err:not_authorised', 'a person without accepted terms cannot delete');

-- ============ replace and retire ==================================================================================
select is(tests.go('abe', $$select public.source_replace('{sa}', '{sa}', 'x')$$), 'err:same_source', 'a Source cannot replace itself');
select is(tests.go('abe', $$select public.source_replace('{sa}', '{sb}', '')$$), 'err:reason_required', 'replacing needs a reason');
select is(tests.go('abe', $$select public.source_replace('{sa}', gen_random_uuid(), 'x')$$), 'err:not_found', 'the new Source must exist');
select is(tests.go('abe', $$select public.source_replace('{sa}', '{pa}', 'x')$$), 'err:not_found', 'and be a Source, not a Party');
select is(tests.goval('abe', $$select public.source_replace('{sa}', '{sb}', 'Better copy')$$), 'val:2', 'replace reports the number of records changed');
select is((select count(*)::int from public.citations where source_id = tests.subst('{sa}')::uuid), 0, 'no citation is left on the old Source');
select is((select count(*)::int from public.citations where source_id = tests.subst('{sb}')::uuid), 2, 'both moved to the new one');
select is((select (retired_at is not null)::text || ':' || retired_reason || ':' || (replaced_by = tests.subst('{sb}')::uuid)::text from public.sources where record_id = tests.subst('{sa}')::uuid), 'true:Better copy:true', 'the old Source is retired, with the reason and its replacement');
select is(tests.go('abe', $$select public.source_replace('{sa}', '{sb}', 'again')$$), 'err:source_retired', 'a retired Source cannot be replaced again');
select is(tests.go('abe', $$select public.source_replace('{sb}', '{sa}', 'back')$$), 'err:source_retired', 'and cannot be the replacement');
select is((select count(*)::int from public.activity_events where action = 'source.replaced' and subject_id = tests.subst('{sa}')), 1, 'replacing writes one audit event');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{pa}')::uuid and change_kind = 'source'), 1, 'and a history row on each record changed');
select is(tests.go('abe', format($$select public.add_citation('{pa}', %s, 'field', 'name', null, '{sa}', 'x')$$, tests.ver('{pa}'))), 'err:source_retired', 'a retired Source cannot take a new citation');
select is(tests.go('abe', format($$select public.save_record('{sa}', %s, '{"summary":"x"}')$$, tests.ver('{sa}'))), 'err:source_retired', 'and cannot be edited');

select is(tests.go('abe', $$select public.source_retire('{sm2}', '')$$), 'err:reason_required', 'retiring needs a reason');
select is(tests.go('abe', $$select public.source_retire('{sm2}', 'Link is dead')$$), 'ok', 'a Source is retired');
select is(tests.go('abe', $$select public.source_retire('{sm2}', 'again')$$), 'err:source_retired', 'and not twice');
select is(tests.go('abe', $$select public.source_retire('{pa}', 'x')$$), 'err:not_found', 'a Party is not a Source, so it cannot be retired');
select is((select count(*)::int from public.activity_events where action = 'source.retired'), 1, 'retiring writes one audit event');

-- a manifesto is re-pointed too
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Manifesto 2019 clean","original_url":"https://ex.org/m19c","source_type":"manifesto"}')$$, 'sm3'));
select is(tests.goval('abe', $$select public.source_replace('{sm}', '{sm3}', 'Cleaner scan')$$), 'val:1', 'replacing a manifesto Source changes the one Party');
select is((select source_id::text from public.party_manifestos where party_id = tests.subst('{pa}')::uuid), tests.subst('{sm3}'), 'and its manifesto row points to the new one');
select is(tests.go('abe', $$select public.source_replace('{sb}', '{pa}', 'x')$$), 'err:not_found', 'a Party cannot be the replacement');

-- ============ duplicates and warnings on the checklist ==============================================================
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Dupe","original_url":"HTTPS://ex.org/g2","source_type":"other"}')$$, 'sd'));
select is(tests.cl('abe', '{sd}', 'block') like '%duplicate%', true, 'two Sources with the same link (any case) block each other');
select tests.q(tests.go('abe', format($$select public.save_record('{sd}', %s, '{"original_url":"https://ex.org/other"}')$$, tests.ver('{sd}'))));
select is(tests.cl('abe', '{sd}', 'block') like '%duplicate%', false, 'a different link clears it');
select tests.q(tests.go('abe', format($$select public.save_record('{pb}', %s, '{"name":"party a"}')$$, tests.ver('{pb}'))));
select is(tests.cl('abe', '{pb}', 'warning'), 'val:near_duplicate,optional_empty,single_source', 'the same name only warns');
select tests.q(tests.go('abe', format($$select public.save_record('{pb}', %s, '{"registration_number":"R-9"}')$$, tests.ver('{pb}'))));
select tests.q(tests.go('abe', format($$select public.save_record('{pa}', %s, '{"registration_number":"R-9"}')$$, tests.ver('{pa}'))));
select is(tests.cl('abe', '{pb}', 'block') like '%duplicate%', true, 'the same name and registration number blocks');
select tests.q(tests.go('abe', format($$select public.save_record('{pb}', %s, '{"name":"Party B"}')$$, tests.ver('{pb}'))));
select tests.q(tests.go('abe', format($$select public.save_record('{pa}', %s, '{"registration_number":null}')$$, tests.ver('{pa}'))));
select tests.q(tests.go('abe', format($$select public.save_record('{pb}', %s, '{"registration_number":null}')$$, tests.ver('{pb}'))));
select is(tests.cl('abe', '{pb}', 'block') like '%duplicate%', false, 'distinct names clear it again');

select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Old","original_url":"https://ex.org/old","source_type":"news_article","publication_date":"2015-01-01"}')$$, 'so'));
select tests.q(tests.go('abe', format($$select public.add_citation('{pb}', %s, 'field', 'name', null, '{so}', 'Named in 2015')$$, tests.ver('{pb}'))));
select is(tests.cl('abe', '{pb}', 'warning') like '%old_source%', true, 'a citation to a Source older than 5 years warns');
select is(tests.cl('abe', '{so}', 'warning') like '%old_or_broken%', true, 'and the old Source warns on its own checklist');
select is(tests.cl('abe', '{so}', 'warning') like '%linked_from_others%', true, 'with a note that other records cite it');

-- ============ delete, recently deleted, restore ===================================================================
select is(tests.go('abe', format($$select public.delete_record('{sd}', %s)$$, tests.ver('{sd}'))), 'ok', 'an uncited Source is deleted');
select is((select count(*)::int from public.records where id = tests.subst('{sd}')::uuid and deleted_at is not null), 1, 'it is soft deleted (the row stays)');
select is(tests.goval('abe', $$select count(*)::text from public.records where id = '{sd}'$$), 'val:0', 'and hidden from normal reads');
select is(tests.goval('abe', $$select count(*)::text from public.sources where record_id = '{sd}'$$), 'val:0', 'including the Source table');
select is(tests.go('abe', $$select public.save_record('{sd}', 99, '{}')$$), 'err:not_found', 'a deleted record cannot be saved');
select is(tests.go('abe', $$select public.delete_record('{sd}', 99)$$), 'err:not_found', 'or deleted twice');
select is(tests.goval('abe', $$select name || ':' || days_left from public.recently_deleted()$$), 'val:Dupe:30', 'Recently deleted shows the name and 30 days left');
select is((select count(*)::int from public.activity_events where action = 'record.deleted' and subject_id = tests.subst('{sd}')), 1, 'deleting writes one audit event');
select is(tests.go('abe', $$select public.restore_record('{sd}')$$), 'ok', 'a deleted record is restored');
select is((select status::text from public.records where id = tests.subst('{sd}')::uuid), 'draft', 'to the status it had');
select is(tests.go('abe', $$select public.restore_record('{sd}')$$), 'err:not_found', 'a record that is not deleted cannot be restored');
select is(tests.go('abe', $$select public.restore_record(gen_random_uuid())$$), 'err:not_found', 'an unknown one neither');

-- published and reopened-but-live records are not deletable
select tests.q(tests.goval('abe', $$select public.create_party('{"name":"Live Party","abbreviation":"LP","logo_url":"https://ex.org/l.png","ideology":"x"}')$$, 'pl'));
select tests.q(tests.go('abe', $$select public.add_citation('{pl}', 1, 'field', 'name', null, '{sb}', 'Name')$$));
select tests.q(tests.go('abe', $$select public.add_citation('{pl}', 2, 'field', 'name', null, '{so}', 'Name again')$$));
select tests.q(tests.go('abe', $$select public.add_manifesto('{pl}', 3, '{sm3}', 2023)$$));
select tests.q(tests.go('abe', format($$select public.submit_for_review('{pl}', %s)$$, tests.ver('{pl}'))));
select tests.q(tests.go('abe', format($$select public.tick_field('{pl}', %s, %L)$$, tests.ver('{pl}'), k))) from unnest(array['name','founding_date','registration_number','registration_status','manifestos']) k;
select tests.q(tests.go('abe', format($$select public.verify_record('{pl}', %s)$$, tests.ver('{pl}'))));
select is(tests.go('abe', format($$select public.publish_record('{pl}', %s, '{single_source,optional_empty,old_source}')$$, tests.ver('{pl}'))), 'ok', 'a Party is published');
select is(tests.go('abe', format($$select public.delete_record('{pl}', %s)$$, tests.ver('{pl}'))), 'err:record_is_published', 'a Published record cannot be deleted');
select tests.q(tests.go('abe', format($$select public.save_record('{pl}', %s, '{"ideology":"changed"}')$$, tests.ver('{pl}'))));
select is((select status::text from public.records where id = tests.subst('{pl}')::uuid), 'awaiting_review', 'edited, it shows Changes awaiting review');
select is(tests.go('abe', format($$select public.delete_record('{pl}', %s)$$, tests.ver('{pl}'))), 'err:record_is_published', 'but is still live, so it still cannot be deleted');
select is(tests.go('abe', format($$select public.delete_record('{sb}', %s)$$, tests.ver('{sb}'))), 'err:record_is_cited', 'a Source cited by a live Party is protected');

-- a deleted Source blocks publishing the record that cites it
select tests.q(tests.go('abe', format($$select public.unpublish_record('{pl}', %s, 'Taking down')$$, tests.ver('{pl}'))));
select tests.q(tests.goval('abe', $$select public.create_source('{"name":"Soon gone","original_url":"https://ex.org/gone","source_type":"other"}')$$, 'sg'));
select tests.q(tests.go('abe', format($$select public.add_citation('{pl}', %s, 'field', 'abbreviation', null, '{sg}', 'Abbreviation')$$, tests.ver('{pl}'))));
select tests.q(tests.go('abe', format($$select public.remove_citation(c.id, %s) from public.citations c where c.record_id = '{pl}' and c.source_id = '{sg}'$$, tests.ver('{pl}'))));
select is(tests.go('abe', format($$select public.delete_record('{sg}', %s)$$, tests.ver('{sg}'))), 'ok', 'once no one cites it a Source can be deleted');

-- ============ purge after 30 days ===================================================================================
update public.records set deleted_at = now() - interval '31 days' where id = tests.subst('{sd}')::uuid;  -- not deleted yet: no effect
select tests.q(tests.go('abe', format($$select public.delete_record('{sd}', %s)$$, tests.ver('{sd}'))));
update public.records set deleted_at = now() - interval '31 days' where id = tests.subst('{sd}')::uuid;
select is(tests.go('abe', $$select public.restore_record('{sd}')$$), 'err:restore_window_passed', 'after 30 days a record cannot be restored');
select is(tests.goval('abe', $$select count(*)::text from public.recently_deleted() where id = '{sd}'$$), 'val:0', 'and is gone from Recently deleted');
select is(tests.go('abe', $$select public.purge_deleted_records()$$) like 'err:42501%', true, 'an Administrator cannot run the purge');
select is(tests.goval('service', $$select public.purge_deleted_records()::text$$), 'val:1', 'the purge removes one record: only the one past 30 days');
select is((select count(*)::int from public.records where id = tests.subst('{sd}')::uuid), 0, 'it is gone');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{sd}')::uuid), 0, 'with its history');
select is((select count(*)::int from public.records where id = tests.subst('{sg}')::uuid and deleted_at is not null), 1, 'a record deleted today is kept');
select is((select count(*)::int from public.activity_events where action = 'record.purged'), 1, 'the purge writes one audit event');
select is(tests.goval('service', $$select public.purge_deleted_records()::text$$), 'val:0', 'a second purge finds nothing');
select throws_ok($$delete from public.record_history$$, 'P0001', null, 'outside the purge, history still cannot be deleted');

-- ============ link checker (service role only) ======================================================================
select is(tests.go('abe', $$select * from public.link_check_due()$$) like 'err:42501%', true, 'an Administrator cannot ask which links are due');
select is(tests.go('abe', $$select public.record_link_result('{sb}', 200, true)$$) like 'err:42501%', true, 'or report a result');
select is(tests.goval('service', $$select count(*)::text from public.link_check_due()$$) in ('val:3'), true, 'unchecked, live, unretired Sources are due');
select is(tests.goval('service', $$select count(*)::text from public.link_check_due(2)$$), 'val:2', 'the limit is honoured');
select is(tests.goval('service', $$select count(*)::text from public.link_check_due() where record_id = '{sa}'$$), 'val:0', 'a retired Source is not due');
select is(tests.goval('service', $$select count(*)::text from public.link_check_due() where record_id = '{sg}'$$), 'val:0', 'nor is a deleted one');
select is(tests.goval('service', $$select public.record_link_result('{sb}', 503, false)::text$$), 'val:unchecked', 'one failure does not break a link');
select is(tests.goval('service', $$select public.record_link_result('{sb}', 503, false)::text$$), 'val:broken', 'the second failure does');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{sb}')::uuid and change_kind = 'flag' and field_key = 'original_url'), 1, 'and writes one history row');
select is(tests.goval('service', $$select public.record_link_result('{sb}', 502, false)::text$$), 'val:broken', 'a third failure keeps it broken');
select is((select count(*)::int from public.record_history where record_id = tests.subst('{sb}')::uuid and change_kind = 'flag' and field_key = 'original_url'), 1, 'without another history row');
select is(tests.cl('abe', '{sb}', 'warning') like '%old_or_broken%', true, 'a broken link warns on the Source''s checklist');
select is(tests.goval('service', $$select public.record_link_result('{sb}', 200, true)::text$$), 'val:ok', 'a success clears it');
select is((select link_failures from public.sources where record_id = tests.subst('{sb}')::uuid), 0, 'and the failure count');
select is(tests.goval('service', $$select count(*)::text from public.link_check_due() where record_id = '{sb}'$$), 'val:0', 'a checked link is not due for 7 days');
update public.sources set link_checked_at = now() - interval '8 days' where record_id = tests.subst('{sb}')::uuid;
select is(tests.goval('service', $$select count(*)::text from public.link_check_due() where record_id = '{sb}'$$), 'val:1', 'and is due again after that');
select is(tests.go('service', $$select public.record_link_result(gen_random_uuid(), 200, true)$$), 'err:not_found', 'a result for an unknown Source is not found');
select tests.q(tests.go('abe', format($$select public.save_record('{sb}', %s, '{"original_url":"https://ex.org/new"}')$$, tests.ver('{sb}'))));
select is((select link_status::text || ':' || link_failures from public.sources where record_id = tests.subst('{sb}')::uuid), 'unchecked:0', 'changing the link resets its status');

select * from finish();
rollback;
