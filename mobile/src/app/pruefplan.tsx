// Prüfplan: wann und wie oft Novum für dieses Handy nach neuen KI-Veröffentlichungen schaut.
// Der Plan gilt pro Gerät. Das Backend prüft, sobald irgendein Gerät dran ist, und schickt Push
// nur zu den eigenen Prüfzeiten (supabase/functions/scan/schedule.ts rechnet genauso).
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { Icon, type IconName } from '@/components/Icon';
import { IconCircle, RoundButton, T, Toggle } from '@/components/ui';
import { deviceTimeZone, useSettings, type SyncState } from '@/data/settings';
import { formatCountdown } from '@/lib/format';
import {
  checksPerDay, checkTimes, DAY, describeSchedule, formatClock, INTERVALS, intervalLabel, isAllDay, nextCheck,
  windowLength, type Schedule,
} from '@/lib/schedule';
import { colors, fonts, shadows } from '@/theme/tokens';

const TAU = Math.PI * 2;
const HANDLE = 34; // Durchmesser der Griffe
const HIT = 34; // so nah muss der Finger an einem Griff sein
const MAX_DOTS = 48; // mehr Prüfpunkte würden zu einer Linie verschwimmen

type HandleId = 'start' | 'end';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/einstellungen');
}

/** Punkt auf dem Ring für eine Uhrzeit (00:00 oben, im Uhrzeigersinn). */
function polar(c: number, r: number, minute: number) {
  const a = (minute / DAY) * TAU - Math.PI / 2;
  return { x: c + r * Math.cos(a), y: c + r * Math.sin(a) };
}

/** Uhrzeit (auf 15 Minuten gerundet) für einen Punkt auf dem Ring. */
function minuteAt(c: number, x: number, y: number): number {
  let a = Math.atan2(y - c, x - c) + Math.PI / 2;
  if (a < 0) a += TAU;
  return (Math.round(((a / TAU) * DAY) / 15) * 15) % DAY;
}

