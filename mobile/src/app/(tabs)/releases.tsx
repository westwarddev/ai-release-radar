// 02 Releases: nach Datum gruppiert, mit Suche und Kategorie-Filter
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDockSpace } from '@/components/FloatingTabBar';
import { Icon } from '@/components/Icon';
import { companyName, ReleaseCard, releaseName } from '@/components/releases';
import { LargeTitle, RoundButton, SkeletonCard, StateCard, T } from '@/components/ui';
import { releaseDate, useRadar } from '@/data/radar';
import type { Release } from '@/lib/api';
import { CATEGORIES, categoryMeta, type Category } from '@/lib/catalog';
import { groupLabel } from '@/lib/format';
import { colors, fonts, shadows } from '@/theme/tokens';

type Filter = 'all' | Category;

export default function ReleasesScreen() {
  const insets = useSafeAreaInsets();
  const dockSpace = useDockSpace();
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const { status, releases, error, refreshing, refresh } = useRadar();

  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [onlyImportant, setOnlyImportant] = useState(false);

  // Sprung aus Start/Kategorien: Filter bzw. Suche übernehmen
  useEffect(() => {
    if (params.category && CATEGORIES.some((c) => c.id === params.category)) setFilter(params.category as Category);
  }, [params.category]);
  useEffect(() => {
    if (params.q !== undefined) {
      setQuery(params.q);
      setFilter('all');
    }
  }, [params.q]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matching = releases.filter((r) =>
      (filter === 'all' || r.category === filter) &&
      (!onlyImportant || r.importance >= 4) &&
      (!q || [releaseName(r), r.title, companyName(r), categoryMeta(r.category).label].some((t) => t.toLowerCase().includes(q))),
    );
    const groups = new Map<string, Release[]>();
    for (const r of matching) {
      const label = groupLabel(releaseDate(r));
      groups.set(label, [...(groups.get(label) ?? []), r]);
    }
    return [...groups.entries()].map(([title, data]) => ({ title, data }));
  }, [releases, filter, query, onlyImportant]);

  const filtersActive = filter !== 'all' || query.trim() !== '' || onlyImportant;
  const resetFilters = () => { setFilter('all'); setQuery(''); setOnlyImportant(false); };

  const header = (
    <View>
      <View style={styles.titleRow}>
        <LargeTitle>Releases</LargeTitle>
        <RoundButton
          icon="filter"
          label={onlyImportant ? 'Alle Wichtigkeiten zeigen' : 'Nur wichtige Releases zeigen'}
          active={onlyImportant}
          onPress={() => setOnlyImportant((v) => !v)}
        />
      </View>
      <View style={styles.search}>
        <Icon name="search" size={18} color={colors.t3} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Modell oder Firma suchen"
          placeholderTextColor={colors.t3}
          selectionColor={colors.green}
          style={styles.input}
          returnKeyType="search"
          autoCorrect={false}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Suche leeren">
            <Icon name="close" size={16} color={colors.t2} />
          </Pressable>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        <FilterChip label="Alle" active={filter === 'all'} onPress={() => setFilter('all')} />
        {CATEGORIES.map((c) => (
          <FilterChip key={c.id} label={c.label} icon={c.icon} active={filter === c.id} onPress={() => setFilter(c.id)} />
        ))}
      </ScrollView>
      {onlyImportant ? <T size={12.5} weight="semibold" color={colors.t3} style={{ marginHorizontal: 4, marginBottom: 4 }}>Nur Releases ab Wichtigkeit 4</T> : null}
    </View>
  );

  let empty = null;
  if (status === 'loading') empty = <View style={{ gap: 8, marginTop: 8 }}><SkeletonCard /><SkeletonCard /><SkeletonCard /></View>;
  else if (status === 'error') empty = <StateCard tone="error" icon="wifi-off" title="Keine Verbindung" text={error ?? 'Releases konnten nicht geladen werden.'} actionLabel="Erneut versuchen" onAction={refresh} />;
  else if (filtersActive) empty = <StateCard tone="calm" icon="search" title="Keine Treffer" text="Mit diesen Filtern gibt es keine Releases." actionLabel="Zurücksetzen" onAction={resetFilters} />;
  else empty = <StateCard tone="calm" icon="radar" title="Alles ruhig" text="Noch keine Releases erkannt. Das Radar prüft regelmäßig alle Quellen." />;

  return (
    <SectionList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: dockSpace }}
      sections={sections}
      keyExtractor={(r) => r.id}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      renderSectionHeader={({ section }) => (
        <View style={styles.group}>
          <T size={14} weight="extrabold" ls={-0.14}>{section.title}</T>
          <View style={styles.count}><T size={11.5} weight="bold" color={colors.t2}>{section.data.length}</T></View>
        </View>
      )}
      renderItem={({ item }) => <ReleaseCard release={item} />}
      ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} colors={[colors.green]} progressBackgroundColor={colors.s2} />}
    />
  );
}

function FilterChip({ label, icon, active, onPress }: { label: string; icon?: Parameters<typeof Icon>[0]['name']; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.fchip, active && styles.fchipOn]}
    >
      {icon && !active ? <Icon name={icon} size={16} color={colors.t2} /> : null}
      <T size={13.5} weight={active ? 'extrabold' : 'semibold'} color={active ? colors.bg : colors.t2}>{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  search: { marginTop: 12, height: 52, borderRadius: 26, backgroundColor: colors.s1, boxShadow: shadows.s1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  input: { flex: 1, height: 52, color: colors.t1, fontFamily: fonts.medium, fontSize: 14.5, padding: 0 },
  chipsScroll: { marginHorizontal: -20, marginTop: 10 },
  chips: { gap: 8, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 10 },
  fchip: { height: 40, borderRadius: 20, backgroundColor: colors.s1, boxShadow: shadows.s1, flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 13, paddingRight: 16 },
  fchipOn: { backgroundColor: colors.t1, paddingHorizontal: 19 },
  group: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, marginBottom: 10, marginHorizontal: 4 },
  count: { height: 20, minWidth: 20, paddingHorizontal: 6, borderRadius: 10, backgroundColor: colors.s2, alignItems: 'center', justifyContent: 'center' },
});
