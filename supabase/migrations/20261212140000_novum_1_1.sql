-- Novum 1.1
--
--   1. Benchmarks aus der Originalmeldung je Release (von Claude Haiku ausgelesen)
--   2. Geräte mit eigenem Prüfplan („alle X Minuten zwischen Beginn und Ende“) statt push_devices
--   3. Neuer Takt: alle 5 Minuten fragt pg_cron die Scan-Funktion, ob ein Gerät eine Prüfung braucht

-- ---------------------------------------------------------------------------
-- 1. Benchmarks
-- ---------------------------------------------------------------------------

alter table public.releases
  add column benchmarks jsonb,                   -- {"models": [...], "rows": [...], "source_url": "..."}
  add column benchmarks_checked_at timestamptz;  -- null = noch nicht ausgelesen

-- ---------------------------------------------------------------------------
-- 2. Geräte (push_devices war noch leer: Push lief in 1.0 ohne Firebase nicht)
-- ---------------------------------------------------------------------------

drop function public.register_push_device(text, text, text[], smallint, boolean);
drop table public.push_devices;

create table public.devices (
  id                uuid primary key,                -- zufällige Installations-ID aus der App
  platform          text not null default 'android' check (platform in ('android', 'ios', 'web')),
  time_zone         text not null default 'Europe/Berlin',
  interval_minutes  integer not null default 30 check (interval_minutes in (5, 15, 30, 60, 180, 360, 720, 1440)),
  window_start      smallint not null default 420  check (window_start between 0 and 1425 and window_start % 15 = 0),
  window_end        smallint not null default 1380 check (window_end between 0 and 1425 and window_end % 15 = 0),
  push_token        text unique,
  push_enabled      boolean not null default false,
  categories        text[] not null default array['language', 'image', 'video', 'audio', 'agents'],
  min_importance    smallint not null default 4 check (min_importance between 1 and 5),
  last_check_at     timestamptz,                     -- letzte planmäßige Prüfung für dieses Gerät
  notified_until    timestamptz not null default now(), -- bis hierhin wurde das Gerät benachrichtigt
  last_seen_at      timestamptz not null default now(),
  created_at        timestamptz not null default now()
);

create index devices_seen_idx on public.devices (last_seen_at);

alter table public.devices enable row level security;
revoke all on public.devices from anon, authenticated;
grant select, insert, update, delete on public.devices to service_role;
-- keine Policy: Die App kann Geräte nicht lesen, nur über register_device ihr eigenes anlegen/ändern.

create function public.register_device(
  p_id                uuid,
  p_platform          text,
  p_time_zone         text,
  p_interval_minutes  integer,
  p_window_start      integer,
  p_window_end        integer,
  p_push_token        text,
  p_push_enabled      boolean,
  p_categories        text[],
  p_min_importance    integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.devices%rowtype;
begin
  if p_id is null then
    raise exception 'Geräte-ID fehlt';
  end if;
  if p_push_token is not null and p_push_token !~ '^Expo(nent)?PushToken\[[^\]]+\]$' then
    raise exception 'Ungültiger Expo-Push-Token';
  end if;
  if p_categories is null or not p_categories <@ array['language', 'image', 'video', 'audio', 'agents', 'other'] then
    raise exception 'Unbekannte Kategorie';
  end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'Unbekannte Zeitzone';
  end if;

  -- Ein Push-Token gehört immer nur zu einem Gerät (z. B. nach Neuinstallation)
  if p_push_token is not null then
    update public.devices set push_token = null, push_enabled = false
     where push_token = p_push_token and id <> p_id;
  end if;

  select * into v_old from public.devices where id = p_id;

  insert into public.devices as d (
    id, platform, time_zone, interval_minutes, window_start, window_end,
    push_token, push_enabled, categories, min_importance, last_check_at
  ) values (
    p_id, coalesce(p_platform, 'android'), p_time_zone, p_interval_minutes, p_window_start, p_window_end,
    p_push_token, coalesce(p_push_enabled, false) and p_push_token is not null, p_categories,
    p_min_importance, now()
  )
  on conflict (id) do update set
    platform         = excluded.platform,
    time_zone        = excluded.time_zone,
    interval_minutes = excluded.interval_minutes,
    window_start     = excluded.window_start,
    window_end       = excluded.window_end,
    push_token       = excluded.push_token,
    push_enabled     = excluded.push_enabled,
    categories       = excluded.categories,
    min_importance   = excluded.min_importance,
    -- neuer Prüfplan: ab jetzt zählen, sonst würde sofort eine alte Prüfzeit nachgeholt
    last_check_at    = case
                         when v_old.interval_minutes is distinct from excluded.interval_minutes
                           or v_old.window_start is distinct from excluded.window_start
                           or v_old.window_end is distinct from excluded.window_end
                           or v_old.time_zone is distinct from excluded.time_zone
                         then now()
                         else d.last_check_at
                       end,
    -- Push gerade eingeschaltet: nur Neues ab jetzt melden, nicht alles Bisherige
    notified_until   = case when not d.push_enabled and excluded.push_enabled then now() else d.notified_until end,
    last_seen_at     = now();
end;
$$;

revoke execute on function public.register_device(uuid, text, text, integer, integer, integer, text, boolean, text[], integer) from public;
grant execute on function public.register_device(uuid, text, text, integer, integer, integer, text, boolean, text[], integer)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Takt statt fester Scan-Zeiten
-- ---------------------------------------------------------------------------

select cron.unschedule('radar-hauptscan');
select cron.unschedule('radar-schnellcheck');

create or replace function private.trigger_scan(p_trigger text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  select decrypted_secret into v_secret
    from vault.decrypted_secrets
   where name = 'radar_cron_secret';
  if v_secret is null then
    raise exception 'radar_cron_secret fehlt im Vault';
  end if;

  return net.http_post(
    url := 'https://zcrcoonjjvboxksamham.supabase.co/functions/v1/scan',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-radar-secret', v_secret),
    body := jsonb_build_object('trigger', p_trigger),
    timeout_milliseconds := 10000
  );
end;
$$;

revoke execute on function private.trigger_scan(text) from public, anon, authenticated;

select cron.schedule('radar-takt', '*/5 * * * *', $$select private.trigger_scan('tick')$$);

-- Aufräumen: Protokolle des Takts und alte Scan-Läufe (Kosten der letzten 90 Tage bleiben erhalten)
select cron.unschedule('radar-aufraeumen');
select cron.schedule('radar-aufraeumen', '30 3 * * 0', $$
  delete from cron.job_run_details where end_time < now() - interval '7 days';
  delete from public.scan_runs where started_at < now() - interval '90 days';
$$);
