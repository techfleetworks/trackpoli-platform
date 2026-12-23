-- Pre-publish checklist ----------------------------------------------------------
create function public.rec_snapshot_data(p_id uuid) returns jsonb
  language plpgsql stable security definer set search_path = ''
  as $$ declare r public.records; f jsonb;
  begin
    select * into r from public.records where id = p_id;
    if r.type = 'party' then select to_jsonb(p) - 'record_id' - 'type' into f from public.parties p where record_id = p_id;
    else select to_jsonb(s) - 'record_id' - 'type' - 'link_failures' - 'link_http_status' - 'link_checked_at' into f from public.sources s where record_id = p_id; end if;
    return jsonb_build_object('type', r.type, 'fields', f,
      'manifestos', coalesce((select jsonb_agg(jsonb_build_object('source_id', source_id, 'election_year', election_year) order by source_id)
                              from public.party_manifestos where party_id = p_id), '[]'),
      'citations', coalesce((select jsonb_agg(jsonb_build_object('subject_kind', subject_kind, 'field_key', field_key, 'row_ref', row_ref,
                              'source_id', source_id, 'claim', claim, 'passage', passage, 'origin', origin, 'created_by', created_by) order by id)
                              from public.citations where record_id = p_id), '[]'));
  end $$;

create function public.publish_checklist(p_id uuid) returns jsonb
  language plpgsql stable security definer set search_path = ''
  as $$ declare r public.records; v jsonb := '[]'::jsonb; j jsonb; k text; snap public.published_snapshots; cur jsonb;
  begin
    perform public.rec_actor();
    select * into r from public.records where id = p_id and deleted_at is null;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    if r.status <> 'verified' then
      v := v || jsonb_build_object('code', 'not_verified', 'level', 'block', 'message', 'The record is not Verified yet.'); end if;
    for k in select unnest(public.unticked_fields(p_id)) loop
      v := v || jsonb_build_object('code', 'not_ticked', 'field', k, 'level', 'block', 'message', 'The field "' || k || '" is not ticked.');
    end loop;
    if r.type = 'party' then
      for k in select f from unnest(array['founding_date','registration_number','registration_status']) f loop
        if (select to_jsonb(p) ->> k from public.parties p where record_id = p_id) is not null
           and not exists (select 1 from public.citations c where c.record_id = p_id and c.subject_kind = 'field' and c.field_key = k) then
          v := v || jsonb_build_object('code', 'source_missing', 'field', k, 'level', 'block', 'message', 'The field "' || k || '" has no source.');
        end if;
      end loop;
      if not exists (select 1 from public.parties where record_id = p_id and btrim(name) <> '') then
        v := v || jsonb_build_object('code', 'required_missing', 'level', 'block', 'message', 'The party name is missing.'); end if;
      if not exists (select 1 from public.citations where record_id = p_id) then
        v := v || jsonb_build_object('code', 'no_source', 'level', 'block', 'message', 'The record has no source.'); end if;
      if exists (select 1 from public.parties a join public.parties b on lower(a.name) = lower(b.name)
                   and a.registration_number is not null and a.registration_number = b.registration_number
                   and b.record_id <> a.record_id join public.records rb on rb.id = b.record_id and rb.deleted_at is null
                 where a.record_id = p_id) then
        v := v || jsonb_build_object('code', 'duplicate', 'level', 'block', 'message', 'Another party has the same name and registration number.');
      elsif exists (select 1 from public.parties a join public.parties b on lower(a.name) = lower(b.name) and b.record_id <> a.record_id
                    join public.records rb on rb.id = b.record_id and rb.deleted_at is null where a.record_id = p_id) then
        v := v || jsonb_build_object('code', 'near_duplicate', 'level', 'warning', 'message', 'Another party has the same name.');
      end if;
      if exists (select 1 from public.parties where record_id = p_id and (abbreviation is null or logo_url is null or ideology is null)) then
        v := v || jsonb_build_object('code', 'optional_empty', 'level', 'warning', 'message', 'Some optional fields are empty.'); end if;
    else
      if not exists (select 1 from public.sources where record_id = p_id and btrim(name) <> '' and original_url is not null) then
        v := v || jsonb_build_object('code', 'required_missing', 'level', 'block', 'message', 'The source name or original link is missing.'); end if;
      if exists (select 1 from public.sources a join public.sources b on lower(a.original_url) = lower(b.original_url) and b.record_id <> a.record_id
                 join public.records rb on rb.id = b.record_id and rb.deleted_at is null where a.record_id = p_id) then
        v := v || jsonb_build_object('code', 'duplicate', 'level', 'block', 'message', 'Another source has the same original link.'); end if;
      if exists (select 1 from public.sources where record_id = p_id and (publication_date < current_date - interval '5 years' or link_status = 'broken')) then
        v := v || jsonb_build_object('code', 'old_or_broken', 'level', 'warning', 'message', 'The source is over 5 years old or its link is broken.'); end if;
      if exists (select 1 from public.sources where record_id = p_id and retired_at is not null) then
        v := v || jsonb_build_object('code', 'source_retired', 'level', 'block', 'message', 'The source is retired.'); end if;
      if exists (select 1 from public.citations c join public.records rc on rc.id = c.record_id and rc.deleted_at is null where c.source_id = p_id) then
        v := v || jsonb_build_object('code', 'linked_from_others', 'level', 'warning', 'message', 'Other records cite this source.'); end if;
    end if;
    if exists (select 1 from public.field_flags where record_id = p_id and resolved_at is null) then
      v := v || jsonb_build_object('code', 'open_conflict', 'level', 'block', 'message', 'A conflict between sources is unresolved.'); end if;
    if exists (select 1 from public.citations c join public.records rs on rs.id = c.source_id
               where c.record_id = p_id and rs.deleted_at is not null)
       or exists (select 1 from public.party_manifestos m join public.records rs on rs.id = m.source_id
               where m.party_id = p_id and rs.deleted_at is not null) then
      v := v || jsonb_build_object('code', 'points_to_deleted', 'level', 'block', 'message', 'A citation or manifesto points to a deleted record.'); end if;
    if exists (select 1 from public.citations c join public.sources s on s.record_id = c.source_id
               where c.record_id = p_id and s.retired_at is not null) then
      v := v || jsonb_build_object('code', 'source_retired', 'level', 'block', 'message', 'A cited source is retired.'); end if;
    if exists (select 1 from public.citations c where c.record_id = p_id and c.subject_kind = 'field' group by c.field_key having count(distinct c.source_id) = 1) then
      v := v || jsonb_build_object('code', 'single_source', 'level', 'warning', 'message', 'A claim rests on only one source.'); end if;
    if exists (select 1 from public.citations c join public.sources s on s.record_id = c.source_id
               where c.record_id = p_id and (s.publication_date < current_date - interval '5 years' or s.link_status = 'broken')) then
      v := v || jsonb_build_object('code', 'old_source', 'level', 'warning', 'message', 'A cited source is old or its link is broken.'); end if;
    select * into snap from public.published_snapshots where record_id = p_id and unpublished_at is null;
    if found then
      cur := public.rec_snapshot_data(p_id);
      select coalesce(jsonb_agg(key), '[]') into j from (
        select key from jsonb_each(cur -> 'fields') e where snap.data -> 'fields' -> e.key is distinct from e.value) d;
      v := v || jsonb_build_object('code', 'replaces_live', 'level', 'warning', 'message', 'Publishing replaces the live version.', 'changed_fields', j);
    end if;
    return v;
  end $$;

