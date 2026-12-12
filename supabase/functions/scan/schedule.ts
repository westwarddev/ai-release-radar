// Prüfplan eines Geräts: „alle X Minuten zwischen Beginn und Ende“ in der Ortszeit des Geräts.
//
// Die Prüfzeiten liegen auf einem festen Raster ab Fensterbeginn:
//   Beginn 07:00, Ende 23:00, alle 60 Min. → 07:00, 08:00, … 23:00
//   Beginn = Ende                          → rund um die Uhr
//   Ende vor Beginn (z. B. 20:00 → 02:00)  → Fenster läuft über Mitternacht
//   alle 1440 Min.                         → einmal täglich zur Beginn-Zeit
//
// Gleiche Logik in mobile/src/lib/schedule.ts (App) – tests/schedule.test.ts prüft beide.

export const INTERVALS = [5, 15, 30, 60, 180, 360, 720, 1440] as const;
export const DAY = 1440;

export interface Schedule {
  intervalMinutes: number;
  windowStart: number; // Minuten nach Mitternacht (0–1425, 15er-Schritte)
  windowEnd: number;
}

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

/** Minuten-Index der Ortszeit: Minuten seit 1970 auf der Wanduhr der Zeitzone. */
export function localMinuteIndex(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute')) / 60_000;
}

/** Ist seit der letzten Prüfung eine planmäßige Prüfzeit erreicht? */
export function isDue(s: Schedule, now: Date, lastCheck: Date, timeZone: string): boolean {
  return latestSlot(s, localMinuteIndex(now, timeZone)) > localMinuteIndex(lastCheck, timeZone);
}

export function isValidSchedule(s: Schedule): boolean {
  const quarter = (m: number) => Number.isInteger(m) && m >= 0 && m < DAY && m % 15 === 0;
  return (INTERVALS as readonly number[]).includes(s.intervalMinutes) && quarter(s.windowStart) && quarter(s.windowEnd);
}
