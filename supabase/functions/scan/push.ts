// Push-Benachrichtigungen über den kostenlosen Expo Push Service.
// Die App meldet ihr Handy über public.register_push_device an (Phase 3).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const FRESH_HOURS = 72;        // ältere Meldungen werden nicht mehr gepusht
const MAX_PER_DEVICE = 5;      // höchstens so viele Nachrichten pro Handy und Scan

interface ReleaseRow {
  id: string;
  title: string;
  product_name: string | null;
  summary: string;
  category: string;
  importance: number;
  published_at: string | null;
  detected_at: string;
  companies: { name: string } | null;
}

interface DeviceRow {
  id: string;
  expo_push_token: string;
  categories: string[];
  min_importance: number;
}

export interface PushResult {
  releases: number;
  messages: number;
  failed: number;
}

export async function sendPushNotifications(db: SupabaseClient): Promise<PushResult> {
  const { data: releases, error } = await db
    .from('releases')
    .select('id, title, product_name, summary, category, importance, published_at, detected_at, companies(name)')
    .is('notified_at', null)
    .order('importance', { ascending: false })
    .returns<ReleaseRow[]>();
  if (error) throw new Error(`Push: Releases nicht lesbar: ${error.message}`);
  if (!releases?.length) return { releases: 0, messages: 0, failed: 0 };

  const freshSince = Date.now() - FRESH_HOURS * 3_600_000;
  const fresh = releases.filter((r) => Date.parse(r.published_at ?? r.detected_at) >= freshSince);

  const { data: devices } = await db
    .from('push_devices')
    .select('id, expo_push_token, categories, min_importance')
    .eq('enabled', true)
    .returns<DeviceRow[]>();

  const messages: { to: string; title: string; body: string; data: Record<string, string>; sound: string; priority: string }[] = [];
  const deviceOfMessage: string[] = [];
  for (const device of devices ?? []) {
    const matching = fresh
      .filter((r) => device.categories.includes(r.category) && r.importance >= device.min_importance)
      .slice(0, MAX_PER_DEVICE);
    for (const r of matching) {
      const company = r.companies?.name ?? '';
      messages.push({
        to: device.expo_push_token,
        title: `${company}: ${r.product_name || r.title}`.slice(0, 120),
        body: r.summary.length > 180 ? `${r.summary.slice(0, 177)}…` : r.summary,
        data: { releaseId: r.id },
        sound: 'default',
        priority: 'high',
      });
      deviceOfMessage.push(device.id);
    }
  }

  let failed = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(chunk),
      });
      const payload = await res.json().catch(() => ({}));
      const tickets: { status: string; details?: { error?: string } }[] = payload?.data ?? [];
      for (const [j, ticket] of tickets.entries()) {
        if (ticket.status !== 'error') continue;
        failed++;
        // Handy hat die App gelöscht oder Benachrichtigungen entzogen → abmelden
        if (ticket.details?.error === 'DeviceNotRegistered') {
          await db.from('push_devices').update({ enabled: false }).eq('id', deviceOfMessage[i + j]);
        }
      }
      if (!res.ok) failed += chunk.length - tickets.length;
    } catch {
      failed += chunk.length;
    }
  }

  // Alle offenen Releases als erledigt markieren, damit nichts doppelt verschickt wird.
  await db.from('releases').update({ notified_at: new Date().toISOString() }).in('id', releases.map((r) => r.id));

  return { releases: fresh.length, messages: messages.length, failed };
}
