// Linien-Icons aus dem Designkonzept (24er Raster, 1,8 px Strich)
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '@/theme/tokens';

const ICONS = {
  home: <Path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1h-4.5v-6h-6v6H4.5a1 1 0 0 1-1-1z" />,
  list: (
    <>
      <Path d="M9 6h11M9 12h11M9 18h11" />
      <Circle cx="4.5" cy="6" r="1" />
      <Circle cx="4.5" cy="12" r="1" />
      <Circle cx="4.5" cy="18" r="1" />
    </>
  ),
  grid: (
    <>
      <Rect x="3.5" y="3.5" width="7" height="7" rx="3.5" />
      <Rect x="13.5" y="3.5" width="7" height="7" rx="2" />
      <Rect x="3.5" y="13.5" width="7" height="7" rx="2" />
      <Rect x="13.5" y="13.5" width="7" height="7" rx="3.5" />
    </>
  ),
  sliders: (
    <>
      <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <Circle cx="15" cy="7" r="2" />
      <Circle cx="9" cy="17" r="2" />
    </>
  ),
  bell: (
    <>
      <Path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9z" />
      <Path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  search: (
    <>
      <Circle cx="11" cy="11" r="6.5" />
      <Path d="m20 20-4.2-4.2" />
    </>
  ),
  close: <Path d="M7 7l10 10M17 7 7 17" />,
  'chev-r': <Path d="m9.5 6 6 6-6 6" />,
  'chev-l': <Path d="m14.5 6-6 6 6 6" />,
  'arrow-ur': <Path d="M7 17 17 7M8.5 7H17v8.5" />,
  external: <Path d="M14 4h6v6M20 4l-8.5 8.5M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  share: <Path d="M12 15V4M8 7.5 12 3.5l4 4M6 11.5H5.5a1 1 0 0 0-1 1V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-6.5a1 1 0 0 0-1-1H18" />,
  filter: <Path d="M4 6h16M7 12h10M10 18h4" />,
  language: (
    <>
      <Path d="M4 5.5h16a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5H10l-5 4v-4H4a.5.5 0 0 1-.5-.5V6a.5.5 0 0 1 .5-.5z" />
      <Path d="M8 10h8M8 13h5" />
    </>
  ),
  image: (
    <>
      <Rect x="3.5" y="4.5" width="17" height="15" rx="3" />
      <Circle cx="9" cy="10" r="1.6" />
      <Path d="m20.5 15.5-4.5-4.5-9 8.5" />
    </>
  ),
  video: (
    <>
      <Rect x="3" y="6" width="13" height="12" rx="3" />
      <Path d="m16 10.5 5-3v9l-5-3z" />
    </>
  ),
  audio: <Path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.5v3" />,
  agents: (
    <>
      <Rect x="5" y="8" width="14" height="11" rx="3.5" />
      <Path d="M12 4.5V8M9.5 13v1M14.5 13v1M2.5 12.5v2.5M21.5 12.5v2.5" />
      <Circle cx="12" cy="3.5" r="1" />
    </>
  ),
  other: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
    </>
  ),
  check: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
  shield: (
    <>
      <Path d="M12 3.5 19 6v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z" />
      <Path d="m9 12 2.2 2.2L15.5 10" />
    </>
  ),
  clock: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M12 7.5V12l3 2" />
    </>
  ),
  sparkle: <Path d="M12 3.5 13.8 9 19.5 11 13.8 13 12 18.5 10.2 13 4.5 11 10.2 9z" />,
  link: <Path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  alert: (
    <>
      <Path d="M10.3 4.9a2 2 0 0 1 3.4 0l7.3 12.6a2 2 0 0 1-1.7 3H4.7a2 2 0 0 1-1.7-3z" />
      <Path d="M12 10v4M12 17.2h.01" />
    </>
  ),
  'wifi-off': <Path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.8a10 10 0 0 1 4.2-2.4M19 12.8a10 10 0 0 0-2.9-2M2 9.2a15 15 0 0 1 4.4-2.8M22 9.2A15 15 0 0 0 11 5.1M12 20h.01" />,
  refresh: (
    <>
      <Path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9" />
      <Path d="M19.5 4.5V9H15" />
    </>
  ),
  radar: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Circle cx="12" cy="12" r="4.5" />
      <Path d="M12 12 18 6" />
    </>
  ),
  moon: <Path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  sun: (
    <>
      <Circle cx="12" cy="12" r="4" />
      <Path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
    </>
  ),
  minus: <Path d="M6 12h12" />,
  plus: <Path d="M12 6v12M6 12h12" />,
  info: (
    <>
      <Circle cx="12" cy="12" r="8.5" />
      <Path d="M12 11v5.2M12 7.9v.1" />
    </>
  ),
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color = colors.t1, strokeWidth = 1.8 }: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </Svg>
  );
}

/** Vierzackiger Funke mit leicht nach innen gewölbten Seiten (wie im App-Icon) */
function sparkPath(cx: number, cy: number, r: number): string {
  const k = r * 0.13;
  return `M${cx} ${cy - r}C${cx + k} ${cy - k} ${cx + k} ${cy - k} ${cx + r} ${cy}` +
    `C${cx + k} ${cy + k} ${cx + k} ${cy + k} ${cx} ${cy + r}` +
    `C${cx - k} ${cy + k} ${cx - k} ${cy + k} ${cx - r} ${cy}` +
    `C${cx - k} ${cy - k} ${cx - k} ${cy - k} ${cx} ${cy - r}Z`;
}

const SPARK = sparkPath(67.5, 29.5, 15);

/** App-Logo „Novum“: helles N, das oben rechts in einem grünen Funken endet (design/app-icon.html) */
export function NovumLogo({ size = 26 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="17 12.5 72 72">
      <Defs>
        <LinearGradient id="novumSpark" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#9af5cf" />
          <Stop offset="0.5" stopColor={colors.green} />
          <Stop offset="1" stopColor="#1c9d65" />
        </LinearGradient>
        <RadialGradient id="novumGlow" cx="67.5" cy="29.5" r="22" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={colors.green} stopOpacity={0.45} />
          <Stop offset="1" stopColor={colors.green} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx="67.5" cy="29.5" r="22" fill="url(#novumGlow)" />
      <Path d="M27.5 74.5V32.5L65.5 74.5V51.5" fill="none" stroke={colors.t1} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={SPARK} fill="url(#novumSpark)" />
    </Svg>
  );
}
