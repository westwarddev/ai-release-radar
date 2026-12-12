// Zustand der Update-Suche – gemeinsam für den Hinweis auf „Start“ und die Einstellungen.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  compareVersions, downloadAndInstall, fetchLatestRelease, installedVersion, updateUnsupportedReason, type AppRelease,
} from '@/lib/updates';

export type UpdateStatus =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'current'; checkedAt: number }
  | { kind: 'available'; release: AppRelease }
  | { kind: 'downloading'; release: AppRelease; progress: number | null }
  | { kind: 'installing'; release: AppRelease }
  | { kind: 'error'; message: string; release?: AppRelease };

interface UpdateState {
  status: UpdateStatus;
  currentVersion: string;
  unsupportedReason: string | null;
  check: () => Promise<void>;
  install: () => Promise<void>;
}

const UpdateContext = createContext<UpdateState | null>(null);

export function UpdateProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<UpdateStatus>({ kind: 'idle' });
  const currentVersion = installedVersion();
  const unsupportedReason = updateUnsupportedReason();

  const check = useCallback(async () => {
    if (unsupportedReason) return;
    setStatus({ kind: 'checking' });
    try {
      const latest = await fetchLatestRelease();
      if (latest && compareVersions(latest.version, currentVersion) > 0) setStatus({ kind: 'available', release: latest });
      else setStatus({ kind: 'current', checkedAt: Date.now() });
    } catch (e) {
      setStatus({ kind: 'error', message: e instanceof Error ? e.message : 'Update-Suche fehlgeschlagen.' });
    }
  }, [currentVersion, unsupportedReason]);

  const install = useCallback(async () => {
    const release = 'release' in status ? status.release : undefined;
    if (!release) return;
    setStatus({ kind: 'downloading', release, progress: 0 });
    try {
      await downloadAndInstall(release, (progress) => setStatus({ kind: 'downloading', release, progress }));
      setStatus({ kind: 'installing', release });
    } catch (e) {
      setStatus({ kind: 'error', release, message: e instanceof Error ? e.message : 'Download fehlgeschlagen.' });
    }
  }, [status]);

  // Beim Start einmal still nachsehen, ob es eine neue Version gibt
  useEffect(() => {
    check();
  }, [check]);

  const value = useMemo(() => ({ status, currentVersion, unsupportedReason, check, install }), [status, currentVersion, unsupportedReason, check, install]);
  return <UpdateContext.Provider value={value}>{children}</UpdateContext.Provider>;
}

export function useUpdates(): UpdateState {
  const ctx = useContext(UpdateContext);
  if (!ctx) throw new Error('useUpdates außerhalb von UpdateProvider');
  return ctx;
}
