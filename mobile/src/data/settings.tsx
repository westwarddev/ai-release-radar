// Einstellungen der App (auf dem Handy gespeichert) und Abgleich mit dem Backend für Push.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { registerPushDevice } from '@/lib/api';
import { ALL_CATEGORY_IDS, type Category } from '@/lib/catalog';
import { getPushToken, PUSH_REASON_TEXT, pushSupportedHere } from '@/lib/push';

const STORAGE_KEY = 'radar.settings.v1';

export interface Settings {
  pushEnabled: boolean;
  minImportance: 3 | 4 | 5;
  categories: Category[];
  pushToken: string | null;
}

const DEFAULTS: Settings = {
  pushEnabled: false,
  minImportance: 4,
  categories: ALL_CATEGORY_IDS.filter((c) => c !== 'other'),
  pushToken: null,
};

interface SettingsState {
  settings: Settings;
  loaded: boolean;
  /** Hinweis, warum Push gerade nicht geht (oder null, wenn alles in Ordnung ist) */
  pushNotice: string | null;
  syncing: boolean;
  setPushEnabled: (on: boolean) => Promise<void>;
  setMinImportance: (v: 3 | 4 | 5) => void;
  toggleCategory: (c: Category) => void;
}

const SettingsContext = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [pushNotice, setPushNotice] = useState<string | null>(() => {
    const r = pushSupportedHere();
    return r ? PUSH_REASON_TEXT[r] : null;
  });
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setSettings({ ...DEFAULTS, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const persist = useCallback((next: Settings) => {
    setSettings(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  /** Überträgt die aktuellen Einstellungen an das Backend (nur wenn ein Push-Token existiert). */
  const sync = useCallback(async (next: Settings) => {
    if (!next.pushToken) return;
    setSyncing(true);
    try {
      await registerPushDevice({
        token: next.pushToken,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        categories: next.categories,
        minImportance: next.minImportance,
        enabled: next.pushEnabled,
      });
      setPushNotice(null);
    } catch {
      setPushNotice('Einstellungen konnten nicht übertragen werden – nächster Versuch beim Öffnen der App.');
    } finally {
      setSyncing(false);
    }
  }, []);

  // Beim Start einmal abgleichen, z. B. wenn die letzte Übertragung fehlgeschlagen ist oder
  // Push in „Expo Go“ eingeschaltet wurde und jetzt die installierte App läuft.
  useEffect(() => {
    if (!loaded || !settings.pushEnabled) return;
    if (settings.pushToken) sync(settings);
    else if (!pushSupportedHere()) setPushEnabled(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);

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
    sync(next);
  }, [settings, persist, sync]);

  const value = useMemo<SettingsState>(() => ({
    settings,
    loaded,
    pushNotice,
    syncing,
    setPushEnabled,
    setMinImportance: (v) => update({ minImportance: v }),
    toggleCategory: (c) => {
      const has = settings.categories.includes(c);
      update({ categories: has ? settings.categories.filter((x) => x !== c) : [...settings.categories, c] });
    },
  }), [settings, loaded, pushNotice, syncing, setPushEnabled, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsState {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings außerhalb von SettingsProvider');
  return ctx;
}
