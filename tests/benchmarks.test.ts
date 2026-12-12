// Tests des Benchmark-Auslesens (ohne Netzwerk und ohne KI-Aufruf)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  applyExplanations, benchmarkMaterial, cleanAbout, cleanTable, isPriceRow, needsExplanations, resolveImageUrl, sniffImageType,
  valueInSource, type BenchmarkTable,
} from '../supabase/functions/scan/benchmarks.ts';

const html = readFileSync(new URL('./fixtures/sample-benchmarks.html', import.meta.url), 'utf8');
const PAGE = 'https://lab.example.test/index/introducing-testmodell-3';

test('Material: Tabellen werden zeilenweise übernommen, Skripte und Navigation nicht', () => {
  const m = benchmarkMaterial(html, PAGE);
  assert.equal(m.tables.length, 1);
  const lines = m.tables[0].split('\n');
  assert.equal(lines[0], '| Benchmark | Testmodell 3 | Testmodell 2 | Rival X |');
  assert.equal(lines[1], '| Terminal-Bench 4.1 Agentic coding | 67.3% $4.40 | 58.0% | 61.2% |');
  assert.equal(lines[2], '| Word error rate / streaming | 2.6% | 3.4% | — |', 'senkrechte Striche in Zellen werden ersetzt');
  assert.ok(m.text.includes('1,234 Elo'));
  assert.ok(!m.text.includes('99%'), 'Skript-Inhalt gehört nicht zum Text');
  assert.ok(!m.text.includes('67.3%'), 'Tabellen stehen separat, nicht doppelt im Text');
});

test('Material: nur Diagramm-Bilder aus dem Inhalt, Next.js-Bildproxy aufgelöst', () => {
  const m = benchmarkMaterial(html, PAGE);
  assert.deepEqual(m.images.map((i) => i.url), [
    'https://lab.example.test/blog/tm3/chart-elo.webp',
    'https://cdn.example.test/eval/results-graph.png',
  ]);
  assert.equal(m.images[0].alt, 'Quality vs speed chart – Artificial Analysis Elo');
});

test('Bild-Adressen', () => {
  assert.equal(resolveImageUrl('/a/b.png', PAGE), 'https://lab.example.test/a/b.png');
  assert.equal(resolveImageUrl('chart.svg', PAGE), null);
  assert.equal(resolveImageUrl('javascript:alert(1)', PAGE), null);
});

test('Werte müssen wörtlich in der Quelle stehen', () => {
  const source = '| Terminal-Bench | 67.3% $4.40 | 58.0% |\nreaches 1,234 Elo';
  assert.ok(valueInSource('67.3%', source));
  assert.ok(valueInSource('1234', source), 'Tausendertrennzeichen egal');
  assert.ok(valueInSource('1,234 Elo', source));
  assert.ok(!valueInSource('67.4%', source));
  assert.ok(!valueInSource('7.3%', source), 'Teilzahl zählt nicht');
  assert.ok(!valueInSource('67%', source), 'gerundete Zahl zählt nicht');
  assert.ok(!valueInSource('hoch', source), 'Wert ohne Zahl zählt nicht');
});

test('Aufräumen: erfundene Werte, leere Spalten und Zeilen fallen weg', () => {
  const raw = {
    found: true,
    models: ['Testmodell 3', 'Testmodell 2', 'Rival X', 'Phantom'],
    rows: [
      { name: 'Terminal-Bench 4.1', group: 'Programmieren', values: ['67.3%', '58.0%', '61.2%', ''], lower_is_better: false },
      { name: 'WER', group: 'Spracherkennung', values: ['2.6%', '3.4%', '—', ''], lower_is_better: true },
      { name: 'Erfunden', group: 'Wissen', values: ['88.8%', '80.0%', '', ''], lower_is_better: false },
    ],
  };
  const source = '| Terminal-Bench 4.1 | 67.3% | 58.0% | 61.2% |\n| WER | 2.6% | 3.4% | — |';
  const t = cleanTable(raw, { text: source, hasImages: false }, PAGE);
  assert.deepEqual(t.models, ['Testmodell 3', 'Testmodell 2', 'Rival X'], 'Spalte ohne Werte entfernt');
  assert.equal(t.rows.length, 2, 'Zeile mit erfundenem Wert für das neue Modell entfernt');
  assert.deepEqual(t.rows[1].values, ['2.6%', '3.4%', '']);
  assert.equal(t.rows[1].lower_is_better, true);
  assert.equal(t.source_url, PAGE);
});

test('Aufräumen: nichts gefunden → leere Tabelle', () => {
  assert.deepEqual(cleanTable({ found: false, models: [], rows: [] }, { text: '', hasImages: false }, PAGE).rows, []);
  assert.deepEqual(cleanTable(null, { text: '', hasImages: false }, PAGE).models, []);
});

