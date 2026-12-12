-- Neue Supabase-Projekte geben neuen Tabellen keine automatischen Rechte mehr.
-- Die Server-Funktionen (service_role) brauchen vollen Zugriff; die App (anon) bleibt unverändert.

grant select, insert, update, delete on
  public.companies, public.sources, public.scan_runs, public.releases,
  public.source_items, public.push_devices
  to service_role;

grant usage, select on all sequences in schema public to service_role;