-- Publish, unpublish, discard -----------------------------------------------------
create function public.publish_record(p_id uuid, p_version integer, p_acknowledged text[] default '{}') returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records; v_actor uuid := public.rec_actor(); cl jsonb; w jsonb; v_ver integer;
  begin
    r := public.rec_lock(p_id, p_version);
    cl := public.publish_checklist(p_id);
    if exists (select 1 from jsonb_array_elements(cl) e where e ->> 'level' = 'block') then
      raise exception 'publish_blocked' using errcode = 'P0001', detail = cl::text; end if;
    for w in select e from jsonb_array_elements(cl) e where e ->> 'level' = 'warning' loop
      if not ((w ->> 'code') = any (coalesce(p_acknowledged, '{}'))) then
        raise exception 'warning_not_acknowledged' using errcode = 'P0001', detail = (w ->> 'code'); end if;
      insert into public.acknowledged_warnings (record_id, warning_code, record_version, acknowledged_by)
      values (p_id, w ->> 'code', r.version, v_actor) on conflict do nothing;
      perform public.rec_history(p_id, 'warning', w ->> 'code', null, to_jsonb(true));
      perform public.log_event(v_actor, 'record.warning_acknowledged', r.type::text, p_id::text, 'warning acknowledged: ' || (w ->> 'code'));
    end loop;
    update public.published_snapshots set unpublished_at = now() where record_id = p_id and unpublished_at is null;
    perform public.rec_set_status(p_id, 'published', null, 'record.published');
    select version into v_ver from public.records where id = p_id;
    insert into public.published_snapshots (record_id, version, data, published_by)
    values (p_id, v_ver, public.rec_snapshot_data(p_id), v_actor);
    return v_ver;
  end $$;

