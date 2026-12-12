// Einstellungen der App (auf dem Handy gespeichert) und Abgleich mit dem Backend:
// Prüfplan, Push und Filter dieses Geräts werden über register_device übertragen.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { registerDevice } from '@/lib/api';
import { ALL_CATEGORY_IDS, type Category } from '@/lib/catalog';
import { getPushToken, PUSH_REASON_TEXT, pushSupportedHere } from '@/lib/push';
import { DEFAULT_SCHEDULE, isValidSchedule, type Schedule } from '@/lib/schedule';

const STORAGE_KEY = 'radar.settings.v1';
const SYNC_DELAY_MS = 700; // beim Ziehen am Prüfplan nicht jede Zwischenstellung senden

export interface Settings {
  pushEnabled: boolean;
  minImportance: 3 | 4 | 5;
  categories: Category[];
  pushToken: string | null;
  /** zufällige Kennung dieser Installation (kein Bezug zur Person) */
  deviceId: string | null;
  schedule: Schedule;
}

const DEFAULTS: Settings = {
  pushEnabled: false,
  minImportance: 4,
  categories: ALL_CATEGORY_IDS.filter((c) => c !== 'other'),
  pushToken: null,
  deviceId: null,
  schedule: DEFAULT_SCHEDULE,
};

export type SyncState = 'idle' | 'saving' | 'saved' | 'error';

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  /** Hinweis, warum Push gerade nicht geht (oder null, wenn alles in Ordnung ist) */
  pushNotice: string | null;
  syncState: SyncState;
  setPushEnabled: (on: boolean) => Promise<void>;
  setMinImportance: (v: 3 | 4 | 5) => void;
  toggleCategory: (c: Category) => void;
  setSchedule: (s: Schedule) => void;
}

const SettingsContext = createContext<SettingsState | null>(null);

function newDeviceId(): string {
  const bytes = new Uint8Array(16);
  const cryptoApi = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (cryptoApi?.getRandomValues) cryptoApi.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // UUID Version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin';
  } catch {
    return 'Europe/Berlin';
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [pushNotice, setPushNotice] = useState<string | null>(() => {
    const r = pushSupportedHere();
    return r ? PUSH_REASON_TEXT[r] : null;
  });
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback((next: Settings) => {
    setSettings(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  /** Überträgt Prüfplan und Einstellungen an das Backend. */
  const sync = useCallback(async (next: Settings) => {
    // Im Browser (nur Vorschau) gibt es kein Gerät beim Backend – lokal gespeichert reicht.
    if (Platform.OS === 'web' || !next.deviceId) {
      setSyncState('saved');
      return;
    }
    setSyncState('saving');
    try {
      await registerDevice({
        id: next.deviceId,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        timeZone: deviceTimeZone(),
        intervalMinutes: next.schedule.intervalMinutes,
        windowStart: next.schedule.windowStart,
        windowEnd: next.schedule.windowEnd,
        pushToken: next.pushToken,
        pushEnabled: next.pushEnabled && !!next.pushToken,
        categories: next.categories,
        minImportance: next.minImportance,
      });
      setSyncState('saved');
      if (next.pushToken) setPushNotice(null);
    } catch {
      setSyncState('error');
    }
  }, []);

  const syncLater = useCallback((next: Settings) => {
    if (timer.current) clearTimeout(timer.current);
    setSyncState('saving');
    timer.current = setTimeout(() => sync(next), SYNC_DELAY_MS);
  }, [sync]);

  // Laden, fehlende Geräte-ID anlegen und beim Start abgleichen (hält das Gerät beim Backend „aktiv“).
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .catch(() => null)
      .then((raw) => {
        const stored = raw ? { ...DEFAULTS, ...JSON.parse(raw) } as Settings : DEFAULTS;
        if (!isValidSchedule(stored.schedule)) stored.schedule = DEFAULT_SCHEDULE;
        const next = stored.deviceId ? stored : { ...stored, deviceId: newDeviceId() };
        persist(next);
        setLoaded(true);
        sync(next).then(() => setSyncState('idle'));
        // Push in „Expo Go“ eingeschaltet, jetzt läuft die installierte App: Token nachholen
        if (next.pushEnabled && !next.pushToken && !pushSupportedHere()) {
          getPushToken().then((result) => {
            if ('token' in result) {
              const withToken = { ...next, pushToken: result.token };
              persist(withToken);
              sync(withToken).then(() => setSyncState('idle'));
            } else {
              setPushNotice(PUSH_REASON_TEXT[result.reason]);
            }
          });
        }
      })
      .catch(() => setLoaded(true));
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [persist, sync]);

  const setPushEnabled = useCallback(async (on: boolean) => {
    if (!on) {
      const next = { ...settings, pushEnabled: false };
      persist(next);
      await sync(next);
      return;
    }
    const result = await getPushToken();
    if ('reason' in result) {
      setPushNotice(PUSH_REASON_TEXT[result.reason]);
      persist({ ...settings, pushEnabled: true });
      return;
    }
    const next = { ...settings, pushEnabled: true, pushToken: result.token };
    persist(next);
    await sync(next);
  }, [settings, persist, sync]);

  const update = useCallback((patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    persist(next);
    syncLater(next);
  }, [settings, persist, syncLater]);

  const value = useMemo<SettingsState>(() => ({
    settings,
    loaded,
    pushNotice,
    syncState,
    setPushEnabled,
    setMinImportance: (v) => update({ minImportance: v }),
    toggleCategory: (c) => {
      const has = settings.categories.includes(c);
      update({ categories: has ? settings.categories.filter((x) => x !== c) : [...settings.categories, c] });
    },
    setSchedule: (schedule) => {
      if (isValidSchedule(schedule)) update({ schedule });
    },
  }), [settings, loaded, pushNotice, syncState, setPushEnabled, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsState {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings außerhalb von SettingsProvider');
  return ctx;
}
