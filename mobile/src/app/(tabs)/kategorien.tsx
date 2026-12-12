// 04 Kategorien: sechs Bereiche und die beobachteten Unternehmen
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDockSpace } from '@/components/FloatingTabBar';
import { Icon } from '@/components/Icon';
import { releaseName } from '@/components/releases';
import { LargeTitle, Mono, NewBadge, SectionHeader, StateCard, T } from '@/components/ui';
import { isNew, releaseDate, useRadar } from '@/data/radar';
import { CATEGORIES, monogram } from '@/lib/catalog';
import { colors, shadows } from '@/theme/tokens';

const WINDOW_DAYS = 14;

export default function KategorienScreen() {
  const insets = useSafeAreaInsets();
  const dockSpace = useDockSpace();
  const { status, releases, companies, sources, error, refreshing, refresh } = useRadar();

  const since = Date.now() - WINDOW_DAYS * 86_400_000;
  const recent = releases.filter((r) => releaseDate(r).getTime() >= since);

  const companyRows = companies
    .map((c) => ({
      ...c,
      hasSource: sources.some((s) => s.company_id === c.id),
      count: recent.filter((r) => r.company_id === c.id).length,
    }))
    .sort((a, b) => Number(b.hasSource) - Number(a.hasSource) || b.count - a.count || a.name.localeCompare(b.name));
  const activeCount = companyRows.filter((c) => c.hasSource).length;

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: dockSpace }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} colors={[colors.green]} progressBackgroundColor={colors.s2} />}
    >
      <View style={{ height: 52, justifyContent: 'center' }}><LargeTitle>Kategorien</LargeTitle></View>
      <T size={13.5} color={colors.t3} style={{ marginTop: 4 }}>Releases der letzten {WINDOW_DAYS} Tage</T>

      {status === 'error' ? (
        <StateCard style={{ marginTop: 16 }} tone="error" icon="wifi-off" title="Keine Verbindung" text={error ?? undefined} actionLabel="Erneut versuchen" onAction={refresh} />
      ) : null}

      <View style={styles.tiles}>
        {CATEGORIES.map((c) => {
          const items = recent.filter((r) => r.category === c.id);
          const empty = items.length === 0;
          const fresh = items.some((r) => isNew(r));
          return (
            <Pressable
              key={c.id}
              onPress={() => router.navigate({ pathname: '/releases', params: { category: c.id } })}
              accessibilityRole="button"
              accessibilityLabel={`${c.label}: ${items.length} Releases`}
              style={({ pressed }) => [styles.tile, empty && styles.tileEmpty, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.tileTop}>
                <View style={[styles.tileIcon, empty && { backgroundColor: colors.s1 }]}>
                  <Icon name={c.icon} size={22} color={empty ? colors.t3 : colors.t1} />
                </View>
                <T size={24} weight="extrabold" ls={-0.72} lh={28} color={empty ? colors.t3 : colors.t1} style={{ marginTop: 4 }}>
                  {status === 'loading' ? '–' : items.length}
                </T>
              </View>
              <View style={styles.tileName}>
                <T size={15.5} weight="bold" ls={-0.23} color={empty ? colors.t2 : colors.t1}>{c.label}</T>
                {fresh ? <NewBadge /> : null}
              </View>
              <T size={12.5} color={colors.t3} numberOfLines={1} style={{ marginTop: 2 }}>
                {empty ? 'Alles ruhig' : releaseName(items[0])}
              </T>
            </Pressable>
          );
        })}
      </View>

      <SectionHeader title="Unternehmen" action={`${activeCount} aktiv`} />
      <View style={styles.companies}>
        {companyRows.map((c) => (
          <Pressable
            key={c.id}
            disabled={!c.hasSource}
            onPress={() => router.navigate({ pathname: '/releases', params: { q: c.name } })}
            accessibilityRole="button"
            style={({ pressed }) => [styles.company, !c.hasSource && styles.companyDim, pressed && { opacity: 0.85 }]}
          >
            <Mono text={monogram(c.id, c.name)} size={36} dim={!c.hasSource} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={13} weight="bold" lh={17} ls={-0.13} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}
                color={c.hasSource ? colors.t1 : colors.t2}>{c.name}</T>
              <T size={11.5} lh={15} color={colors.t3} numberOfLines={1}>
                {!c.hasSource ? 'Noch keine offizielle Quelle' : c.count === 0 ? 'Keine neuen' : `${c.count} ${c.count === 1 ? 'Release' : 'Releases'}`}
              </T>
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  tile: { width: '48.5%', flexGrow: 1, height: 120, borderRadius: 28, backgroundColor: colors.s1, boxShadow: shadows.s1, paddingTop: 14, paddingBottom: 14, paddingLeft: 14, paddingRight: 16 },
  tileEmpty: { backgroundColor: colors.sunk, boxShadow: shadows.sunk },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  tileIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.s3, alignItems: 'center', justifyContent: 'center' },
  tileName: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8 },
  companies: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  company: { width: '48.5%', flexGrow: 1, height: 48, borderRadius: 24, backgroundColor: colors.s1, boxShadow: shadows.s1, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 6, paddingRight: 12 },
  companyDim: { width: '100%', backgroundColor: colors.sunk, boxShadow: shadows.sunk },
});
