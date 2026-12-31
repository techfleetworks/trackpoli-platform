create type public.record_type   as enum ('party', 'source');
create type public.record_status as enum ('draft', 'awaiting_review', 'needs_correction', 'rejected', 'verified', 'published');
create type public.value_origin  as enum ('admin', 'ai_populated', 'imported');
create type public.history_kind  as enum ('created', 'field', 'status', 'citation', 'tick', 'warning', 'flag', 'source', 'tag');

-- Active administrator, verified two-factor session, current terms accepted.
create function public.is_active_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select public.current_admin_role() is not null
               and public.is_aal2()
               and public.has_accepted_current_policies() $$;

create table public.records (
  id              uuid primary key default gen_random_uuid(),
  type            public.record_type not null,
  status          public.record_status not null default 'draft',
  version         integer not null default 1,
  status_note     text,
  previous_status public.record_status,          -- status before deletion, used by restore
  created_by      uuid not null,                 -- no foreign key: records outlive profiles
  updated_by      uuid not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  verified_at     timestamptz,                   -- ADR-0077: when the facts were last confirmed; null = never. Independent axis from status.
  deleted_at      timestamptz,
  deleted_by      uuid,
  unique (id, type)
);
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index records_type_status_idx on public.records (type, status) where deleted_at is null;
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index records_deleted_idx     on public.records (deleted_at) where deleted_at is not null;
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
-- ADR-0077: supports the "needs re-verification" filter (verified_at null / stale among live records).
create index records_verified_at_idx on public.records (verified_at) where deleted_at is null;

create function public.record_visible(p_id uuid) returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.records where id = p_id and deleted_at is null) $$;

create type public.party_registration_status as enum ('registered', 'deregistered', 'suspended');
create type public.party_level               as enum ('federal', 'state', 'lga');
create type public.source_type as enum
  ('official_document', 'news_article', 'manifesto', 'social_media', 'press_release', 'interview', 'other');
create type public.link_status as enum ('unchecked', 'ok', 'broken');

create table public.parties (
  record_id           uuid primary key,
  type                public.record_type not null default 'party' check (type = 'party'),
  foreign key (record_id, type) references public.records (id, type) on delete cascade,
  name                text not null check (char_length(btrim(name)) between 1 and 200),
  abbreviation        text check (char_length(abbreviation) <= 30),
  logo_url            text check (logo_url ~* '^https?://'),
  founding_date       date,
  registration_number text check (char_length(registration_number) <= 60),
  registration_status public.party_registration_status,
  level               public.party_level,
  registered_address  text check (char_length(registered_address) <= 500),
  contact_email       text check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  ideology            text check (char_length(ideology) <= 2000)
);

create table public.sources (
  record_id            uuid primary key,
  type                 public.record_type not null default 'source' check (type = 'source'),
  foreign key (record_id, type) references public.records (id, type) on delete cascade,
  name                 text not null check (char_length(btrim(name)) between 1 and 300),
  original_url         text check (original_url ~* '^https?://'),
  archived_url         text check (archived_url ~* '^https?://'),
  document_title       text check (char_length(document_title) <= 500),
  author_org           text check (char_length(author_org) <= 300),
  source_type          public.source_type not null default 'other',
  publication_date     date,
  last_verified_at     timestamptz,
  summary              text check (char_length(summary) <= 2000),
  link_status          public.link_status not null default 'unchecked',
  link_checked_at      timestamptz,
  link_http_status     integer,
  link_failures        integer not null default 0,
  retired_at           timestamptz,
  retired_by           uuid,
  retired_reason       text,
  replaced_by          uuid references public.records (id) on delete set null
);
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index sources_url_idx on public.sources (lower(original_url));
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index sources_link_due_idx on public.sources (link_checked_at nulls first) where retired_at is null;
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index parties_name_idx on public.parties (lower(name));

create table public.party_manifestos (
  id            uuid primary key default gen_random_uuid(),
  party_id      uuid not null references public.parties (record_id) on delete cascade,
  source_id     uuid not null references public.sources (record_id),
  election_year integer check (election_year between 1900 and 2100),
  unique (party_id, source_id)
);
create function public.manifesto_must_be_manifesto() returns trigger
  language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.sources where record_id = new.source_id and source_type = 'manifesto') then
    raise exception 'manifesto_source_required' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger party_manifestos_type_check before insert or update on public.party_manifestos
  for each row execute function public.manifesto_must_be_manifesto();

create type public.citation_subject as enum ('field', 'row', 'record');
create table public.citations (
  id           uuid primary key default gen_random_uuid(),
  record_id    uuid not null references public.records (id) on delete cascade,
  subject_kind public.citation_subject not null,
  field_key    text,
  row_ref      uuid,
  source_id    uuid not null,
  source_type  public.record_type not null default 'source' check (source_type = 'source'),
  foreign key (source_id, source_type) references public.records (id, type),
  claim        text not null check (char_length(btrim(claim)) between 1 and 500),
  passage      text check (char_length(passage) <= 300),
  origin       public.value_origin not null default 'admin',
  created_by   uuid not null,
  created_at   timestamptz not null default now(),
  check (source_id <> record_id),
  check ((subject_kind = 'field'  and field_key is not null and row_ref is null)
      or (subject_kind = 'row'    and row_ref is not null)
      or (subject_kind = 'record' and field_key is null and row_ref is null))
);
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index citations_record_idx on public.citations (record_id);
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index citations_source_idx on public.citations (source_id);

