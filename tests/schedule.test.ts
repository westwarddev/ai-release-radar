// Tests des Prüfplans (Backend und App rechnen gleich)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as server from '../supabase/functions/scan/schedule.ts';
import * as app from '../mobile/src/lib/schedule.ts';

const at = (hh: number, mm: number, day = 0) => day * 1440 + hh * 60 + mm;
const plan = (intervalMinutes: number, start: string, end: string) => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return { intervalMinutes, windowStart: m(start), windowEnd: m(end) };
};

test('Prüfzeiten: stündlich von 07:00 bis 23:00 – beide Enden inklusive', () => {
  const times = server.checkTimes(plan(60, '07:00', '23:00'));
  assert.equal(times.length, 17);
  assert.equal(times[0], at(7, 0));
  assert.equal(times.at(-1), at(23, 0));
});

test('Prüfzeiten: rund um die Uhr alle 15 Min. = 96 Prüfungen, keine doppelte Mitternacht', () => {
  const s = plan(15, '00:00', '00:00');
  assert.equal(server.checksPerDay(s), 96);
  assert.equal(new Set(server.checkTimes(s)).size, 96);
});

test('Prüfzeiten: einmal täglich nur zur Beginn-Zeit', () => {
  assert.deepEqual(server.checkTimes(plan(1440, '18:30', '18:30')), [at(18, 30)]);
  assert.deepEqual(server.checkTimes(plan(1440, '08:00', '20:00')), [at(8, 0)]);
});

test('Prüfzeiten: alle 3 Std. passen nicht genau ins Fenster – letzte Prüfung davor', () => {
  assert.deepEqual(server.checkTimes(plan(180, '07:00', '23:00')), [7, 10, 13, 16, 19, 22].map((h) => at(h, 0)));
});

test('Fenster über Mitternacht (20:00–02:00, stündlich)', () => {
  const s = plan(60, '20:00', '02:00');
  assert.deepEqual(server.checkTimes(s), [0, 1, 2, 20, 21, 22, 23].map((h) => at(h, 0)));
  assert.equal(server.latestSlot(s, at(1, 30, 5)), at(1, 0, 5));
  assert.equal(server.latestSlot(s, at(12, 0, 5)), at(2, 0, 5), 'mittags: letzte Prüfung war 02:00');
  assert.equal(server.nextSlot(s, at(12, 0, 5)), at(20, 0, 5));
  assert.equal(server.nextSlot(s, at(23, 30, 5)), at(0, 0, 6));
});

test('Nächste und letzte Prüfung im Tagesverlauf', () => {
  const s = plan(30, '07:00', '23:00');
  assert.equal(server.nextSlot(s, at(6, 10, 3)), at(7, 0, 3), 'vor dem Fenster: Fensterbeginn');
  assert.equal(server.nextSlot(s, at(7, 0, 3)), at(7, 30, 3), 'genau zur Prüfzeit: die danach');
  assert.equal(server.nextSlot(s, at(23, 5, 3)), at(7, 0, 4), 'nach dem Fenster: morgen früh');
  assert.equal(server.latestSlot(s, at(6, 10, 3)), at(23, 0, 2), 'vor dem Fenster: gestern Abend');
  assert.equal(server.latestSlot(s, at(14, 44, 3)), at(14, 30, 3));
});

test('Fälligkeit: genau einmal pro Prüfzeit, verpasste Zeit wird einmal nachgeholt', () => {
  const s = plan(15, '00:00', '00:00');
  const tz = 'Europe/Berlin';
  const d = (iso: string) => new Date(iso);
  // 14:15 Berliner Zeit (Winter: UTC+1)
  assert.equal(server.isDue(s, d('2026-12-12T13:15:02Z'), d('2026-12-12T13:00:01Z'), tz), true);
  assert.equal(server.isDue(s, d('2026-12-12T13:20:01Z'), d('2026-12-12T13:15:02Z'), tz), false, '14:20: schon geprüft');
  assert.equal(server.isDue(s, d('2026-12-12T13:30:00Z'), d('2026-12-12T13:15:02Z'), tz), true);
  assert.equal(server.isDue(s, d('2026-12-12T15:05:00Z'), d('2026-12-12T13:15:02Z'), tz), true, 'Ausfall: wird nachgeholt');
});

test('Fälligkeit beachtet die Zeitzone des Geräts (Sommer- und Winterzeit)', () => {
  const s = plan(1440, '08:00', '08:00');
  const last = new Date('2026-07-01T00:00:00Z');
  assert.equal(server.isDue(s, new Date('2026-07-01T05:55:00Z'), last, 'Europe/Berlin'), false, '07:55 Sommerzeit');
  assert.equal(server.isDue(s, new Date('2026-07-01T06:00:00Z'), last, 'Europe/Berlin'), true, '08:00 Sommerzeit');
  assert.equal(server.isDue(s, new Date('2026-07-01T06:00:00Z'), last, 'America/New_York'), false, 'in New York ist es 02:00');
});

test('Gültige Pläne', () => {
  assert.ok(server.isValidSchedule(plan(5, '07:15', '22:45')));
  assert.ok(!server.isValidSchedule(plan(10, '07:00', '22:00')), 'nur feste Abstände');
  assert.ok(!server.isValidSchedule({ intervalMinutes: 60, windowStart: 7 * 60 + 5, windowEnd: 22 * 60 }), '15-Minuten-Raster');
});

test('App und Backend rechnen identisch', () => {
  for (const interval of server.INTERVALS) {
    for (const start of [0, 420, 1125, 1410]) {
      for (const end of [0, 120, 420, 1380]) {
        const s = { intervalMinutes: interval, windowStart: start, windowEnd: end };
        assert.deepEqual(app.checkTimes(s), server.checkTimes(s));
        for (let local = at(0, 0, 10); local < at(0, 0, 12); local += 37) {
          assert.equal(app.latestSlot(s, local), server.latestSlot(s, local));
          assert.equal(app.nextSlot(s, local), server.nextSlot(s, local));
        }
      }
    }
  }
});

test('App: Beschriftungen', () => {
  assert.equal(app.describeSchedule(plan(30, '07:00', '23:00')), 'Alle 30 Min. · 07:00–23:00');
  assert.equal(app.describeSchedule(plan(60, '00:00', '00:00')), 'Stündlich · rund um die Uhr');
  assert.equal(app.describeSchedule(plan(1440, '18:30', '18:30')), 'Einmal täglich um 18:30');
  assert.equal(app.intervalLabel(180, true), '3 Std');
});
