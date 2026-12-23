create function public.rec_actor() returns uuid
  language plpgsql stable security definer set search_path = ''
  as $$ begin
    if not public.is_active_admin() then raise exception 'not_authorised' using errcode = 'P0001'; end if;
    return auth.uid();
  end $$;

create function public.rec_lock(p_id uuid, p_version integer) returns public.records
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records; begin
    select * into r from public.records where id = p_id and deleted_at is null for update;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    if p_version is not null and r.version <> p_version then
      raise exception 'version_conflict' using errcode = 'P0001'; end if;
    return r;
  end $$;

create function public.rec_history(p_record uuid, p_kind public.history_kind, p_field text,
    p_old jsonb, p_new jsonb, p_reason text default null, p_origin public.value_origin default 'admin')
  returns void language plpgsql security definer set search_path = ''
  as $$ declare v_ver integer; v_actor uuid := auth.uid();
  begin
    select version into v_ver from public.records where id = p_record;
    insert into public.record_history (record_id, record_version, actor_id, actor_name, change_kind,
                                       field_key, old_value, new_value, reason, origin)
    values (p_record, v_ver, v_actor, (select display_name from public.profiles where id = v_actor),
            p_kind, p_field, p_old, p_new, p_reason, p_origin);
  end $$;

-- Moves a record to a new status: one history row, one audit event, version + 1.
create function public.rec_set_status(p_id uuid, p_to public.record_status, p_note text, p_action text)
  returns void language plpgsql security definer set search_path = ''
  as $$ declare r public.records; v_actor uuid := auth.uid();
  begin
    select * into r from public.records where id = p_id;
    update public.records set status = p_to, status_note = p_note, version = version + 1,
           updated_at = now(), updated_by = v_actor where id = p_id;
    perform public.rec_history(p_id, 'status', 'status', to_jsonb(r.status::text), to_jsonb(p_to::text), p_note);
    perform public.log_event(v_actor, p_action, r.type::text, p_id::text,
            replace(p_action, '.', ' ') || ': ' || r.type::text, jsonb_build_object('from', r.status, 'to', p_to, 'note', p_note));
  end $$;

-- Any content edit: version + 1. Verified or published records go back to awaiting review,
-- rejected ones to draft. The live snapshot is not touched.
create function public.rec_touch_edit(p_id uuid) returns void
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records;
  begin
    select * into r from public.records where id = p_id;
    if r.status in ('verified', 'published') then
      perform public.rec_set_status(p_id, 'awaiting_review', 'Edited after verification', 'record.reopened');
    elsif r.status = 'rejected' then
      perform public.rec_set_status(p_id, 'draft', null, 'record.reopened');
    else
      update public.records set version = version + 1, updated_at = now(), updated_by = auth.uid() where id = p_id;
    end if;
  end $$;

-- A tick counts only while this hash is unchanged.
create function public.rec_field_hash(p_id uuid, p_key text) returns text
  language plpgsql stable security definer set search_path = ''
  as $$ declare r public.records; v text;
  begin
    select * into r from public.records where id = p_id;
    if p_key = 'manifestos' then
      select md5(coalesce(string_agg(source_id::text || coalesce(election_year::text, ''), ',' order by source_id), ''))
        into v from public.party_manifestos where party_id = p_id;
    elsif p_key = 'claims' then
      select md5(coalesce(string_agg(claim, '|' order by claim), '')) into v from public.citations where source_id = p_id;
    elsif r.type = 'party' then
      select md5(coalesce(to_jsonb(p) ->> p_key, '')) into v from public.parties p where record_id = p_id;
    else
      select md5(coalesce(to_jsonb(s) ->> p_key, '')) into v from public.sources s where record_id = p_id;
    end if;
    return v;
  end $$;