create table public.record_history (
  id             bigint generated always as identity primary key,
  record_id      uuid not null references public.records (id) on delete cascade,
  record_version integer not null,
  occurred_at    timestamptz not null default now(),
  actor_id       uuid,
  actor_name     text,                      -- snapshot of display_name
  change_kind    public.history_kind not null,
  field_key      text,
  old_value      jsonb,
  new_value      jsonb,
  reason         text,
  origin         public.value_origin not null default 'admin'
);
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index record_history_record_idx on public.record_history (record_id, occurred_at desc);

create table public.must_tick_fields (
  record_type public.record_type not null,
  field_key   text not null,
  primary key (record_type, field_key)
);
insert into public.must_tick_fields values
  ('party', 'name'), ('party', 'founding_date'), ('party', 'registration_number'),
  ('party', 'registration_status'), ('party', 'manifestos'),
  ('source', 'name'), ('source', 'original_url'), ('source', 'claims');

create table public.field_ticks (
  record_id  uuid not null references public.records (id) on delete cascade,
  field_key  text not null,
  value_hash text not null,                 -- a tick counts only while the value is unchanged
  ticked_by  uuid not null,
  ticked_at  timestamptz not null default now(),
  primary key (record_id, field_key)
);

create type public.flag_kind as enum ('conflict');
create table public.field_flags (
  id          uuid primary key default gen_random_uuid(),
  record_id   uuid not null references public.records (id) on delete cascade,
  field_key   text not null,
  kind        public.flag_kind not null default 'conflict',
  note        text not null check (char_length(btrim(note)) > 0),
  raised_by   uuid not null,
  raised_at   timestamptz not null default now(),
  resolved_by uuid,
  resolved_at timestamptz,
  resolution  text
);
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create index field_flags_open_idx on public.field_flags (record_id) where resolved_at is null;

create table public.acknowledged_warnings (
  record_id       uuid not null references public.records (id) on delete cascade,
  warning_code    text not null,
  record_version  integer not null,
  acknowledged_by uuid not null,
  acknowledged_at timestamptz not null default now(),
  primary key (record_id, warning_code, record_version)
);

create table public.published_snapshots (
  id             bigint generated always as identity primary key,
  record_id      uuid not null references public.records (id) on delete cascade,
  version        integer not null,
  data           jsonb not null,
  published_by   uuid not null,
  published_at   timestamptz not null default now(),
  unpublished_at timestamptz
);
-- migration-safety:ignore=index-not-concurrent brand-new table, no readers yet
create unique index published_snapshots_live_idx on public.published_snapshots (record_id) where unpublished_at is null;

create table public.tags (
  id   uuid primary key default gen_random_uuid(),
  name extensions.citext not null unique check (char_length(name) between 1 and 60)
);
create table public.record_tags (
  record_id uuid not null references public.records (id) on delete cascade,
  tag_id    uuid not null references public.tags (id) on delete cascade,
  primary key (record_id, tag_id)
);

-- History and snapshots are append only. Only the purge job (which sets trackpoli.purge) may delete.
create function public.record_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and current_setting('trackpoli.purge', true) = 'on' then return old; end if;
  if tg_table_name = 'published_snapshots' and tg_op = 'UPDATE' then
    -- closing a live snapshot is the one allowed change
    if old.unpublished_at is null and new.unpublished_at is not null
       and new.record_id = old.record_id and new.version = old.version and new.data = old.data
       and new.published_by = old.published_by and new.published_at = old.published_at then
      return new;
    end if;
  end if;
  raise exception '% is append only', tg_table_name;
end $$;
create trigger record_history_append_only before update or delete on public.record_history
  for each row execute function public.record_append_only();
create trigger published_snapshots_append_only before update or delete on public.published_snapshots
  for each row execute function public.record_append_only();

-- Row Level Security: reads for active administrators only, no direct writes.
alter table public.records               enable row level security;
alter table public.parties               enable row level security;
alter table public.sources               enable row level security;
alter table public.party_manifestos      enable row level security;
alter table public.citations             enable row level security;
alter table public.record_history        enable row level security;
alter table public.must_tick_fields      enable row level security;
alter table public.field_ticks           enable row level security;
alter table public.field_flags           enable row level security;
alter table public.acknowledged_warnings enable row level security;
alter table public.published_snapshots   enable row level security;
alter table public.tags                  enable row level security;
alter table public.record_tags           enable row level security;

revoke all on public.records, public.parties, public.sources, public.party_manifestos, public.citations,
  public.record_history, public.must_tick_fields, public.field_ticks, public.field_flags,
  public.acknowledged_warnings, public.published_snapshots, public.tags, public.record_tags
  from anon, authenticated;
grant select on public.records, public.parties, public.sources, public.party_manifestos, public.citations,
  public.record_history, public.must_tick_fields, public.field_ticks, public.field_flags,
  public.acknowledged_warnings, public.published_snapshots, public.tags, public.record_tags to authenticated;

create policy records_select on public.records for select to authenticated
  using ((select public.is_active_admin()) and deleted_at is null);
create policy parties_select on public.parties for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy sources_select on public.sources for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy manifestos_select on public.party_manifestos for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(party_id));
create policy citations_select on public.citations for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy history_select on public.record_history for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy must_tick_select on public.must_tick_fields for select to authenticated
  using ((select public.is_active_admin()));
create policy ticks_select on public.field_ticks for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy flags_select on public.field_flags for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy acks_select on public.acknowledged_warnings for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy snapshots_select on public.published_snapshots for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
create policy tags_select on public.tags for select to authenticated
  using ((select public.is_active_admin()));
create policy record_tags_select on public.record_tags for select to authenticated
  using ((select public.is_active_admin()) and public.record_visible(record_id));
