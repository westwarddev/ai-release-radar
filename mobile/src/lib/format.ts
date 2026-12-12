// Datums- und Zeitangaben auf Deutsch (Gerätezeit = deutsche Zeit)

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const WEEKDAYS_SHORT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

const pad = (n: number) => String(n).padStart(2, '0');
const DAY = 86_400_000;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Ganze Kalendertage zwischen `date` und heute (0 = heute, 1 = gestern). */
export function daysAgo(date: Date, now = new Date()): number {
  return Math.round((startOfDay(now) - startOfDay(date)) / DAY);
}

export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatShortDate(date: Date): string {
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.`;
}

export function formatFullDate(date: Date): string {
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
}

/** „Freitag, 11. Dezember“ */
export function formatLongDay(date: Date): string {
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}`;
}

/** „heute“, „gestern“ oder „09.12.“ */
export function formatRelativeDay(date: Date, now = new Date()): string {
  const d = daysAgo(date, now);
  if (d === 0) return 'heute';
  if (d === 1) return 'gestern';
  return formatShortDate(date);
}

/** Zeit für Listen: Uhrzeit bei heute/gestern, sonst Datum */
export function formatListTime(date: Date, now = new Date()): string {
  return daysAgo(date, now) <= 1 ? formatTime(date) : formatShortDate(date);
}

/** Gruppen der Release-Liste */
export function groupLabel(date: Date, now = new Date()): string {
  const d = daysAgo(date, now);
  if (d <= 0) return 'Heute';
  if (d === 1) return 'Gestern';
  if (d < 7) return 'Diese Woche';
  if (date.getFullYear() === now.getFullYear()) return MONTHS[date.getMonth()];
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** „Mi 09.12.“ */
export function formatWeekdayDate(date: Date): string {
  return `${WEEKDAYS_SHORT[date.getDay()]} ${formatShortDate(date)}`;
}

/** Nächster Hauptscan: 08:00 oder 20:00 Uhr */
export function nextMainScan(now = new Date()): Date {
  const candidates = [0, 1].flatMap((offset) =>
    [8, 20].map((h) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, h, 0, 0)),
  );
  return candidates.find((c) => c.getTime() > now.getTime())!;
}

export function hostOf(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
}

export function prettyUrl(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}
