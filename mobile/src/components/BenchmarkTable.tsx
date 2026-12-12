// Benchmark-Tabelle der Detailansicht: Werte aus der Originalmeldung, neues Modell hervorgehoben.
// Antippen eines Tests öffnet die Erklärungs-Karte (BenchmarkSheet).
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { BenchmarkTable as Table } from '@/lib/api';
import { bestIndex, hasAbout } from '@/lib/benchmarks';
import { colors } from '@/theme/tokens';
import { BenchmarkSheet } from './BenchmarkSheet';
import { Icon } from './Icon';
import { Surface, T } from './ui';

const NAME_W = 132;
const MIN_COL_W = 80;
const HEAD_H = 46;
const ROW_H = 54; // Mindesthöhe; längere Namen machen die Zeile höher

export function BenchmarkCard({ table }: { table: Table }) {
  const [openRow, setOpenRow] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  // Höhe jeder Zeile richtet sich nach der Namensspalte, die Werte-Spalten übernehmen sie
  const [heights, setHeights] = useState<number[]>([]);
  const rows = table.rows;
  const rowH = (i: number) => heights[i] ?? ROW_H;
  const measure = (i: number, h: number) =>
    setHeights((prev) => {
      if (Math.abs((prev[i] ?? 0) - h) < 0.5) return prev;
      const next = [...prev];
      next[i] = h;
      return next;
    });
  const appear = useMemo(() => rows.map(() => new Animated.Value(0)), [rows]);
  const columnGrow = useMemo(() => new Animated.Value(0), []);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(columnGrow, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.stagger(55, appear.map((v) =>
        Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }))),
    ]).start();
  }, [appear, columnGrow]);

  const n = table.models.length;
  const colW = width ? Math.max(MIN_COL_W, Math.floor((width - NAME_W) / n)) : MIN_COL_W;
  const scrolls = width > 0 && NAME_W + n * colW > width + 1;
  const best = rows.map(bestIndex);
  const hasLowerBetter = rows.some((r) => r.lower_is_better);
  const anyAbout = rows.some(hasAbout);
  const tableH = HEAD_H + rows.reduce((sum, _, i) => sum + rowH(i), 0);
  const rowStyle = (i: number) => ({
    opacity: appear[i],
    transform: [{ translateY: appear[i].interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
  });

  return (
    <Surface radius={28} style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <T size={14} weight="extrabold" ls={-0.14}>Benchmarks</T>
          <T size={12} color={colors.t3} style={{ marginTop: 1 }}>
            {rows.length} {rows.length === 1 ? 'Test' : 'Tests'} aus der Originalmeldung
            {anyAbout ? ' · antippen für Erklärung' : ''}
          </T>
        </View>
        {scrolls ? (
          <View style={styles.swipe}>
            <T size={11.5} weight="semibold" color={colors.t3}>wischen</T>
            <Icon name="chev-r" size={13} color={colors.t3} />
          </View>
        ) : null}
      </View>

      <View style={styles.table} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {/* Feste erste Spalte: Benchmark und was er misst */}
        <View style={{ width: NAME_W }}>
          <View style={{ height: HEAD_H }} />
          {rows.map((r, i) => (
            <Animated.View key={r.name + i} onLayout={(e) => measure(i, e.nativeEvent.layout.height)} style={rowStyle(i)}>
              <Pressable
                onPress={() => setOpenRow(i)}
                accessibilityRole="button"
                accessibilityLabel={`${r.name}: Erklärung und Werte`}
                style={({ pressed }) => [styles.nameCell, i > 0 && styles.divider, pressed && styles.pressed]}
              >
                <T size={12.5} lh={16} weight="bold" numberOfLines={3}>{r.name}</T>
                <View style={styles.groupLine}>
                  {hasAbout(r) ? <Icon name="info" size={12} color={colors.green} strokeWidth={2} /> : null}
                  <T size={11} lh={14} color={colors.t3} numberOfLines={2} style={{ flexShrink: 1 }}>
                    {r.group}{r.lower_is_better ? ' · ↓ besser' : ''}
                  </T>
                </View>
              </Pressable>
            </Animated.View>
          ))}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} bounces={false} style={{ flex: 1 }}>
          <View>
            {/* Hervorhebung des neuen Modells wächst von oben ein */}
            <Animated.View
              pointerEvents="none"
              style={[styles.highlight, {
                width: colW - 6,
                height: tableH,
                transform: [
                  { translateY: columnGrow.interpolate({ inputRange: [0, 1], outputRange: [-tableH / 2, 0] }) },
                  { scaleY: columnGrow },
                ],
              }]}
            />
            <View style={[styles.row, { height: HEAD_H }]}>
              {table.models.map((m, c) => (
                <View key={m + c} style={[styles.headCell, { width: colW }]}>
                  <T size={11.5} lh={14} weight={c === 0 ? 'extrabold' : 'semibold'} color={c === 0 ? colors.green : colors.t2}
                    numberOfLines={2} style={{ textAlign: 'center' }}>
                    {m}
                  </T>
                </View>
              ))}
            </View>
            {rows.map((r, i) => (
              <Animated.View key={r.name + i} style={[{ height: rowH(i) }, i > 0 && styles.divider, rowStyle(i)]}>
                <Pressable
                  onPress={() => setOpenRow(i)}
                  accessibilityLabel={`${r.name}: Werte`}
                  style={({ pressed }) => [styles.row, { flex: 1 }, pressed && styles.pressed]}
                >
                {r.values.map((v, c) => {
                  const isBest = best[i] === c;
                  return (
                    <View key={c} style={[styles.valueCell, { width: colW }]}>
                      {v ? (
                        <T size={c === 0 ? 15 : 13.5} weight={c === 0 || isBest ? 'extrabold' : 'semibold'} ls={-0.2}
                          color={c === 0 ? colors.t1 : isBest ? colors.t1 : colors.t2} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                          {v}
                        </T>
                      ) : (
                        <T size={13} color={colors.s4}>–</T>
                      )}
                      {isBest ? <View style={styles.bestDot} /> : null}
                    </View>
                  );
                })}
                </Pressable>
              </Animated.View>
            ))}
          </View>
        </ScrollView>

        {scrolls ? (
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(22, 24, 27, 0)', colors.s1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.fadeRight}
          />
        ) : null}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.bestDot, { position: 'relative', bottom: 0 }]} />
          <T size={11.5} color={colors.t3}>bester Wert</T>
        </View>
        {hasLowerBetter ? <T size={11.5} color={colors.t3}>↓ besser = kleiner ist besser</T> : null}
      </View>

      <View style={styles.note}>
        <Icon name="sparkle" size={14} color={colors.t1} />
        <T size={12} lh={17} color={colors.t2} style={{ flex: 1 }}>
          Ausgelesen von Claude Haiku – nur Zahlen, die in der Originalmeldung stehen.
        </T>
      </View>

      <BenchmarkSheet table={table} index={openRow} onClose={() => setOpenRow(null)} onIndex={setOpenRow} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 10, paddingTop: 16, paddingBottom: 12, paddingLeft: 16, paddingRight: 14 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, paddingLeft: 2 },
  swipe: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 26, paddingLeft: 10, paddingRight: 7, borderRadius: 13, backgroundColor: colors.s2 },
  table: { flexDirection: 'row' },
  nameCell: { minHeight: ROW_H, justifyContent: 'center', paddingRight: 10, paddingVertical: 9 },
  divider: { borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.045)' },
  pressed: { opacity: 0.55 },
  groupLine: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  row: { flexDirection: 'row' },
  headCell: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  valueCell: { justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  highlight: { position: 'absolute', left: 3, top: 0, borderRadius: 18, backgroundColor: 'rgba(61, 220, 151, 0.09)', borderWidth: 1, borderColor: 'rgba(61, 220, 151, 0.16)' },
  bestDot: { position: 'absolute', bottom: 9, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.green },
  fadeRight: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 28 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10, paddingLeft: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 12, paddingTop: 10, paddingBottom: 11, paddingLeft: 12, paddingRight: 14, borderRadius: 18, backgroundColor: colors.s2 },
});
