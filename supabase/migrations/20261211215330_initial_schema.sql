-- AI Release Radar – Grundschema
--
-- companies     beobachtete KI-Unternehmen
-- sources       Recherchequellen (RSS-Feeds, News-Seiten) je Unternehmen
-- scan_runs     Protokoll jedes Scans inkl. KI-Verbrauch (Kostenkontrolle)
-- releases      bedeutende Veröffentlichungen – das, was die App anzeigt
-- source_items  jeder gefundene Artikel; Duplikatschutz über url_key
-- push_devices  Expo-Push-Tokens der Handys

-- ---------------------------------------------------------------------------
-- Tabellen
-- ---------------------------------------------------------------------------

create table public.companies (
  id          text primary key,
  name        text not null,
  website     text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.sources (
  id                    bigint generated always as identity primary key,
  company_id            text not null references public.companies (id) on delete cascade,
  name                  text not null,
  url                   text not null unique,
  kind                  text not null check (kind in ('rss', 'html')),
  fast_check            boolean not null default false,  -- auch beim Schnellcheck abfragen
  is_active             boolean not null default true,
  last_checked_at       timestamptz,
  last_success_at       timestamptz,
  last_error            text,
  consecutive_failures  integer not null default 0,
  created_at            timestamptz not null default now()
);

create table public.scan_runs (
  id                bigint generated always as identity primary key,
  trigger           text not null check (trigger in ('scheduled', 'quick', 'manual')),
  status            text not null default 'running'
                    check (status in ('running', 'success', 'partial', 'error', 'skipped')),
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  sources_checked   integer not null default 0,
  sources_failed    integer not null default 0,
  items_found       integer not null default 0,
  items_new         integer not null default 0,
  items_analyzed    integer not null default 0,
  releases_created  integer not null default 0,
  duplicates_found  integer not null default 0,
  input_tokens      integer not null default 0,
  output_tokens     integer not null default 0,
  cost_usd          numeric(10, 6) not null default 0,
  error             text
);

create index scan_runs_started_idx on public.scan_runs (started_at desc);

create table public.releases (
  id            uuid primary key default gen_random_uuid(),
  company_id    text not null references public.companies (id),
  title         text not null,   -- Titel der Originalmeldung, unverändert
  product_name  text,            -- z. B. Modell- oder Produktname
  summary       text not null,   -- kurze deutsche Zusammenfassung (Claude Haiku)
  category      text not null
                check (category in ('language', 'image', 'video', 'audio', 'agents', 'other')),
  release_type  text not null check (release_type in ('new_model', 'model_update', 'product')),
  importance    smallint not null check (importance between 1 and 5),
  source_url    text not null,   -- Originalquelle
  published_at  timestamptz,     -- Veröffentlichungsdatum laut Quelle
  detected_at   timestamptz not null default now(),
  notified_at   timestamptz,     -- wann die Push-Nachricht verschickt wurde
  scan_run_id   bigint references public.scan_runs (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index releases_feed_idx on public.releases ((coalesce(published_at, detected_at)) desc);
create index releases_company_idx on public.releases (company_id, detected_at desc);
create index releases_category_idx on public.releases (category, detected_at desc);
create index releases_unnotified_idx on public.releases (detected_at) where notified_at is null;

create table public.source_items (
  id             bigint generated always as identity primary key,
  source_id      bigint not null references public.sources (id) on delete cascade,
  company_id     text not null references public.companies (id),
  url            text not null,
  url_key        text not null unique,  -- normalisierte URL: jeder Artikel nur einmal
  title          text not null,
  snippet        text,
  published_at   timestamptz,
  first_seen_at  timestamptz not null default now(),
  status         text not null default 'pending'
                 check (status in ('pending', 'filtered', 'irrelevant', 'relevant', 'duplicate', 'error')),
  ai_attempts    smallint not null default 0,
  ai_reason      text,
  analyzed_at    timestamptz,
  release_id     uuid references public.releases (id) on delete set null,
  scan_run_id    bigint references public.scan_runs (id) on delete set null
);

create index source_items_open_idx on public.source_items (first_seen_at) where status in ('pending', 'error');
create index source_items_release_idx on public.source_items (release_id);
create index source_items_source_idx on public.source_items (source_id);

create table public.push_devices (
  id               uuid primary key default gen_random_uuid(),
  expo_push_token  text not null unique,
  platform         text not null default 'android' check (platform in ('android', 'ios')),
  categories       text[] not null default array['language', 'image', 'video', 'audio', 'agents', 'other'],
  min_importance   smallint not null default 4 check (min_importance between 1 and 5),
  enabled          boolean not null default true,
  created_at       timestamptz not null default now(),
  last_seen_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Zugriffsschutz: Die App (anon) darf nur lesen, was sie anzeigt.
-- Schreiben dürfen nur die Server-Funktionen (service_role umgeht RLS).
-- ---------------------------------------------------------------------------

alter table public.companies    enable row level security;
alter table public.sources      enable row level security;
alter table public.scan_runs    enable row level security;
alter table public.releases     enable row level security;
alter table public.source_items enable row level security;
alter table public.push_devices enable row level security;

revoke all on public.companies, public.sources, public.scan_runs, public.releases,
              public.source_items, public.push_devices
  from anon, authenticated;

grant select on public.companies, public.sources, public.scan_runs, public.releases
  to anon, authenticated;

create policy "App liest Unternehmen" on public.companies
  for select to anon, authenticated using (true);
create policy "App liest Quellen" on public.sources
  for select to anon, authenticated using (true);
create policy "App liest Scan-Status" on public.scan_runs
  for select to anon, authenticated using (true);
create policy "App liest Veröffentlichungen" on public.releases
  for select to anon, authenticated using (true);
-- source_items und push_devices: bewusst keine Policy → für die App unsichtbar.

-- ---------------------------------------------------------------------------
-- Push-Registrierung: Die App meldet ihren Token nur über diese Funktion an,
-- ohne die Tabelle push_devices lesen zu können.
-- ---------------------------------------------------------------------------

create function public.register_push_device(
  p_token           text,
  p_platform        text     default 'android',
  p_categories      text[]   default null,
  p_min_importance  smallint default null,
  p_enabled         boolean  default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[[^\]]+\]$' then
    raise exception 'Ungültiger Expo-Push-Token';
  end if;

  if p_categories is not null
     and not p_categories <@ array['language', 'image', 'video', 'audio', 'agents', 'other'] then
    raise exception 'Unbekannte Kategorie';
  end if;

  insert into public.push_devices as d (expo_push_token, platform, categories, min_importance, enabled)
  values (
    p_token,
    coalesce(p_platform, 'android'),
    coalesce(p_categories, array['language', 'image', 'video', 'audio', 'agents', 'other']),
    coalesce(p_min_importance, 4),
    coalesce(p_enabled, true)
  )
  on conflict (expo_push_token) do update set
    platform       = excluded.platform,
    categories     = coalesce(p_categories, d.categories),
    min_importance = coalesce(p_min_importance, d.min_importance),
    enabled        = coalesce(p_enabled, true),
    last_seen_at   = now();
end;
$$;

revoke execute on function public.register_push_device(text, text, text[], smallint, boolean) from public;
grant execute on function public.register_push_device(text, text, text[], smallint, boolean)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Beobachtete Unternehmen (Quellen folgen in einer eigenen Migration)
-- ---------------------------------------------------------------------------

insert into public.companies (id, name, website) values
  ('openai',            'OpenAI',            'https://openai.com'),
  ('anthropic',         'Anthropic',         'https://www.anthropic.com'),
  ('google-deepmind',   'Google DeepMind',   'https://deepmind.google'),
  ('meta-ai',           'Meta AI',           'https://ai.meta.com'),
  ('midjourney',        'Midjourney',        'https://www.midjourney.com'),
  ('runway',            'Runway',            'https://runwayml.com'),
  ('black-forest-labs', 'Black Forest Labs', 'https://bfl.ai');