create function public.unpublish_record(p_id uuid, p_version integer, p_reason text) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records;
  begin
    perform public.rec_actor(); r := public.rec_lock(p_id, p_version);
    if r.status <> 'published' then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
    if btrim(coalesce(p_reason, '')) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
    update public.published_snapshots set unpublished_at = now() where record_id = p_id and unpublished_at is null;
    perform public.rec_set_status(p_id, 'verified', p_reason, 'record.unpublished');
    return (select version from public.records where id = p_id);
  end $$;

create function public.discard_changes(p_id uuid, p_version integer) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records; snap public.published_snapshots; d jsonb;
  begin
    perform public.rec_actor(); r := public.rec_lock(p_id, p_version);
    select * into snap from public.published_snapshots where record_id = p_id and unpublished_at is null;
    if not found or r.status = 'published' then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
    d := snap.data;
    if r.type = 'party' then
      update public.parties t set name = n.name, abbreviation = n.abbreviation, logo_url = n.logo_url,
        founding_date = n.founding_date, registration_number = n.registration_number, registration_status = n.registration_status,
        level = n.level, registered_address = n.registered_address, contact_email = n.contact_email, ideology = n.ideology
      from jsonb_populate_record(null::public.parties, d -> 'fields') n where t.record_id = p_id;
      delete from public.party_manifestos where party_id = p_id;
      insert into public.party_manifestos (party_id, source_id, election_year)
        select p_id, (m ->> 'source_id')::uuid, (m ->> 'election_year')::integer from jsonb_array_elements(d -> 'manifestos') m;
    else
      update public.sources t set name = n.name, original_url = n.original_url, archived_url = n.archived_url, document_title = n.document_title,
        author_org = n.author_org, source_type = n.source_type, publication_date = n.publication_date,
        last_verified_at = n.last_verified_at, summary = n.summary
      from jsonb_populate_record(null::public.sources, d -> 'fields') n where t.record_id = p_id;
    end if;
    delete from public.citations where record_id = p_id;
    insert into public.citations (record_id, subject_kind, field_key, row_ref, source_id, claim, passage, origin, created_by)
      select p_id, (c ->> 'subject_kind')::public.citation_subject, c ->> 'field_key', (c ->> 'row_ref')::uuid,
             (c ->> 'source_id')::uuid, c ->> 'claim', c ->> 'passage', (c ->> 'origin')::public.value_origin, (c ->> 'created_by')::uuid
      from jsonb_array_elements(d -> 'citations') c;
    perform public.rec_set_status(p_id, 'published', null, 'record.changes_discarded');
    perform public.rec_history(p_id, 'field', '*', null, to_jsonb('restored from live version'::text));
    return (select version from public.records where id = p_id);
  end $$;

-- Delete, restore, purge ----------------------------------------------------------
create function public.delete_record(p_id uuid, p_version integer) returns void
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records; v_actor uuid := public.rec_actor();
  begin
    r := public.rec_lock(p_id, p_version);
    if r.status = 'published' or exists (select 1 from public.published_snapshots where record_id = p_id and unpublished_at is null) then
      raise exception 'record_is_published' using errcode = 'P0001'; end if;
    if exists (select 1 from public.citations c join public.records rc on rc.id = c.record_id and rc.deleted_at is null where c.source_id = p_id)
       or exists (select 1 from public.party_manifestos m join public.records rc on rc.id = m.party_id and rc.deleted_at is null where m.source_id = p_id) then
      raise exception 'record_is_cited' using errcode = 'P0001'; end if;
    update public.records set deleted_at = now(), deleted_by = v_actor, previous_status = status, version = version + 1,
           updated_at = now(), updated_by = v_actor where id = p_id;
    perform public.rec_history(p_id, 'status', 'deleted', null, to_jsonb(true));
    perform public.log_event(v_actor, 'record.deleted', r.type::text, p_id::text, 'record deleted: ' || r.type::text);
  end $$;

create function public.restore_record(p_id uuid) returns void
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records; v_actor uuid := public.rec_actor();
  begin
    select * into r from public.records where id = p_id and deleted_at is not null for update;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    if r.deleted_at < now() - interval '30 days' then raise exception 'restore_window_passed' using errcode = 'P0001'; end if;
    update public.records set deleted_at = null, deleted_by = null, status = coalesce(previous_status, 'draft'), previous_status = null,
           version = version + 1, updated_at = now(), updated_by = v_actor where id = p_id;
    perform public.rec_history(p_id, 'status', 'deleted', to_jsonb(true), to_jsonb(false));
    perform public.log_event(v_actor, 'record.restored', r.type::text, p_id::text, 'record restored: ' || r.type::text);
  end $$;