-- Create ------------------------------------------------------------------------
create function public.rec_create(p_type public.record_type, p_data jsonb) returns uuid
  language plpgsql security definer set search_path = ''
  as $$ declare v_id uuid; v_actor uuid := public.rec_actor();
  begin
    insert into public.records (type, created_by, updated_by) values (p_type, v_actor, v_actor) returning id into v_id;
    if p_type = 'party' then
      insert into public.parties select * from jsonb_populate_record(null::public.parties,
        coalesce(p_data, '{}'::jsonb) || jsonb_build_object('record_id', v_id, 'type', 'party'));
    else
      insert into public.sources (record_id, type, name, original_url, archived_url, document_title, author_org,
                                  source_type, publication_date, last_verified_at, summary)
      select v_id, 'source', x.name, x.original_url, x.archived_url, x.document_title, x.author_org,
             coalesce(x.source_type, 'other'), x.publication_date, x.last_verified_at, x.summary
      from jsonb_populate_record(null::public.sources, coalesce(p_data, '{}'::jsonb)) x;
    end if;
    perform public.rec_history(v_id, 'created', null, null, p_data);
    perform public.log_event(v_actor, 'record.created', p_type::text, v_id::text, 'record created: ' || p_type::text);
    return v_id;
  end $$;
create function public.create_party(p_data jsonb) returns uuid language sql security definer set search_path = ''
  as $$ select public.rec_create('party', p_data) $$;
create function public.create_source(p_data jsonb) returns uuid language sql security definer set search_path = ''
  as $$ select public.rec_create('source', p_data) $$;

-- Save fields with optimistic locking ---------------------------------------------
create function public.save_record(p_id uuid, p_version integer, p_changes jsonb, p_reason text default null)
  returns integer language plpgsql security definer set search_path = ''
  as $$ declare r public.records; v_actor uuid := public.rec_actor(); k text; v_old jsonb; v_new jsonb;
          v_allowed text[]; v_before jsonb; v_after jsonb;
  begin
    r := public.rec_lock(p_id, p_version);
    if r.type = 'party' then
      v_allowed := array['name','abbreviation','logo_url','founding_date','registration_number',
                         'registration_status','level','registered_address','contact_email','ideology'];
      select to_jsonb(p) into v_before from public.parties p where record_id = p_id;
    else
      if (select retired_at from public.sources where record_id = p_id) is not null then
        raise exception 'source_retired' using errcode = 'P0001'; end if;
      v_allowed := array['name','original_url','archived_url','document_title','author_org','source_type',
                         'publication_date','last_verified_at','summary'];
      select to_jsonb(s) into v_before from public.sources s where record_id = p_id;
    end if;
    for k in select jsonb_object_keys(p_changes) loop
      if not (k = any (v_allowed)) then raise exception 'unknown_field' using errcode = 'P0001'; end if;
    end loop;
    v_after := v_before || p_changes;
    if r.type = 'party' then
      update public.parties t set name = n.name, abbreviation = n.abbreviation, logo_url = n.logo_url,
        founding_date = n.founding_date, registration_number = n.registration_number,
        registration_status = n.registration_status, level = n.level, registered_address = n.registered_address,
        contact_email = n.contact_email, ideology = n.ideology
      from jsonb_populate_record(null::public.parties, v_after) n where t.record_id = p_id;
    else
      update public.sources t set name = n.name, original_url = n.original_url, archived_url = n.archived_url,
        document_title = n.document_title, author_org = n.author_org, source_type = n.source_type,
        publication_date = n.publication_date, last_verified_at = n.last_verified_at, summary = n.summary,
        link_status = case when n.original_url is distinct from t.original_url then 'unchecked' else t.link_status end,
        link_failures = case when n.original_url is distinct from t.original_url then 0 else t.link_failures end
      from jsonb_populate_record(null::public.sources, v_after) n where t.record_id = p_id;
    end if;
    perform public.rec_touch_edit(p_id);
    for k in select jsonb_object_keys(p_changes) loop
      v_old := v_before -> k;
      if r.type = 'party' then select to_jsonb(p) -> k into v_new from public.parties p where record_id = p_id;
      else select to_jsonb(s) -> k into v_new from public.sources s where record_id = p_id; end if;
      if v_old is distinct from v_new then
        perform public.rec_history(p_id, 'field', k, v_old, v_new, p_reason);
      end if;
    end loop;
    return (select version from public.records where id = p_id);
  end $$;

