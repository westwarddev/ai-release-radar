// Tests der Rechenlogik für Benchmark-Tabelle und Erklärungs-Karte in der App
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barFractions, bestIndex, hasAbout, numericValue } from '../mobile/src/lib/benchmarks.ts';

const row = (values: string[], lower_is_better = false, about?: string) => ({ name: 'Test', group: '', values, lower_is_better, about });

test('Zahlen aus Werten lesen', () => {
  assert.equal(numericValue('71.7%'), 71.7);
  assert.equal(numericValue('1,234 Elo'), 1234);
  assert.equal(numericValue('4,5 s'), 4.5);
  assert.equal(numericValue('n/a'), null);
});

test('Bester Wert – auch bei „kleiner ist besser“, nicht bei Gleichstand', () => {
  assert.equal(bestIndex(row(['71.7%', '64.0%', '68%'])), 0);
  assert.equal(bestIndex(row(['3.1%', '2.4%'], true)), 1);
  assert.equal(bestIndex(row(['70%', '70%'])), null);
  assert.equal(bestIndex(row(['70%', ''])), null);
});

test('Balken: länger = besser, bester Wert füllt den Balken', () => {
  assert.deepEqual(barFractions(row(['80%', '40%', ''])), [1, 0.5, null]);
  // kleiner ist besser: 2 % Fehlerrate ist doppelt so gut wie 4 %
  assert.deepEqual(barFractions(row(['4%', '2%'], true)), [0.5, 1]);
  assert.deepEqual(barFractions(row(['', ''])), [null, null]);
  assert.deepEqual(barFractions(row(['0%', '50%'])), [0, 1]);
});

test('Erklärung vorhanden?', () => {
  assert.equal(hasAbout(row(['1'], false, 'Misst Wissen.')), true);
  assert.equal(hasAbout(row(['1'], false, '  ')), false);
  assert.equal(hasAbout(row(['1'])), false);
});