create function public.recently_deleted()
  returns table (id uuid, type public.record_type, name text, deleted_at timestamptz, deleted_by uuid, days_left integer)
  language plpgsql stable security definer set search_path = ''
  as $$ begin
    perform public.rec_actor();
    return query
      select r.id, r.type, coalesce(p.name, s.name), r.deleted_at, r.deleted_by,
             greatest(0, 30 - extract(day from now() - r.deleted_at)::integer)
      from public.records r left join public.parties p on p.record_id = r.id left join public.sources s on s.record_id = r.id
      where r.deleted_at is not null and r.deleted_at >= now() - interval '30 days' order by r.deleted_at desc;
  end $$;

create function public.purge_deleted_records() returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare v_ids uuid[]; v_n integer;
  begin
    perform set_config('trackpoli.purge', 'on', true);
    select array_agg(id) into v_ids from public.records where deleted_at < now() - interval '30 days';
    if v_ids is null then perform set_config('trackpoli.purge', 'off', true); return 0; end if;
    delete from public.party_manifestos where party_id = any (v_ids) or source_id = any (v_ids);
    delete from public.citations where record_id = any (v_ids) or source_id = any (v_ids);
    delete from public.records where id = any (v_ids);
    get diagnostics v_n = row_count;
    perform public.log_event(null, 'record.purged', 'system', null, v_n || ' records purged');
    perform set_config('trackpoli.purge', 'off', true);   -- the permission to delete ends with the purge, not with the transaction
    return v_n;
  end $$;

-- Source maintenance --------------------------------------------------------------
create function public.source_used_by(p_source uuid)
  returns table (record_id uuid, type public.record_type, name text, via text)
  language plpgsql stable security definer set search_path = ''
  as $$ begin
    perform public.rec_actor();
    return query
      select distinct r.id, r.type, coalesce(p.name, s.name), 'citation'::text
      from public.citations c join public.records r on r.id = c.record_id and r.deleted_at is null
      left join public.parties p on p.record_id = r.id left join public.sources s on s.record_id = r.id where c.source_id = p_source
      union
      select r.id, r.type, p.name, 'manifesto'
      from public.party_manifestos m join public.records r on r.id = m.party_id and r.deleted_at is null
      join public.parties p on p.record_id = r.id where m.source_id = p_source;
  end $$;

create function public.source_replace(p_old uuid, p_new uuid, p_reason text) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare v_actor uuid := public.rec_actor(); v_n integer := 0; x uuid;
  begin
    if p_old = p_new then raise exception 'same_source' using errcode = 'P0001'; end if;
    if not exists (select 1 from public.sources where record_id = p_old) or not exists (select 1 from public.sources where record_id = p_new) then
      raise exception 'not_found' using errcode = 'P0001'; end if;      -- both must be Sources
    perform public.rec_lock(p_old, null); perform public.rec_lock(p_new, null);
    if not exists (select 1 from public.sources where record_id = p_new and retired_at is null) then
      raise exception 'source_retired' using errcode = 'P0001'; end if;
    if (select retired_at from public.sources where record_id = p_old) is not null then
      raise exception 'source_retired' using errcode = 'P0001'; end if;
    if btrim(coalesce(p_reason, '')) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
    for x in select distinct record_id from (
        select record_id from public.citations where source_id = p_old
        union select party_id from public.party_manifestos where source_id = p_old) u loop
      perform public.rec_lock(x, null);
      delete from public.party_manifestos m where m.party_id = x and m.source_id = p_old
        and exists (select 1 from public.party_manifestos o where o.party_id = x and o.source_id = p_new);
      update public.party_manifestos set source_id = p_new where party_id = x and source_id = p_old;
      update public.citations set source_id = p_new where record_id = x and source_id = p_old;
      perform public.rec_touch_edit(x);
      perform public.rec_history(x, 'source', null, to_jsonb(p_old), to_jsonb(p_new), p_reason);
      v_n := v_n + 1;
    end loop;
    update public.sources set retired_at = now(), retired_by = v_actor, retired_reason = p_reason, replaced_by = p_new where record_id = p_old;
    update public.records set version = version + 1, updated_at = now(), updated_by = v_actor where id = p_old;
    perform public.rec_history(p_old, 'source', null, null, to_jsonb(p_new), p_reason);
    perform public.log_event(v_actor, 'source.replaced', 'source', p_old::text, 'source replaced', jsonb_build_object('replaced_by', p_new, 'records_updated', v_n));
    return v_n;
  end $$;