-- Review steps --------------------------------------------------------------------
create function public.submit_for_review(p_id uuid, p_version integer) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records;
  begin
    perform public.rec_actor(); r := public.rec_lock(p_id, p_version);
    if r.status not in ('draft', 'needs_correction') then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
    if r.type = 'party' and not exists (select 1 from public.parties where record_id = p_id and btrim(name) <> '') then
      raise exception 'required_fields_missing' using errcode = 'P0001'; end if;
    if r.type = 'source' and not exists (select 1 from public.sources where record_id = p_id and btrim(name) <> '' and original_url is not null) then
      raise exception 'required_fields_missing' using errcode = 'P0001'; end if;
    perform public.rec_set_status(p_id, 'awaiting_review', null, 'record.submitted');
    return (select version from public.records where id = p_id);
  end $$;

create function public.tick_field(p_id uuid, p_version integer, p_key text, p_on boolean default true) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records; v_actor uuid := public.rec_actor();
  begin
    r := public.rec_lock(p_id, p_version);
    if not exists (select 1 from public.must_tick_fields where record_type = r.type and field_key = p_key) then
      raise exception 'not_a_must_tick_field' using errcode = 'P0001'; end if;
    if p_on then
      insert into public.field_ticks (record_id, field_key, value_hash, ticked_by)
      values (p_id, p_key, public.rec_field_hash(p_id, p_key), v_actor)
      on conflict (record_id, field_key) do update
        set value_hash = excluded.value_hash, ticked_by = excluded.ticked_by, ticked_at = now();
    else
      delete from public.field_ticks where record_id = p_id and field_key = p_key;
    end if;
    perform public.rec_history(p_id, 'tick', p_key, null, to_jsonb(p_on));
    return r.version;   -- ticks do not change the record, so the version stays
  end $$;

create function public.unticked_fields(p_id uuid) returns text[]
  language sql stable security definer set search_path = ''
  as $$ select coalesce(array_agg(m.field_key order by m.field_key), '{}')
        from public.records r join public.must_tick_fields m on m.record_type = r.type
        left join public.field_ticks t on t.record_id = r.id and t.field_key = m.field_key
        where r.id = p_id and (t.record_id is null or t.value_hash <> public.rec_field_hash(r.id, m.field_key)) $$;

create function public.raise_flag(p_id uuid, p_key text, p_note text) returns uuid
  language plpgsql security definer set search_path = ''
  as $$ declare v_id uuid; v_actor uuid := public.rec_actor();
  begin
    perform public.rec_lock(p_id, null);
    insert into public.field_flags (record_id, field_key, note, raised_by) values (p_id, p_key, p_note, v_actor) returning id into v_id;
    perform public.rec_history(p_id, 'flag', p_key, null, to_jsonb(p_note));
    return v_id;
  end $$;
create function public.resolve_flag(p_flag uuid, p_resolution text) returns void
  language plpgsql security definer set search_path = ''
  as $$ declare f public.field_flags; v_actor uuid := public.rec_actor();
  begin
    select * into f from public.field_flags where id = p_flag and resolved_at is null for update;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    if btrim(coalesce(p_resolution, '')) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
    update public.field_flags set resolved_by = v_actor, resolved_at = now(), resolution = p_resolution where id = p_flag;
    perform public.rec_history(f.record_id, 'flag', f.field_key, to_jsonb(f.note), to_jsonb(p_resolution));
  end $$;

create function public.verify_record(p_id uuid, p_version integer) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records;
  begin
    perform public.rec_actor(); r := public.rec_lock(p_id, p_version);
    if r.status <> 'awaiting_review' then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
    if cardinality(public.unticked_fields(p_id)) > 0 then raise exception 'must_tick_incomplete' using errcode = 'P0001'; end if;
    if exists (select 1 from public.field_flags where record_id = p_id and resolved_at is null) then
      raise exception 'open_flags' using errcode = 'P0001'; end if;
    perform public.rec_set_status(p_id, 'verified', null, 'record.verified');
    update public.records set verified_at = now() where id = p_id;  -- ADR-0077: stamp the independent "facts confirmed" axis
    return (select version from public.records where id = p_id);
  end $$;