test('Bildformat wird am Inhalt erkannt, nicht am Server-Typ', () => {
  const bytes = (...xs: (number | string)[]) => new Uint8Array(xs.flatMap((x) => typeof x === 'string' ? [...x].map((c) => c.charCodeAt(0)) : [x]));
  assert.equal(sniffImageType(bytes(0x89, 'PNG', 0x0d, 0x0a)), 'image/png');
  assert.equal(sniffImageType(bytes(0xff, 0xd8, 0xff, 0xe0)), 'image/jpeg');
  assert.equal(sniffImageType(bytes('GIF89a')), 'image/gif');
  assert.equal(sniffImageType(bytes('RIFF', 0, 0, 0, 0, 'WEBPVP8 ')), 'image/webp');
  assert.equal(sniffImageType(bytes('<svg xmlns=')), null);
});

test('Preise sind keine Benchmarks', () => {
  assert.ok(isPriceRow({ name: 'Preis pro Bild, 1 MP', group: 'Kosten', values: ['$0.015'] }));
  assert.ok(isPriceRow({ name: 'Output', group: 'Pricing', values: ['5'] }));
  assert.ok(isPriceRow({ name: 'Bildbearbeitung', group: 'Aufwand', values: ['0,03 €'] }));
  assert.ok(!isPriceRow({ name: 'Text-zu-Bild, 1 MP', group: 'Geschwindigkeit', values: ['2.7s'] }));
  const table = cleanTable({
    found: true,
    models: ['A', 'B'],
    rows: [
      { name: 'Latenz', group: 'Geschwindigkeit', values: ['2.7s', '3.2s'], lower_is_better: true },
      { name: 'Preis pro Bild', group: 'Kosten', values: ['$0.015', '$0.030'], lower_is_better: true },
    ],
  }, { text: '', hasImages: true }, 'https://example.com');
  assert.deepEqual(table.rows.map((r) => r.name), ['Latenz']);
});

const TABLE: BenchmarkTable = {
  models: ['Testmodell 3', 'Testmodell 2'],
  rows: [
    { name: 'SWE-bench Verified', group: 'Programmieren', values: ['71.7%', '64.0%'], lower_is_better: false },
    { name: 'Interner Test X', group: 'Agenten', values: ['55%', '40%'], lower_is_better: false },
    { name: 'WER', group: 'Spracherkennung', values: ['3.1%', '4.0%'], lower_is_better: true },
  ],
  source_url: 'https://lab.example.test/x',
};

test('Erklärungen: werden der richtigen Zeile zugeordnet, Werte bleiben unverändert', () => {
  const out = applyExplanations(TABLE, {
    items: [
      { index: 2, about: 'Misst, wie viele Wörter bei der Spracherkennung falsch erkannt werden.' },
      { index: 0, about: '„Misst, wie gut das Modell echte Programmierfehler behebt.“' },
      { index: 1, about: '' },
      { index: 0, about: 'zweiter Eintrag für dieselbe Zeile wird ignoriert' },
      { index: 7, about: 'gibt es nicht' },
    ],
  });
  assert.equal(out.rows[0].about, 'Misst, wie gut das Modell echte Programmierfehler behebt.');
  assert.equal(out.rows[1].about, '', 'unbekannter Test bleibt ohne Erklärung');
  assert.equal(out.rows[2].about, 'Misst, wie viele Wörter bei der Spracherkennung falsch erkannt werden.');
  assert.deepEqual(out.rows.map((r) => r.values), TABLE.rows.map((r) => r.values));
  assert.deepEqual(out.models, TABLE.models);
});

test('Erklärungen: kaputte Antwort ergibt leere Erklärungen statt eines Fehlers', () => {
  for (const raw of [null, {}, { items: 'x' }, { items: [{ index: '0', about: 5 }] }]) {
    assert.deepEqual(applyExplanations(TABLE, raw).rows.map((r) => r.about), ['', '', '']);
  }
});

test('Erklärungen: zu lange Sätze werden am Wortende gekürzt', () => {
  const long = 'Misst ' + 'sehr '.repeat(80) + 'viel.';
  const cleaned = cleanAbout(long);
  assert.ok(cleaned.length <= 240);
  assert.ok(cleaned.endsWith('…'));
  assert.ok(!cleaned.includes('  '));
  assert.equal(cleanAbout('  Misst   Wissen.  '), 'Misst Wissen.');
});

test('Erklärungen: nur Tabellen ohne Erklärungs-Versuch werden nachgetragen', () => {
  assert.equal(needsExplanations(TABLE), true);
  assert.equal(needsExplanations(applyExplanations(TABLE, { items: [] })), false, 'leere Erklärung gilt als versucht');
  assert.equal(needsExplanations({ models: [], rows: [], source_url: '' }), false);
  assert.equal(needsExplanations(null), false);
});
