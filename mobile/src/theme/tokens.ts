// Design-Tokens aus dem freigegebenen Konzept „C · Soft Layers“ (design/varianten/C-soft-layers.html)

export const colors = {
  bg: '#0e1012', // App-Hintergrund
  s1: '#16181b', // Ebene 1: Karten
  s2: '#1d2024', // Ebene 2: erhöhte Karten
  s3: '#25292e', // Ebene 3: Icon-Kreise, Chips
  s4: '#3b4148', // inaktive Wichtigkeits-Punkte
  well: '#0f1113', // vertiefte Spuren (Segmente, „aus“)
  sunk: '#121417', // eingesenkte Leer-Zustände
  dock: '#1f2226', // schwebende Navigation
  t1: '#f2f4f5', // Text, helle Pille
  t2: '#a8afb5',
  t3: '#6c747a',
  summary: '#d5d9dc',
  green: '#3ddc97', // nur Neu, Erfolg, Aktiv
  greenInk: '#03140c',
  greenDim: 'rgba(61, 220, 151, 0.14)',
  orange: '#f5a524', // nur Warnungen
  orangeDim: 'rgba(245, 165, 36, 0.14)',
  red: '#f0524a', // nur Fehler
  redDim: 'rgba(240, 82, 74, 0.14)',
} as const;

export const shadows = {
  s1: 'inset 0 1px 0 rgba(255, 255, 255, 0.035), 0 10px 24px -6px rgba(0, 0, 0, 0.55), 0 2px 6px rgba(0, 0, 0, 0.25)',
  s2: 'inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 24px 48px -12px rgba(0, 0, 0, 0.75), 0 6px 14px rgba(0, 0, 0, 0.35)',
  sunk: 'inset 0 2px 6px rgba(0, 0, 0, 0.45)',
  dock: 'inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 22px 44px -8px rgba(0, 0, 0, 0.75), 0 6px 16px rgba(0, 0, 0, 0.45)',
  button: '0 8px 18px rgba(0, 0, 0, 0.45)',
} as const;

export const fonts = {
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;

export const layout = {
  screenPadding: 20,
  dockHeight: 68,
  dockGap: 16, // Abstand der Navigation zum unteren Rand
} as const;
