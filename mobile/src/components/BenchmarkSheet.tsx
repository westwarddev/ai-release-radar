// Detail-Karte zu einem Benchmark: was der Test misst (Claude Haiku) und alle Werte als Balken.
// Gleitet von unten herein, lässt sich nach unten wegziehen und blättert durch alle Tests.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BenchmarkTable } from '@/lib/api';
import { barFractions, bestIndex, hasAbout } from '@/lib/benchmarks';
import { colors } from '@/theme/tokens';
import { Icon } from './Icon';
import { T } from './ui';

export function BenchmarkSheet({ table, index, onClose, onIndex }: {
  table: BenchmarkTable;
  /** angezeigter Test (Zeile der Tabelle) – null = geschlossen */
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
}) {
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const [visible, setVisible] = useState(false);
  const [shown, setShown] = useState(0); // bleibt beim Schließen stehen, bis die Karte weg ist
  const [sheetH, setSheetH] = useState(screenH * 0.7);
  const progress = useRef(new Animated.Value(0)).current; // 0 = zu, 1 = offen
  const drag = useRef(new Animated.Value(0)).current;
  const open = index !== null;

  useEffect(() => {
    if (index !== null) setShown(index);
  }, [index]);

  useEffect(() => {
    if (open) {
      setVisible(true);
      drag.setValue(0);
      Animated.spring(progress, { toValue: 1, damping: 24, stiffness: 230, mass: 0.9, useNativeDriver: true }).start();
    } else {
      Animated.timing(progress, { toValue: 0, duration: 230, easing: Easing.in(Easing.cubic), useNativeDriver: true })
        .start(({ finished }) => finished && setVisible(false));
    }
  }, [open, drag, progress]);

  // Nach unten ziehen schließt die Karte
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 110 || g.vy > 0.9) onClose();
      else Animated.spring(drag, { toValue: 0, damping: 20, stiffness: 260, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
  }), [drag, onClose]);

  const row = table.rows[Math.min(shown, table.rows.length - 1)];
  if (!row) return null;
  const count = table.rows.length;
  const translateY = Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [sheetH + 40, 0] }), drag);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Schließen" />
      </Animated.View>

      <Animated.View
        {...pan.panHandlers}
        onLayout={(e: LayoutChangeEvent) => setSheetH(e.nativeEvent.layout.height)}
        style={[styles.sheet, { maxHeight: screenH * 0.88, paddingBottom: insets.bottom + 18, transform: [{ translateY }] }]}
      >
        <View style={styles.grab}>
          <View style={styles.handle} />
          <View style={styles.topRow}>
            <View style={styles.pager}>
              <PagerButton icon="chev-l" label="Vorheriger Test" disabled={shown <= 0} onPress={() => onIndex(shown - 1)} />
              <T size={12} weight="bold" color={colors.t3} style={styles.pagerText}>{shown + 1} / {count}</T>
              <PagerButton icon="chev-r" label="Nächster Test" disabled={shown >= count - 1} onPress={() => onIndex(shown + 1)} />
            </View>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Schließen"
              style={({ pressed }) => [styles.close, pressed && { opacity: 0.6 }]}>
              <Icon name="close" size={17} color={colors.t2} />
            </Pressable>
          </View>
        </View>

        <SwapIn key={shown}>
          {row.group ? (
            <View style={styles.groupPill}>
              <T size={11.5} weight="bold" color={colors.green} numberOfLines={1}>{row.group}</T>
            </View>
          ) : null}
          <T size={22} lh={28} weight="extrabold" ls={-0.4}>{row.name}</T>

          <T size={11.5} weight="bold" color={colors.t3} style={styles.label}>WAS MISST DER TEST?</T>
          {hasAbout(row) ? (
            <T size={15.5} lh={23} color={colors.summary}>{row.about}</T>
          ) : (
            <T size={14} lh={21} color={colors.t3}>
              Dazu gibt es keine gesicherte Erklärung – die Quelle beschreibt den Test nicht, und Claude Haiku kennt ihn nicht sicher.
            </T>
          )}

          <View style={styles.resultsHead}>
            <T size={11.5} weight="bold" color={colors.t3}>ERGEBNISSE</T>
            {row.lower_is_better ? (
              <View style={styles.lowerPill}>
                <T size={11} weight="semibold" color={colors.t2}>↓ kleiner ist besser</T>
              </View>
            ) : null}
          </View>
          <Results table={table} rowIndex={shown} />

          <View style={styles.note}>
            <Icon name="sparkle" size={13} color={colors.t3} />
            <T size={11.5} lh={16} color={colors.t3} style={{ flex: 1 }}>
              Erklärung von Claude Haiku · Werte aus der Originalmeldung · längerer Balken = besseres Ergebnis
            </T>
          </View>
        </SwapIn>
      </Animated.View>
    </Modal>
  );
}

