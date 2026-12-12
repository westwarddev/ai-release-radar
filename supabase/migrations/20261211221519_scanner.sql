-- Scanner: Quellen-Einstellungen, Verarbeitungsstatus, Hilfsfunktionen und Quellenliste

-- ---------------------------------------------------------------------------
-- Zusätzliche Spalten
-- ---------------------------------------------------------------------------

alter table public.sources
  add column link_pattern text,                         -- nur HTML-Seiten: welche Links Artikel sind (Regex)
  add column prefilter boolean not null default false;  -- Stichwortfilter vor der KI (für allgemeine Feeds)

alter table public.source_items
  add column needs_date_check boolean not null default false,  -- Startbestand: nur mit belegtem, aktuellem Datum prüfen
  add column claimed_at timestamptz,                            -- wann ein Scan den Artikel übernommen hat
  drop constraint source_items_status_check,
  add constraint source_items_status_check
    check (status in ('pending', 'processing', 'filtered', 'irrelevant', 'relevant', 'duplicate', 'error'));

-- ---------------------------------------------------------------------------
-- Artikel zur Analyse übernehmen. "skip locked" sorgt dafür, dass zwei
-- gleichzeitige Scans nie denselben Artikel bewerten (keine doppelten KI-Kosten).
-- ---------------------------------------------------------------------------

create function public.claim_pending_items(p_run_id bigint, p_limit integer)
returns setof public.source_items
language sql
set search_path = ''
as $$
  update public.source_items s
     set status = 'processing',
         claimed_at = now(),
         scan_run_id = p_run_id,
         ai_attempts = s.ai_attempts + 1
   where s.id in (
     select i.id
       from public.source_items i
      where i.status = 'pending'
         or (i.status = 'error' and i.ai_attempts < 3)
         or (i.status = 'processing' and i.claimed_at < now() - interval '20 minutes' and i.ai_attempts < 3)
      order by i.first_seen_at
      limit p_limit
      for update skip locked
   )
  returning s.*;
$$;

revoke execute on function public.claim_pending_items(bigint, integer) from public, anon, authenticated;
grant execute on function public.claim_pending_items(bigint, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Geheimer Auslöser für den Zeitplan. Er wird in der Datenbank erzeugt, liegt
-- verschlüsselt im Vault und verlässt die Datenbank nur Richtung Scan-Funktion.
-- ---------------------------------------------------------------------------

select vault.create_secret(
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  'radar_cron_secret',
  'Auslöser für die Scan-Funktion (pg_cron → Edge Function)'
)
where not exists (select 1 from vault.secrets where name = 'radar_cron_secret');

create function public.check_radar_secret(p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_secret, '') <> ''
     and exists (
       select 1 from vault.decrypted_secrets
        where name = 'radar_cron_secret' and decrypted_secret = p_secret
     );
$$;

revoke execute on function public.check_radar_secret(text) from public, anon, authenticated;
grant execute on function public.check_radar_secret(text) to service_role;

-- ---------------------------------------------------------------------------
-- Quellen (alle offiziell, vorab auf Erreichbarkeit geprüft)
-- fast_check = auch beim Schnellcheck alle 15 Minuten abfragen
-- ---------------------------------------------------------------------------

insert into public.sources (company_id, name, url, kind, fast_check, prefilter, link_pattern) values
  ('openai',            'OpenAI News',              'https://openai.com/news/rss.xml',                          'rss',  true,  false, null),
  ('anthropic',         'Anthropic News',           'https://www.anthropic.com/news',                           'html', true,  false,
     '^https://(www\.)?anthropic\.com/news/[a-z0-9]+(-[a-z0-9]+)+$'),
  ('google-deepmind',   'Google DeepMind Blog',     'https://deepmind.google/blog/rss.xml',                     'rss',  true,  false, null),
  ('google-deepmind',   'Google Blog – KI',         'https://blog.google/innovation-and-ai/technology/ai/rss/', 'rss',  true,  true,  null),
  ('google-deepmind',   'Google Developers Blog',   'https://developers.googleblog.com/feeds/posts/default',    'rss',  false, true,  null),
  ('meta-ai',           'Meta AI Blog',             'https://ai.meta.com/blog/',                                'html', true,  false,
     '^https://ai\.meta\.com/blog/[a-z0-9]+(-[a-z0-9]+)+$'),
  ('meta-ai',           'Meta Newsroom',            'https://about.fb.com/news/feed/',                          'rss',  false, true,  null),
  ('runway',            'Runway News',              'https://runway.com/news',                                  'html', true,  false,
     '^https://runway\.com/(news/[a-z-]+/[a-z0-9.]+(-[a-z0-9.]+)+|research/[a-z0-9.]+(-[a-z0-9.]+)+)$'),
  ('black-forest-labs', 'Black Forest Labs Blog',   'https://bfl.ai/blog',                                      'html', true,  false,
     '^https://bfl\.ai/(blog|announcements)/[a-z0-9.]+(-[a-z0-9.]+)*$');
