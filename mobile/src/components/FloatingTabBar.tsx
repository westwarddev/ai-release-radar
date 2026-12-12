// Schwebende Pill-Navigation – das Erkennungszeichen von „Soft Layers“
import type { Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isNew, useRadar } from '@/data/radar';
import { colors, layout, shadows } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { T } from './ui';

// expo-router bringt React Navigation mit; die Typen der Tab-Leiste leiten wir von <Tabs> ab.
type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Start', icon: 'home' },
  releases: { label: 'Releases', icon: 'list' },
  kategorien: { label: 'Kategorien', icon: 'grid' },
  einstellungen: { label: 'Einstellungen', icon: 'sliders' },
};

// Weicher Übergang über der Navigation: so hoch reicht der Verlauf über die Oberkante der Pille.
const SCRIM_FADE = 28;

/**
 * Platz, den Inhalte unten freihalten müssen: Navigation + Verlauf + Luft.
 * So endet die letzte Karte beim Ganz-nach-unten-Scrollen sichtbar über dem Verlauf.
 */
export function useDockSpace(): number {
  const insets = useSafeAreaInsets();
  return insets.bottom + layout.dockGap + layout.dockHeight + SCRIM_FADE + 16;
}

export function FloatingTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { releases } = useRadar();
  const hasNew = releases.some((r) => isNew(r));
  const scrimHeight = insets.bottom + layout.dockGap + layout.dockHeight + SCRIM_FADE;

  return (
    <View pointerEvents="box-none" style={styles.wrap}>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(14, 16, 18, 0)', 'rgba(14, 16, 18, 0.94)', colors.bg]}
        locations={[0, SCRIM_FADE / scrimHeight, 1]}
        style={[styles.scrim, { height: scrimHeight }]}
      />
      <View style={[styles.dock, { marginBottom: insets.bottom + layout.dockGap }]}>
        {state.routes.map((route, index) => {
          const meta = TABS[route.name];
          if (!meta) return null;
          const focused = state.index === index;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta.label}
              style={[styles.item, focused && styles.itemOn]}
            >
              <Icon name={meta.icon} size={20} color={focused ? colors.bg : colors.t2} />
              {focused ? <T size={14.5} weight="extrabold" ls={-0.15} color={colors.bg}>{meta.label}</T> : null}
              {!focused && route.name === 'releases' && hasNew ? <View style={styles.badge} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dock: {
    marginHorizontal: layout.screenPadding,
    height: layout.dockHeight,
    borderRadius: layout.dockHeight / 2,
    backgroundColor: colors.dock,
    boxShadow: shadows.dock,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
  item: { height: 48, minWidth: 56, borderRadius: 24, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  itemOn: { backgroundColor: colors.t1, paddingLeft: 16, paddingRight: 20 },
  badge: { position: 'absolute', top: 11, right: 15, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green, borderWidth: 2, borderColor: colors.dock },
});