function PagerButton({ icon, label, disabled, onPress }: { icon: 'chev-l' | 'chev-r'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => [styles.pagerBtn, disabled && { opacity: 0.3 }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={16} color={colors.t1} />
    </Pressable>
  );
}

/** Inhalt blendet beim Blättern weich ein */
function SwapIn({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

/** Ein Balken je Modell, wächst gestaffelt von links ein */
function Results({ table, rowIndex }: { table: BenchmarkTable; rowIndex: number }) {
  const row = table.rows[rowIndex];
  const fractions = barFractions(row);
  const best = bestIndex(row);
  const grow = useMemo(() => table.models.map(() => new Animated.Value(0)), [table.models]);

  useEffect(() => {
    grow.forEach((g) => g.setValue(0));
    Animated.stagger(70, grow.map((g) =>
      Animated.timing(g, { toValue: 1, duration: 700, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: false }))).start();
  }, [grow, rowIndex]);

  return (
    <View style={{ gap: 12 }}>
      {table.models.map((model, c) => {
        const value = row.values[c];
        const f = fractions[c];
        const isBest = best === c;
        const isNew = c === 0;
        const fill = isBest ? colors.green : isNew ? colors.t2 : colors.s4;
        return (
          <View key={model + c}>
            <View style={styles.resultHead}>
              <T size={13} weight={isNew ? 'extrabold' : 'semibold'} color={isNew ? colors.green : colors.t2} numberOfLines={1} style={{ flex: 1 }}>
                {model}
              </T>
              {isBest ? <View style={styles.bestDot} /> : null}
              <T size={15} weight="extrabold" ls={-0.2} color={value ? colors.t1 : colors.s4}>{value || '–'}</T>
            </View>
            <View style={styles.track}>
              {f !== null ? (
                <Animated.View style={[styles.fill, {
                  backgroundColor: fill,
                  width: grow[c].interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(3, f * 100)}%`] }),
                }]} />
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(4, 5, 6, 0.62)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: colors.s1, borderTopLeftRadius: 30, borderTopRightRadius: 30,
    paddingHorizontal: 22, borderTopWidth: 1, borderColor: 'rgba(255, 255, 255, 0.06)', userSelect: 'none',
  },
  grab: { paddingTop: 10, paddingBottom: 14 },
  handle: { alignSelf: 'center', width: 38, height: 4.5, borderRadius: 3, backgroundColor: colors.s4, marginBottom: 14 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  groupPill: { alignSelf: 'flex-start', maxWidth: '100%', height: 26, paddingHorizontal: 11, borderRadius: 13, justifyContent: 'center', backgroundColor: colors.greenDim, marginBottom: 10 },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pagerText: { minWidth: 38, textAlign: 'center' },
  pagerBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.s2 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.s3 },
  label: { marginTop: 18, marginBottom: 6, letterSpacing: 0.6 },
  resultsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 22, marginBottom: 12, minHeight: 24 },
  lowerPill: { height: 24, paddingHorizontal: 10, borderRadius: 12, justifyContent: 'center', backgroundColor: colors.s2 },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  bestDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
  track: { height: 9, borderRadius: 5, backgroundColor: colors.well, overflow: 'hidden' },
  fill: { height: 9, borderRadius: 5 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 20 },
});
