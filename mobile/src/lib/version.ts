// Versionsvergleich für In-App-Updates (ohne Abhängigkeiten, damit er sich testen lässt)

/** Vergleicht „1.2.10“ mit „1.2.9“ (führendes „v“ wird ignoriert). Ergebnis > 0, wenn a neuer ist. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.trim().replace(/^v/i, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const pa = parts(a);
  const pb = parts(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