create function public.source_retire(p_source uuid, p_reason text) returns void
  language plpgsql security definer set search_path = ''
  as $$ declare v_actor uuid := public.rec_actor();
  begin
    perform public.rec_lock(p_source, null);
    if not exists (select 1 from public.sources where record_id = p_source) then raise exception 'not_found' using errcode = 'P0001'; end if;
    if btrim(coalesce(p_reason, '')) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
    update public.sources set retired_at = now(), retired_by = v_actor, retired_reason = p_reason where record_id = p_source and retired_at is null;
    if not found then raise exception 'source_retired' using errcode = 'P0001'; end if;
    update public.records set version = version + 1, updated_at = now(), updated_by = v_actor where id = p_source;
    perform public.rec_history(p_source, 'source', 'retired', null, to_jsonb(p_reason), p_reason);
    perform public.log_event(v_actor, 'source.retired', 'source', p_source::text, 'source retired');
  end $$;

-- Link checker (service role only) ------------------------------------------------
create function public.link_check_due(p_limit integer default 100)
  returns table (record_id uuid, original_url text)
  language sql stable security definer set search_path = ''
  as $$ select s.record_id, s.original_url from public.sources s join public.records r on r.id = s.record_id and r.deleted_at is null
        where s.retired_at is null and s.original_url is not null
          and (s.link_checked_at is null or s.link_checked_at < now() - interval '7 days')
        order by s.link_checked_at nulls first limit p_limit $$;

create function public.record_link_result(p_source uuid, p_http integer, p_ok boolean) returns public.link_status
  language plpgsql security definer set search_path = ''
  as $$ declare s public.sources; v_new public.link_status;
  begin
    select * into s from public.sources where record_id = p_source for update;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    v_new := case when p_ok then 'ok' when s.link_failures + 1 >= 2 then 'broken' else s.link_status end;
    update public.sources set link_status = v_new, link_checked_at = now(), link_http_status = p_http,
           link_failures = case when p_ok then 0 else link_failures + 1 end where record_id = p_source;
    if v_new = 'broken' and s.link_status <> 'broken' then
      perform public.rec_history(p_source, 'flag', 'original_url', null, to_jsonb('link broken'::text));
    end if;
    return v_new;
  end $$;

-- Function permissions: nothing is callable unless granted here
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in (
    'rec_actor','rec_lock','rec_history','rec_set_status','rec_touch_edit','rec_field_hash','rec_create','rec_snapshot_data',
    'create_party','create_source','save_record','submit_for_review','tick_field','unticked_fields','raise_flag','resolve_flag',
    'verify_record','request_correction','reject_record','add_citation','remove_citation','add_manifesto','remove_manifesto',
    'publish_checklist','publish_record','unpublish_record','discard_changes','delete_record','restore_record','recently_deleted',
    'purge_deleted_records','source_used_by','source_replace','source_retire','link_check_due','record_link_result')
  loop execute format('revoke all on function %s from public, anon, authenticated', f.sig); end loop;
end $$;
grant execute on function public.create_party(jsonb), public.create_source(jsonb), public.save_record(uuid,integer,jsonb,text),
  public.submit_for_review(uuid,integer), public.tick_field(uuid,integer,text,boolean), public.unticked_fields(uuid),
  public.raise_flag(uuid,text,text), public.resolve_flag(uuid,text), public.verify_record(uuid,integer),
  public.request_correction(uuid,integer,text), public.reject_record(uuid,integer,text),
  public.add_citation(uuid,integer,public.citation_subject,text,uuid,uuid,text,text), public.remove_citation(uuid,integer),
  public.add_manifesto(uuid,integer,uuid,integer), public.remove_manifesto(uuid,integer,uuid),
  public.publish_checklist(uuid), public.publish_record(uuid,integer,text[]), public.unpublish_record(uuid,integer,text),
  public.discard_changes(uuid,integer), public.delete_record(uuid,integer), public.restore_record(uuid),
  public.recently_deleted(), public.source_used_by(uuid), public.source_replace(uuid,uuid,text), public.source_retire(uuid,text)
  to authenticated;
grant execute on function public.purge_deleted_records(), public.link_check_due(integer),
  public.record_link_result(uuid,integer,boolean) to service_role;
revoke all on function public.is_active_admin(), public.record_visible(uuid) from public, anon;
grant execute on function public.is_active_admin(), public.record_visible(uuid) to authenticated;
