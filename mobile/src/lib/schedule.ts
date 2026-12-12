// Prüfplan dieses Geräts: „alle X Minuten zwischen Beginn und Ende“ in der Ortszeit des Handys.
// Gleiche Rechenlogik wie im Backend (supabase/functions/scan/schedule.ts) – tests/schedule.test.ts prüft beide.

export const INTERVALS = [5, 15, 30, 60, 180, 360, 720, 1440] as const;
export const DAY = 1440;

export interface Schedule {
  intervalMinutes: number;
  windowStart: number; // Minuten nach Mitternacht (0–1425, 15er-Schritte)
  windowEnd: number; // gleich windowStart = rund um die Uhr
}

export const DEFAULT_SCHEDULE: Schedule = { intervalMinutes: 30, windowStart: 7 * 60, windowEnd: 23 * 60 };

/** Länge des Zeitfensters in Minuten (Beginn = Ende → 24 Stunden). */
export function windowLength(s: Schedule): number {
  const d = (((s.windowEnd - s.windowStart) % DAY) + DAY) % DAY;
  return d === 0 ? DAY : d;
}

/** Abstand der letzten Prüfung vom Fensterbeginn. */
function lastOffset(s: Schedule): number {
  const len = windowLength(s);
  const max = len === DAY ? DAY - 1 : len; // rund um die Uhr: 24:00 ist schon der nächste Tag
  return Math.floor(max / s.intervalMinutes) * s.intervalMinutes;
}

/** Alle Prüfzeiten eines Tages als Minuten nach Mitternacht, aufsteigend. */
export function checkTimes(s: Schedule): number[] {
  const out: number[] = [];
  for (let o = 0; o <= lastOffset(s); o += s.intervalMinutes) out.push((s.windowStart + o) % DAY);
  return out.sort((a, b) => a - b);
}

export function checksPerDay(s: Schedule): number {
  return Math.floor(lastOffset(s) / s.intervalMinutes) + 1;
}

/** Beginn des letzten Fensters, das spätestens bei `local` (Minuten-Index) angefangen hat. */
function windowStartAtOrBefore(s: Schedule, local: number): number {
  return s.windowStart + DAY * Math.floor((local - s.windowStart) / DAY);
}

/** Letzte planmäßige Prüfung, die spätestens bei `local` fällig war (Minuten-Index in Ortszeit). */
export function latestSlot(s: Schedule, local: number): number {
  const w = windowStartAtOrBefore(s, local);
  const offset = Math.min(local - w, lastOffset(s));
  return w + Math.floor(offset / s.intervalMinutes) * s.intervalMinutes;
}

/** Nächste planmäßige Prüfung nach `local` (Minuten-Index in Ortszeit). */
export function nextSlot(s: Schedule, local: number): number {
  const w = windowStartAtOrBefore(s, local);
  const k = Math.floor((local - w) / s.intervalMinutes) + 1;
  return k * s.intervalMinutes <= lastOffset(s) ? w + k * s.intervalMinutes : w + DAY;
}

export function isValidSchedule(s: Schedule): boolean {
  const quarter = (m: number) => Number.isInteger(m) && m >= 0 && m < DAY && m % 15 === 0;
  return (INTERVALS as readonly number[]).includes(s.intervalMinutes) && quarter(s.windowStart) && quarter(s.windowEnd);
}

// ---------------------------------------------------------------------------
// Nur in der App: Umrechnung zwischen Uhrzeit des Handys und Minuten-Index
// ---------------------------------------------------------------------------

/** Minuten seit 1970 auf der Wanduhr des Handys */
export function localIndexOf(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()) / 60_000;
}

export function dateOfLocalIndex(index: number): Date {
  const u = new Date(index * 60_000);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes());
}

export function nextCheck(s: Schedule, now = new Date()): Date {
  return dateOfLocalIndex(nextSlot(s, localIndexOf(now)));
}

/** Letzte Prüfzeit, die mindestens `graceMinutes` zurückliegt (für „Zeitplan verzögert“). */
export function previousCheck(s: Schedule, now = new Date(), graceMinutes = 0): Date {
  return dateOfLocalIndex(latestSlot(s, localIndexOf(now) - graceMinutes));
}

export function formatClock(minutes: number): string {
  const m = ((minutes % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function intervalLabel(minutes: number, short = false): string {
  if (minutes === 1440) return short ? 'Täglich' : 'einmal täglich';
  if (minutes < 60) return short ? `${minutes} Min` : `alle ${minutes} Min.`;
  const h = minutes / 60;
  if (short) return `${h} Std`;
  return h === 1 ? 'stündlich' : `alle ${h} Std.`;
}

export function isAllDay(s: Schedule): boolean {
  return s.windowStart === s.windowEnd;
}

/** Kurzbeschreibung, z. B. „Alle 30 Min. · 07:00–23:00“ */
export function describeSchedule(s: Schedule): string {
  const every = intervalLabel(s.intervalMinutes);
  const cap = every.charAt(0).toUpperCase() + every.slice(1);
  if (s.intervalMinutes === 1440) return `${cap} um ${formatClock(s.windowStart)}`;
  return `${cap} · ${isAllDay(s) ? 'rund um die Uhr' : `${formatClock(s.windowStart)}–${formatClock(s.windowEnd)}`}`;
}