create function public.request_correction(p_id uuid, p_version integer, p_note text) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records;
  begin
    perform public.rec_actor(); r := public.rec_lock(p_id, p_version);
    if r.status <> 'awaiting_review' then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
    if btrim(coalesce(p_note, '')) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
    perform public.rec_set_status(p_id, 'needs_correction', p_note, 'record.correction_requested');
    return (select version from public.records where id = p_id);
  end $$;

create function public.reject_record(p_id uuid, p_version integer, p_reason text) returns integer
  language plpgsql security definer set search_path = ''
  as $$ declare r public.records;
  begin
    perform public.rec_actor(); r := public.rec_lock(p_id, p_version);
    if r.status <> 'awaiting_review' then raise exception 'invalid_transition' using errcode = 'P0001'; end if;
    if btrim(coalesce(p_reason, '')) = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
    perform public.rec_set_status(p_id, 'rejected', p_reason, 'record.rejected');
    return (select version from public.records where id = p_id);
  end $$;

-- Citations and manifestos --------------------------------------------------------
create function public.add_citation(p_id uuid, p_version integer, p_kind public.citation_subject, p_field text,
    p_row uuid, p_source uuid, p_claim text, p_passage text default null) returns uuid
  language plpgsql security definer set search_path = ''
  as $$ declare v_id uuid; v_actor uuid := public.rec_actor();
  begin
    perform public.rec_lock(p_id, p_version);
    if exists (select 1 from public.sources where record_id = p_source and retired_at is not null) then
      raise exception 'source_retired' using errcode = 'P0001'; end if;
    if not public.record_visible(p_source) then raise exception 'not_found' using errcode = 'P0001'; end if;
    insert into public.citations (record_id, subject_kind, field_key, row_ref, source_id, claim, passage, created_by)
    values (p_id, p_kind, p_field, p_row, p_source, p_claim, p_passage, v_actor) returning id into v_id;
    perform public.rec_touch_edit(p_id);
    perform public.rec_history(p_id, 'citation', coalesce(p_field, p_kind::text), null, jsonb_build_object('source', p_source, 'claim', p_claim));
    return v_id;
  end $$;
create function public.remove_citation(p_citation uuid, p_version integer) returns void
  language plpgsql security definer set search_path = ''
  as $$ declare c public.citations;
  begin
    perform public.rec_actor();
    select * into c from public.citations where id = p_citation;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    perform public.rec_lock(c.record_id, p_version);
    delete from public.citations where id = p_citation;
    perform public.rec_touch_edit(c.record_id);
    perform public.rec_history(c.record_id, 'citation', coalesce(c.field_key, c.subject_kind::text), jsonb_build_object('source', c.source_id, 'claim', c.claim), null);
  end $$;

create function public.add_manifesto(p_id uuid, p_version integer, p_source uuid, p_year integer) returns uuid
  language plpgsql security definer set search_path = ''
  as $$ declare v_id uuid;
  begin
    perform public.rec_actor(); perform public.rec_lock(p_id, p_version);
    if not exists (select 1 from public.parties where record_id = p_id) then raise exception 'not_found' using errcode = 'P0001'; end if;
    insert into public.party_manifestos (party_id, source_id, election_year) values (p_id, p_source, p_year) returning id into v_id;
    perform public.rec_touch_edit(p_id);
    perform public.rec_history(p_id, 'field', 'manifestos', null, jsonb_build_object('source', p_source, 'year', p_year));
    return v_id;
  end $$;
create function public.remove_manifesto(p_id uuid, p_version integer, p_source uuid) returns void
  language plpgsql security definer set search_path = ''
  as $$ begin
    perform public.rec_actor(); perform public.rec_lock(p_id, p_version);
    delete from public.party_manifestos where party_id = p_id and source_id = p_source;
    if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
    perform public.rec_touch_edit(p_id);
    perform public.rec_history(p_id, 'field', 'manifestos', jsonb_build_object('source', p_source), null);
  end $$;
