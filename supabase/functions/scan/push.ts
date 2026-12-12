// Push-Benachrichtigungen über den kostenlosen Expo Push Service – pro Gerät nach dessen Prüfplan.
//
// Jedes Gerät bekommt bei seiner planmäßigen Prüfung alle neuen Releases seit seiner letzten
// Benachrichtigung (notified_until), passend zu seinen Kategorien und seiner Mindest-Wichtigkeit.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const FRESH_HOURS = 72;        // ältere Meldungen werden nicht mehr gepusht
const MAX_PER_DEVICE = 5;      // höchstens so viele Nachrichten pro Gerät und Prüfung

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

export interface PushDevice {
  id: string;
  push_token: string | null;
  push_enabled: boolean;
  categories: string[];
  min_importance: number;
  notified_until: string;
}

export interface PushResult {
  devices: number;
  messages: number;
  failed: number;
}

export async function sendDuePushes(db: SupabaseClient, devices: PushDevice[], checkedAt: Date): Promise<PushResult> {
  if (devices.length === 0) return { devices: 0, messages: 0, failed: 0 };
  const cursor = new Date().toISOString(); // alles bis jetzt Gefundene gilt danach als gemeldet

  const oldest = devices.reduce((min, d) => (d.notified_until < min ? d.notified_until : min), devices[0].notified_until);
  const freshSince = new Date(checkedAt.getTime() - FRESH_HOURS * 3_600_000).toISOString();
  const since = oldest > freshSince ? oldest : freshSince;

  const { data: releases, error } = await db
    .from('releases')
    .select('id, title, product_name, summary, category, importance, published_at, detected_at, companies(name)')
    .gt('detected_at', since)
    .order('importance', { ascending: false })
    .order('detected_at', { ascending: false })
    .returns<ReleaseRow[]>();
  if (error) throw new Error(`Push: Releases nicht lesbar: ${error.message}`);

  const messages: { to: string; title: string; body: string; data: Record<string, string>; sound: string; priority: string; channelId: string }[] = [];
  const deviceOfMessage: string[] = [];
  for (const device of devices) {
    if (!device.push_enabled || !device.push_token) continue;
    const matching = (releases ?? [])
      .filter((r) => r.detected_at > device.notified_until)
      .filter((r) => Date.parse(r.published_at ?? r.detected_at) >= Date.parse(freshSince))
      .filter((r) => device.categories.includes(r.category) && r.importance >= device.min_importance)
      .slice(0, MAX_PER_DEVICE);
    for (const r of matching) {
      const company = r.companies?.name ?? '';
      messages.push({
        to: device.push_token,
        title: `${company}: ${r.product_name || r.title}`.slice(0, 120),
        body: r.summary.length > 180 ? `${r.summary.slice(0, 177)}…` : r.summary,
        data: { releaseId: r.id },
        sound: 'default',
        priority: 'high',
        channelId: 'default',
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
        // App gelöscht oder Benachrichtigungen entzogen → Push für dieses Gerät abschalten
        if (ticket.details?.error === 'DeviceNotRegistered') {
          await db.from('devices').update({ push_enabled: false, push_token: null }).eq('id', deviceOfMessage[i + j]);
        }
      }
      if (!res.ok) failed += chunk.length - tickets.length;
    } catch {
      failed += chunk.length;
    }
  }

  // Alle fälligen Geräte sind jetzt auf dem neuesten Stand – auch die ohne Push.
  await db.from('devices')
    .update({ notified_until: cursor })
    .in('id', devices.map((d) => d.id));

  if (messages.length > 0) {
    const sentIds = [...new Set(messages.map((m) => m.data.releaseId))];
    await db.from('releases').update({ notified_at: checkedAt.toISOString() }).in('id', sentIds).is('notified_at', null);
  }

  return { devices: devices.length, messages: messages.length, failed };
}
