// Gemeinsamer Datenstand der App: Releases, Firmen, Quellen und letzter Scan.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useSettings } from '@/data/settings';
import { fetchCompanies, fetchLastScan, fetchReleases, fetchSources, type Company, type Release, type ScanRun, type Source } from '@/lib/api';
import { previousCheck } from '@/lib/schedule';

const NEW_WINDOW_MS = 24 * 3_600_000;
const REFRESH_ON_FOCUS_MS = 2 * 60_000;

export function releaseDate(r: Release): Date {
  return new Date(r.published_at ?? r.detected_at);
}

export function isNew(r: Release, now = Date.now()): boolean {
  return now - releaseDate(r).getTime() < NEW_WINDOW_MS;
}

export type RadarHealth = 'ok' | 'warning' | 'error' | 'unknown';

interface RadarState {
  status: 'loading' | 'ready' | 'error';
  releases: Release[];
  companies: Company[];
  sources: Source[];
  lastScan: ScanRun | null;
  error: string | null;
  refreshing: boolean;
  refresh: () => Promise<void>;
  health: RadarHealth;
  failingSources: Source[];
}

const RadarContext = createContext<RadarState | null>(null);

export function RadarProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<RadarState['status']>('loading');
  const [releases, setReleases] = useState<Release[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [lastScan, setLastScan] = useState<ScanRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const loadedAt = useRef(0);
  const { settings } = useSettings();

  const load = useCallback(async (manual: boolean) => {
    if (manual) setRefreshing(true);
    try {
      const [rel, comp, src, scan] = await Promise.all([fetchReleases(), fetchCompanies(), fetchSources(), fetchLastScan()]);
      rel.sort((a, b) => releaseDate(b).getTime() - releaseDate(a).getTime());
      setReleases(rel);
      setCompanies(comp);
      setSources(src);
      setLastScan(scan);
      setError(null);
      setStatus('ready');
      loadedAt.current = Date.now();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unbekannter Fehler');
      // Vorhandene Daten bleiben sichtbar; nur ohne Daten zeigen wir den Fehlerzustand.
      setStatus((s) => (s === 'ready' ? 'ready' : 'error'));
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - loadedAt.current > REFRESH_ON_FOCUS_MS) load(false);
    });
    return () => sub.remove();
  }, [load]);

  const value = useMemo<RadarState>(() => {
    const failingSources = sources.filter((s) => s.consecutive_failures > 0);
    let health: RadarHealth = 'unknown';
    if (lastScan) {
      // Verzögert: Eine Prüfzeit dieses Geräts liegt deutlich zurück, aber seitdem gab es keinen Scan.
      const s = settings.schedule;
      const expected = previousCheck(s, new Date(), Math.min(s.intervalMinutes, 60) + 20).getTime();
      const stale = new Date(lastScan.started_at).getTime() < expected - 2 * 60_000;
      if (lastScan.status === 'error') health = 'error';
      else if (stale || failingSources.length > 0 || lastScan.status === 'partial') health = 'warning';
      else health = 'ok';
    }
    return { status, releases, companies, sources, lastScan, error, refreshing, refresh: () => load(true), health, failingSources };
  }, [status, releases, companies, sources, lastScan, error, refreshing, load, settings.schedule]);

  return <RadarContext.Provider value={value}>{children}</RadarContext.Provider>;
}

export function useRadar(): RadarState {
  const ctx = useContext(RadarContext);
  if (!ctx) throw new Error('useRadar außerhalb von RadarProvider');
  return ctx;
}