function arcPath(c: number, r: number, start: number, length: number): string {
  const len = Math.min(length, DAY - 0.5); // ganzer Kreis: winzige Lücke, sonst zeichnet SVG nichts
  const p0 = polar(c, r, start);
  const p1 = polar(c, r, start + len);
  return `M${p0.x.toFixed(2)} ${p0.y.toFixed(2)}A${r} ${r} 0 ${len > DAY / 2 ? 1 : 0} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}

const shift = (m: number, delta: number) => (((m + delta) % DAY) + DAY) % DAY;
const minuteOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

// ---------------------------------------------------------------------------
// Bildschirm
// ---------------------------------------------------------------------------

export default function PruefplanScreen() {
  const insets = useSafeAreaInsets();
  const { settings, setSchedule, syncState } = useSettings();
  const [draft, setDraft] = useState<Schedule>(settings.schedule);
  const [dragging, setDragging] = useState(false);
  const [changes, setChanges] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const lastEnd = useRef(isAllDay(settings.schedule) ? shift(settings.schedule.windowStart, 16 * 60) : settings.schedule.windowEnd);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  // Gespeicherten Plan übernehmen (z. B. nach dem Laden), solange niemand am Ring zieht
  useEffect(() => {
    if (!dragging) setDraft(settings.schedule);
  }, [settings.schedule]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (s: Schedule) => {
    if (!isAllDay(s)) lastEnd.current = s.windowEnd;
    setDraft(s);
    setSchedule(s);
    setChanges((n) => n + 1);
  };

  const daily = draft.intervalMinutes === DAY;
  const allDay = isAllDay(draft);

  const stepStart = (delta: number) => {
    let start = shift(draft.windowStart, delta);
    if (daily) return commit({ ...draft, windowStart: start });
    if (allDay) return commit({ ...draft, windowStart: start, windowEnd: start });
    if (start === draft.windowEnd) start = shift(start, delta);
    commit({ ...draft, windowStart: start });
  };

  const stepEnd = (delta: number) => {
    let end = shift(draft.windowEnd, delta);
    if (end === draft.windowStart) end = shift(end, delta);
    commit({ ...draft, windowEnd: end });
  };

  const setAllDay = (on: boolean) => {
    if (on) return commit({ ...draft, windowEnd: draft.windowStart });
    const end = lastEnd.current !== draft.windowStart ? lastEnd.current : shift(draft.windowStart, 16 * 60);
    commit({ ...draft, windowEnd: end });
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      scrollEnabled={!dragging}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: insets.bottom + 36 }}
    >
      <View style={styles.bar}>
        <RoundButton icon="chev-l" label="Zurück" onPress={goBack} />
        <SaveBadge state={syncState} changes={changes} />
      </View>

      <FadeIn delay={0}>
        <T size={30} lh={36} weight="extrabold" ls={-1.05} style={{ marginTop: 4 }}>Prüfplan</T>
        <T size={14} lh={20} color={colors.t3} style={{ marginTop: 4 }}>
          Wann Novum für dich nach neuen KI-Releases schaut.
        </T>
      </FadeIn>

      <FadeIn delay={70}>
        <View style={styles.ringCard}>
          <ScheduleRing schedule={draft} now={now} onChange={setDraft} onCommit={commit} onDragging={setDragging} />
          <T size={13} weight="bold" color={colors.t2} style={{ textAlign: 'center', marginTop: 6 }}>
            {describeSchedule(draft)}
          </T>
        </View>
      </FadeIn>

      <FadeIn delay={140}>
        <T size={13} weight="bold" color={colors.t3} style={styles.groupLabel}>Wie oft?</T>
        <IntervalGrid value={draft.intervalMinutes} onChange={(m) => commit({ ...draft, intervalMinutes: m })} />
      </FadeIn>

      <FadeIn delay={210}>
        <T size={13} weight="bold" color={colors.t3} style={styles.groupLabel}>{daily ? 'Uhrzeit' : 'Zeitfenster'}</T>
        <View style={styles.card}>
          {daily ? (
            <TimeRow icon="clock" label="Prüfen um" hint="Einmal am Tag" value={draft.windowStart} onStep={stepStart} />
          ) : allDay ? (
            <TimeRow icon="clock" label="Beginn" hint="Danach im Takt" value={draft.windowStart} onStep={stepStart} />
          ) : (
            <>
              <TimeRow icon="sun" label="Beginn" hint="Erste Prüfung" value={draft.windowStart} onStep={stepStart} />
              <TimeRow icon="moon" label="Ende" hint="Letzte Prüfung" value={draft.windowEnd} onStep={stepEnd} divided />
            </>
          )}
          {!daily ? (
            <View style={[styles.row, styles.divided]}>
              <IconCircle icon="radar" tone={allDay ? 'green' : 'neutral'} />
              <View style={styles.text}>
                <T size={15} weight="bold" ls={-0.15}>Rund um die Uhr</T>
                <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }}>Auch nachts prüfen</T>
              </View>
              <Toggle value={allDay} onChange={setAllDay} label="Rund um die Uhr prüfen" />
            </View>
          ) : null}
        </View>
      </FadeIn>

      <FadeIn delay={280}>
        <View style={styles.info}>
          <Icon name="bell" size={16} color={colors.t2} />
          <T size={12.5} lh={18} color={colors.t2} style={{ flex: 1 }}>
            Zu deinen Prüfzeiten durchsucht Novum alle offiziellen Quellen. Push-Nachrichten kommen nur dann –
            außerhalb des Fensters ist Ruhe. Zeitzone: {deviceTimeZone()}.
          </T>
        </View>
      </FadeIn>
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// 24-Stunden-Ring mit ziehbaren Griffen
// ---------------------------------------------------------------------------

function ScheduleRing({ schedule, now, onChange, onCommit, onDragging }: {
  schedule: Schedule;
  now: Date;
  onChange: (s: Schedule) => void;
  onCommit: (s: Schedule) => void;
  onDragging: (on: boolean) => void;
}) {
  const [size, setSize] = useState(0);
  const [active, setActive] = useState<HandleId | null>(null);
  const c = size / 2;
  const r = c - HANDLE / 2 - 4;
  const daily = schedule.intervalMinutes === DAY;
  const allDay = isAllDay(schedule);
  const len = windowLength(schedule);
  const perDay = checksPerDay(schedule);
  const times = useMemo(() => checkTimes(schedule), [schedule]);
  const next = nextCheck(schedule, now);

  // Animationen: Bogen zeichnet sich, nächste Prüfung pulsiert, Griffe wachsen beim Ziehen
  const draw = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const focus = useRef(new Animated.Value(0)).current;
  const grow = useRef({ start: new Animated.Value(1), end: new Animated.Value(1) }).current;
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const id = draw.addListener(({ value }) => setProgress(value));
    return () => draw.removeListener(id);
  }, [draw]);

  useEffect(() => {
    if (!size) return;
    Animated.timing(draw, { toValue: 1, duration: 1100, delay: 180, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [size > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1900, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    Animated.timing(focus, { toValue: active ? 1 : 0, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [active, focus]);

  // Der PanResponder wird einmal angelegt und liest immer die aktuellen Werte
  const live = useRef({ schedule, c, r, daily, allDay, onChange, onCommit, onDragging });
  live.current = { schedule, c, r, daily, allDay, onChange, onCommit, onDragging };
  const drag = useRef<{ id: HandleId; x: number; y: number; start: Schedule; current: Schedule } | null>(null);

  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: (e) => pick(e.nativeEvent.locationX, e.nativeEvent.locationY) !== null,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: (e) => {
      const { locationX: x, locationY: y } = e.nativeEvent;
      const id = pick(x, y);
      if (!id) return;
      const s = live.current.schedule;
      drag.current = { id, x, y, start: s, current: s };
      setActive(id);
      live.current.onDragging(true);
      Animated.spring(grow[id], { toValue: 1.22, useNativeDriver: true, speed: 24, bounciness: 10 }).start();
    },
    onPanResponderMove: (_, g) => {
      const d = drag.current;
      if (!d) return;
      const { c: cc, daily: isDaily } = live.current;
      const m = minuteAt(cc, d.x + g.dx, d.y + g.dy);
      const cur = d.current;
      let next: Schedule;
      if (d.id === 'start') {
        if (!isDaily && m === cur.windowEnd) return; // Beginn = Ende hieße „rund um die Uhr“
        next = { ...cur, windowStart: m };
      } else {
        if (m === cur.windowStart) return;
        next = { ...cur, windowEnd: m };
      }
      if (next.windowStart === cur.windowStart && next.windowEnd === cur.windowEnd) return;
      d.current = next;
      live.current.onChange(next);
    },
    onPanResponderRelease: () => finish(),
    onPanResponderTerminate: () => finish(),
  })).current;

  function pick(x: number, y: number): HandleId | null {
    const { schedule: s, c: cc, r: rr, daily: isDaily, allDay: isAll } = live.current;
    if (!cc || (isAll && !isDaily)) return null;
    const ids: HandleId[] = isDaily ? ['start'] : ['start', 'end'];
    let best: HandleId | null = null;
    let bestDist = HIT;
    for (const id of ids) {
      const p = polar(cc, rr, id === 'start' ? s.windowStart : s.windowEnd);
      const dist = Math.hypot(p.x - x, p.y - y);
      if (dist < bestDist) {
        best = id;
        bestDist = dist;
      }
    }
    return best;
  }

  function finish() {
    const d = drag.current;
    drag.current = null;
    setActive(null);
    live.current.onDragging(false);
    if (!d) return;
    Animated.spring(grow[d.id], { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }).start();
    if (d.current !== d.start) live.current.onCommit(d.current);
  }

  const circumference = TAU * r;
  const arcLen = (circumference * Math.min(len, DAY - 0.5)) / DAY;
  const showArc = !daily;
  const showDots = !daily && times.length <= MAX_DOTS;
  const handles: HandleId[] = daily ? ['start'] : allDay ? [] : ['start', 'end'];
  const nextPos = size ? polar(c, r, minuteOfDay(next)) : { x: 0, y: 0 };
  const activeMinute = active === 'end' ? schedule.windowEnd : schedule.windowStart;

  return (
    <View
      style={styles.ring}
      onLayout={(e) => setSize(Math.floor(e.nativeEvent.layout.width))}
      {...responder.panHandlers}
    >
      {size > 0 ? (
        <>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width={size} height={size}>
              <Defs>
                <LinearGradient id="ringArc" x1="0" y1="0" x2={size} y2={size} gradientUnits="userSpaceOnUse">
                  <Stop offset="0" stopColor="#9af5cf" />
                  <Stop offset="0.5" stopColor={colors.green} />
                  <Stop offset="1" stopColor="#1c9d65" />
                </LinearGradient>
              </Defs>

              {/* Ziffernblatt: Spur, Stundenstriche, 00 / 06 / 12 / 18 */}
              <Circle cx={c} cy={c} r={r} stroke={colors.well} strokeWidth={18} fill="none" />
              {Array.from({ length: 24 }, (_, h) => {
                const major = h % 6 === 0;
                const a = polar(c, r - 17, h * 60);
                const b = polar(c, r - (major ? 25 : 21), h * 60);
                return (
                  <Line key={h} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={major ? colors.t3 : colors.s3}
                    strokeWidth={major ? 2 : 1.5} strokeLinecap="round" />
                );
              })}
              {[0, 6, 12, 18].map((h) => {
                const p = polar(c, r - 39, h * 60);
                return (
                  <SvgText key={h} x={p.x} y={p.y + 4} fill={colors.t3} fontSize={11} fontFamily={fonts.bold} textAnchor="middle">
                    {String(h).padStart(2, '0')}
                  </SvgText>
                );
              })}

              {/* Zeitfenster als grüner Bogen mit weichem Schein */}
              {showArc ? (
                <>
                  <Path d={arcPath(c, r, schedule.windowStart, len)} stroke={colors.green} strokeWidth={28}
                    fill="none" strokeLinecap="round" opacity={0.13 * progress} />
                  {progress > 0.001 ? (
                    <Path d={arcPath(c, r, schedule.windowStart, len)} stroke="url(#ringArc)" strokeWidth={14}
                      fill="none" strokeLinecap="round" strokeDasharray={[arcLen + 2, circumference + 10]}
                      strokeDashoffset={(1 - progress) * (arcLen + 2)} />
                  ) : null}
                </>
              ) : null}

              {/* Einzelne Prüfzeiten als Kerben im Bogen */}
              {showDots ? (
                <G opacity={Math.max(0, (progress - 0.7) / 0.3)}>
                  {times.map((m) => {
                    const p = polar(c, r, m);
                    return <Circle key={m} cx={p.x} cy={p.y} r={2.3} fill={colors.greenInk} opacity={0.8} />;
                  })}
                </G>
              ) : null}

              {!active ? <Circle cx={nextPos.x} cy={nextPos.y} r={4.5} fill={colors.t1} /> : null}
            </Svg>
          </View>

          {/* Nächste Prüfung: pulsierender Ring um den Punkt */}
          {!active ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.pulse, {
                left: nextPos.x - 17,
                top: nextPos.y - 17,
                opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
                transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }],
              }]}
            />
          ) : null}

          {/* Griffe */}
          {handles.map((id) => {
            const p = polar(c, r, id === 'start' ? schedule.windowStart : schedule.windowEnd);
            // Beginn erscheint sofort, Ende erst, wenn der Bogen dort angekommen ist
            const appear = id === 'start' ? [0, 0.25] : [0.75, 1];
            return (
              <Animated.View
                key={id}
                pointerEvents="none"
                style={[styles.handle, {
                  left: p.x - HANDLE / 2,
                  top: p.y - HANDLE / 2,
                  opacity: draw.interpolate({ inputRange: appear, outputRange: [0, 1], extrapolate: 'clamp' }),
                  transform: [{ scale: grow[id] }],
                }]}
              >
                <Icon name={daily ? 'clock' : id === 'start' ? 'sun' : 'moon'} size={16} color={colors.bg} strokeWidth={2.1} />
              </Animated.View>
            );
          })}

          {/* Mitte: Anzahl und nächste Prüfung – beim Ziehen die gewählte Uhrzeit */}
          <View pointerEvents="none" style={styles.center}>
            <Animated.View style={[styles.centerLayer, { opacity: focus.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
              <CountUp value={perDay} />
              <T size={12.5} weight="semibold" color={colors.t3} style={{ marginTop: -2 }}>
                {perDay === 1 ? 'Prüfung am Tag' : 'Prüfungen am Tag'}
              </T>
              <View style={styles.nextPill}>
                <View style={styles.nextDot} />
                <T size={12.5} weight="extrabold" color={colors.green}>Nächste {formatClock(minuteOfDay(next))}</T>
              </View>
              <T size={11.5} color={colors.t3} style={{ marginTop: 5 }}>{formatCountdown(next, now)}</T>
            </Animated.View>
            <Animated.View style={[styles.centerLayer, StyleSheet.absoluteFill, {
              opacity: focus,
              transform: [{ scale: focus.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
            }]}>
              <T size={12.5} weight="bold" color={colors.t3}>{daily ? 'Prüfen um' : active === 'end' ? 'Ende' : 'Beginn'}</T>
              <T size={40} lh={48} weight="extrabold" ls={-1.2} style={{ fontVariant: ['tabular-nums'] }}>
                {formatClock(activeMinute)}
              </T>
              {!daily ? (
                <T size={12} color={colors.t3}>{perDay} {perDay === 1 ? 'Prüfung' : 'Prüfungen'} im Fenster</T>
              ) : null}
            </Animated.View>
          </View>
        </>
      ) : null}
    </View>
  );
}

/** Zahl, die zum neuen Wert hochzählt */
function CountUp({ value }: { value: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = anim.addListener(({ value: v }) => setShown(Math.round(v)));
    return () => anim.removeListener(id);
  }, [anim]);
  useEffect(() => {
    Animated.timing(anim, { toValue: value, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, anim]);
  return <T size={46} lh={54} weight="extrabold" ls={-1.6} style={{ fontVariant: ['tabular-nums'] }}>{shown}</T>;
}

// ---------------------------------------------------------------------------
// Bausteine
// ---------------------------------------------------------------------------

/** Abstände als Kacheln; die helle Markierung gleitet federnd zur Auswahl. */
function IntervalGrid({ value, onChange }: { value: number; onChange: (m: number) => void }) {
  const [width, setWidth] = useState(0);
  const pos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const placed = useRef(false);
  const cols = 4;
  const gap = 8;
  const h = 48;
  const pad = 6;
  const cellW = width ? (width - 2 * pad - gap * (cols - 1)) / cols : 0;
  const index = Math.max(0, (INTERVALS as readonly number[]).indexOf(value));

  useEffect(() => {
    if (!width) return;
    const to = { x: (index % cols) * (cellW + gap), y: Math.floor(index / cols) * (h + gap) };
    if (!placed.current) {
      pos.setValue(to);
      placed.current = true;
    } else {
      Animated.spring(pos, { toValue: to, useNativeDriver: true, speed: 16, bounciness: 9 }).start();
    }
  }, [index, width, cellW, pos]);

  return (
    <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width ? (
        <Animated.View pointerEvents="none" style={[styles.gridMark, { width: cellW, height: h, transform: pos.getTranslateTransform() }]} />
      ) : null}
      {INTERVALS.map((m) => {
        const sel = m === value;
        return (
          <Pressable
            key={m}
            onPress={() => onChange(m)}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            accessibilityLabel={intervalLabel(m)}
            style={({ pressed }) => [styles.cell, { width: cellW || '23%', height: h }, pressed && !sel && { opacity: 0.7 }]}
          >
            <T size={13.5} weight={sel ? 'extrabold' : 'semibold'} color={sel ? colors.bg : colors.t2}>{intervalLabel(m, true)}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

function TimeRow({ icon, label, hint, value, onStep, divided }: {
  icon: IconName;
  label: string;
  hint: string;
  value: number;
  onStep: (delta: number) => void;
  divided?: boolean;
}) {
  return (
    <View style={[styles.row, divided && styles.divided]}>
      <IconCircle icon={icon} />
      <View style={styles.text}>
        <T size={15} weight="bold" ls={-0.15}>{label}</T>
        <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }} numberOfLines={1}>{hint}</T>
      </View>
      <Stepper icon="minus" label={`${label} 15 Minuten früher`} onPress={() => onStep(-15)} />
      <T size={17} weight="extrabold" ls={-0.3} style={styles.time}>{formatClock(value)}</T>
      <Stepper icon="plus" label={`${label} 15 Minuten später`} onPress={() => onStep(15)} />
    </View>
  );
}

function Stepper({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.stepper, pressed && { backgroundColor: colors.s4, transform: [{ scale: 0.92 }] }]}
    >
      <Icon name={icon} size={16} color={colors.t1} strokeWidth={2.2} />
    </Pressable>
  );
}

/** „Gespeichert“-Hinweis oben rechts, erscheint nach jeder Änderung */
function SaveBadge({ state, changes }: { state: SyncState; changes: number }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    setExpired(false);
    if (state !== 'saved') return;
    const t = setTimeout(() => setExpired(true), 2200);
    return () => clearTimeout(t);
  }, [state, changes]);

  const visible = changes > 0 && state !== 'idle' && !expired;
  useEffect(() => {
    Animated.spring(anim, { toValue: visible ? 1 : 0, useNativeDriver: true, speed: 18, bounciness: visible ? 10 : 0 }).start();
  }, [visible, anim]);

  const look = {
    saving: { fg: colors.t2, bg: colors.s2, text: 'Speichert …', icon: null },
    saved: { fg: colors.green, bg: colors.greenDim, text: 'Gespeichert', icon: 'check' as const },
    error: { fg: colors.orange, bg: colors.orangeDim, text: 'Offline – später erneut', icon: 'wifi-off' as const },
    idle: { fg: colors.t2, bg: colors.s2, text: '', icon: null },
  }[state];

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[styles.badge, { backgroundColor: look.bg, opacity: anim, transform: [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}
    >
      {look.icon ? <Icon name={look.icon} size={14} color={look.fg} strokeWidth={2.4} /> : <View style={[styles.badgeDot, { backgroundColor: look.fg }]} />}
      <T size={12.5} weight="bold" color={look.fg}>{look.text}</T>
    </Animated.View>
  );
}

function FadeIn({ delay, children }: { delay: number; children: ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 460, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay]);
  return (
    <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  groupLabel: { marginTop: 22, marginBottom: 10, marginHorizontal: 6 },
  ringCard: { marginTop: 18, borderRadius: 32, backgroundColor: colors.s1, boxShadow: shadows.s1, paddingTop: 18, paddingBottom: 16, paddingHorizontal: 16 },
  ring: { width: '100%', maxWidth: 320, aspectRatio: 1, alignSelf: 'center', userSelect: 'none' },
  pulse: { position: 'absolute', width: 34, height: 34, borderRadius: 17, backgroundColor: colors.t1 },
  handle: {
    position: 'absolute', width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: colors.t1,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 14px rgba(0, 0, 0, 0.55), 0 0 0 4px rgba(14, 16, 18, 0.65)',
  },
  center: { position: 'absolute', left: '22%', right: '22%', top: '22%', bottom: '22%', alignItems: 'center', justifyContent: 'center' },
  centerLayer: { alignItems: 'center', justifyContent: 'center' },
  nextPill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, height: 28, paddingHorizontal: 11, borderRadius: 14, backgroundColor: colors.greenDim },
  nextDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 6, borderRadius: 26, backgroundColor: colors.s1, boxShadow: shadows.s1 },
  gridMark: { position: 'absolute', left: 6, top: 6, borderRadius: 20, backgroundColor: colors.t1, boxShadow: '0 6px 14px rgba(0, 0, 0, 0.45)' },
  cell: { borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 26, backgroundColor: colors.s1, boxShadow: shadows.s1, paddingVertical: 14, paddingLeft: 14, paddingRight: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  divided: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.045)' },
  text: { flex: 1, minWidth: 0 },
  time: { width: 56, textAlign: 'center', fontVariant: ['tabular-nums'] },
  stepper: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.s3, alignItems: 'center', justifyContent: 'center' },
  info: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 16, paddingVertical: 12, paddingLeft: 14, paddingRight: 16, borderRadius: 20, backgroundColor: colors.sunk },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingLeft: 10, paddingRight: 13, borderRadius: 16 },
  badgeDot: { width: 7, height: 7, borderRadius: 4 },
});
