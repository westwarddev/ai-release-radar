// Rechenlogik der Benchmark-Ansichten (ohne React – getestet in tests/benchmark-view.test.ts)
import type { BenchmarkRow } from './api';

/** Erste Zahl eines Werts („71.7%“ → 71.7, „1,234“ → 1234) */
export function numericValue(value: string): number | null {
  const m = value.replace(/(\d),(\d{3})\b/g, '$1$2').match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(',', '.')) : null;
}

/** Index des besten Werts einer Zeile – nur wenn mindestens zwei Werte vergleichbar sind und es keinen Gleichstand gibt. */
export function bestIndex(row: BenchmarkRow): number | null {
  const nums = row.values.map(numericValue);
  const present = nums.filter((n): n is number => n !== null);
  if (present.length < 2) return null;
  const best = row.lower_is_better ? Math.min(...present) : Math.max(...present);
  const hits = nums.filter((n) => n === best).length;
  return hits === 1 ? nums.indexOf(best) : null;
}

/**
 * Balkenlänge je Modell zwischen 0 und 1 – immer „länger = besser“:
 * normal Wert ÷ bester Wert, bei „kleiner ist besser“ bester Wert ÷ Wert. Ohne Zahl: null.
 */
export function barFractions(row: BenchmarkRow): (number | null)[] {
  const nums = row.values.map((v) => (v ? numericValue(v) : null));
  const positive = nums.filter((n): n is number => n !== null && n > 0);
  if (positive.length === 0) return nums.map(() => null);
  if (row.lower_is_better) {
    const min = Math.min(...positive);
    return nums.map((n) => (n === null ? null : n <= 0 ? 1 : min / n));
  }
  const max = Math.max(...positive);
  return nums.map((n) => (n === null ? null : Math.max(0, n) / max));
}

/** Gibt es zu dieser Zeile eine Erklärung? */
export function hasAbout(row: BenchmarkRow): boolean {
  return typeof row.about === 'string' && row.about.trim().length > 0;
}
