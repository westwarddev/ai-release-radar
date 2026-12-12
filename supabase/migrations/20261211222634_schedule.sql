-- Zeitplan (läuft komplett in der Cloud, unabhängig von Handy und PC)
--
--   radar-hauptscan     08:00 und 20:00 Uhr deutscher Zeit – alle Quellen
--   radar-schnellcheck  alle 15 Minuten – die wichtigsten Quellen, für zeitnahe Erkennung
--   radar-aufraeumen    sonntags – alte Zeitplan-Protokolle löschen
--
-- pg_cron rechnet in UTC. Damit Sommer- und Winterzeit stimmen, startet der Hauptscan-Job
-- zu beiden möglichen UTC-Stunden; private.trigger_scan() lässt nur 08 und 20 Uhr Berliner Zeit durch.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.trigger_scan(p_trigger text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_berlin_hour integer := extract(hour from (now() at time zone 'Europe/Berlin'));
begin
  if p_trigger = 'scheduled' and v_berlin_hour not in (8, 20) then
    return null;
  end if;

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

select cron.schedule('radar-hauptscan',    '0 6,7,18,19 * * *',  $$select private.trigger_scan('scheduled')$$);
select cron.schedule('radar-schnellcheck', '5,20,35,50 * * * *', $$select private.trigger_scan('quick')$$);
select cron.schedule('radar-aufraeumen',   '30 3 * * 0',         $$delete from cron.job_run_details where end_time < now() - interval '14 days'$$);
