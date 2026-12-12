// Novum – Icon-Symbole (gemeinsam genutzt von icon-varianten.html und app-icon.html)
// Jedes Symbol liegt in einer 100×100-Fläche, Mitte bei 50/50.
// palette: { light, green, greenHi, greenLo, glow } – für Monochrom alles weiß.

window.NOVUM_PALETTE = {
  color: { light: '#f2f4f5', green: '#3ddc97', greenHi: '#9af5cf', greenLo: '#1c9d65', glow: true },
  mono: { light: '#ffffff', green: '#ffffff', greenHi: '#ffffff', greenLo: '#ffffff', glow: false },
};

const sparkle = (cx, cy, r) => {
  const k = r * 0.13; // wie stark die Seiten nach innen gewölbt sind
  return `M${cx} ${cy - r} C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy}
          C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r}
          C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy}
          C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z`;
};

const greenGradient = (id, p) => `
  <linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${p.greenHi}"/>
    <stop offset="0.5" stop-color="${p.green}"/>
    <stop offset="1" stop-color="${p.greenLo}"/>
  </linearGradient>`;

const glow = (id, p, cx, cy, r, opacity) => p.glow ? `
  <radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${p.green}" stop-opacity="${opacity}"/>
    <stop offset="1" stop-color="${p.green}" stop-opacity="0"/>
  </radialGradient>` : '';

window.NOVUM_SYMBOLS = {
  // A · Nova-Stern: ein neuer Stern – „das Neue“ als leuchtendes Zeichen
  nova: (p, u) => `
    <defs>${greenGradient(`g${u}`, p)}${glow(`h${u}`, p, 50, 50, 46, 0.32)}</defs>
    ${p.glow ? `<circle cx="50" cy="50" r="46" fill="url(#h${u})"/>` : ''}
    <path d="${sparkle(50, 52, 37)}" fill="url(#g${u})"/>
    <path d="${sparkle(78, 21, 9)}" fill="${p.light}"/>`,

  // B · N-Monogramm: zwei helle Pfeiler, die Diagonale leuchtet grün
  monogram: (p, u) => `
    <defs>${greenGradient(`g${u}`, p)}</defs>
    <g stroke-linecap="round" fill="none" stroke-width="13">
      <path d="M31 29V71M69 29V71" stroke="${p.light}"/>
      <path d="M31 29 69 71" stroke="url(#g${u})"/>
    </g>`,

  // C · Signal: ein Punkt sendet Wellen aus – Erbe des Radars, ruhiger und klarer
  signal: (p, u) => `
    <defs>${glow(`h${u}`, p, 33, 67, 20, 0.55)}</defs>
    ${p.glow ? `<circle cx="33" cy="67" r="20" fill="url(#h${u})"/>` : ''}
    <g fill="none" stroke="${p.light}" stroke-width="8" stroke-linecap="round">
      <path d="M33 47A20 20 0 0 1 53 67"/>
      <path d="M33 33A34 34 0 0 1 67 67" opacity="${p.glow ? 0.62 : 1}"/>
      <path d="M33 19A48 48 0 0 1 81 67" opacity="${p.glow ? 0.3 : 1}"/>
    </g>
    <circle cx="33" cy="67" r="8.5" fill="${p.green}"/>`,

  // D · Funken-N: das N endet oben rechts in einem grünen Funken
  spark: (p, u) => `
    <defs>${greenGradient(`g${u}`, p)}${glow(`h${u}`, p, 67.5, 29.5, 22, 0.45)}</defs>
    ${p.glow ? `<circle cx="67.5" cy="29.5" r="22" fill="url(#h${u})"/>` : ''}
    <g stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="12" stroke="${p.light}">
      <path d="M27.5 74.5V32.5L65.5 74.5V51.5"/>
    </g>
    <path d="${sparkle(67.5, 29.5, 15)}" fill="url(#g${u})"/>`,
};

/** Kompletter Icon-Hintergrund (dunkles Anthrazit mit weichem Licht oben links) */
window.NOVUM_BACKGROUND = (u) => `
  <defs>
    <radialGradient id="bg${u}" cx="28" cy="18" r="105" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#2b3036"/>
      <stop offset="0.55" stop-color="#16191c"/>
      <stop offset="1" stop-color="#0e1012"/>
    </radialGradient>
  </defs>
  <rect width="100" height="100" fill="url(#bg${u})"/>`;
