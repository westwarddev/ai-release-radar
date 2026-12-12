// Zugriff auf das Supabase-Backend über die REST-Schnittstelle.
// Die App nutzt nur den öffentlichen Schlüssel (publishable key): Er erlaubt ausschließlich
// das Lesen der freigegebenen Tabellen und die Push-Anmeldung (Row Level Security im Backend).
import Constants from 'expo-constants';
import type { Category, ReleaseType } from './catalog';

const extra = (Constants.expoConfig?.extra ?? {}) as { supabaseUrl?: string; supabasePublishableKey?: string };
const BASE_URL = `${extra.supabaseUrl ?? ''}/rest/v1`;
const KEY = extra.supabasePublishableKey ?? '';

export interface Release {
  id: string;
  company_id: string;
  title: string;
  product_name: string | null;
  summary: string;
  category: Category;
  release_type: ReleaseType;
  importance: number;
  source_url: string;
  published_at: string | null;
  detected_at: string;
  companies: { name: string } | null;
}

export interface Company {
  id: string;
  name: string;
  is_active: boolean;
}

export interface Source {
  id: number;
  company_id: string;
  name: string;
  is_active: boolean;
  last_success_at: string | null;
  consecutive_failures: number;
}

export interface ScanRun {
  id: number;
  trigger: 'scheduled' | 'quick' | 'manual';
  status: 'running' | 'success' | 'partial' | 'error' | 'skipped';
  started_at: string;
  finished_at: string | null;
}

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!extra.supabaseUrl || !KEY) throw new ApiError('Backend ist nicht konfiguriert.');
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/${path}`, {
      ...init,
      headers: { apikey: KEY, Accept: 'application/json', 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError('Keine Verbindung zum Server.');
  }
  if (!res.ok) throw new ApiError(`Server antwortet mit Fehler ${res.status}.`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export function fetchReleases(): Promise<Release[]> {
  return request<Release[]>(
    'releases?select=id,company_id,title,product_name,summary,category,release_type,importance,source_url,published_at,detected_at,companies(name)' +
      '&order=detected_at.desc&limit=300',
  );
}

export function fetchCompanies(): Promise<Company[]> {
  return request<Company[]>('companies?select=id,name,is_active&order=name');
}

export function fetchSources(): Promise<Source[]> {
  return request<Source[]>('sources?select=id,company_id,name,is_active,last_success_at,consecutive_failures&is_active=eq.true');
}

export async function fetchLastScan(): Promise<ScanRun | null> {
  const rows = await request<ScanRun[]>('scan_runs?select=id,trigger,status,started_at,finished_at&status=neq.running&order=started_at.desc&limit=1');
  return rows[0] ?? null;
}

/** Meldet dieses Handy für Push-Nachrichten an (oder aktualisiert die Einstellungen). */
export function registerPushDevice(params: {
  token: string;
  platform: 'android' | 'ios';
  categories: Category[];
  minImportance: number;
  enabled: boolean;
}): Promise<void> {
  return request<void>('rpc/register_push_device', {
    method: 'POST',
    body: JSON.stringify({
      p_token: params.token,
      p_platform: params.platform,
      p_categories: params.categories,
      p_min_importance: params.minImportance,
      p_enabled: params.enabled,
    }),
  });
}
