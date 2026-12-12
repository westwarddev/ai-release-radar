// 01 Start: Radar-Status, wichtigste Veröffentlichung, Kategorien, Neueste
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G } from 'react-native-svg';
import { useDockSpace } from '@/components/FloatingTabBar';
import { Icon, RadarLogo } from '@/components/Icon';
import { RadarStatusPill } from '@/components/RadarStatus';
import { companyName, openRelease, ReleaseRow, releaseName } from '@/components/releases';
import { UpdateBanner } from '@/components/UpdateViews';
import { CategoryChip, ImportancePill, Mono, NewBadge, RoundButton, SectionHeader, SkeletonCard, StateCard, Surface, T } from '@/components/ui';
import { isNew, releaseDate, useRadar } from '@/data/radar';
import { useSettings } from '@/data/settings';
import type { Release } from '@/lib/api';
import { CATEGORIES, monogram, RELEASE_TYPE_LABEL } from '@/lib/catalog';
import { formatLongDay, formatRelativeDay, formatTime } from '@/lib/format';
import { colors, shadows } from '@/theme/tokens';

const WEEK_MS = 7 * 86_400_000;

function pickTopRelease(releases: Release[]): Release | undefined {
  const now = Date.now();
  const week = releases.filter((r) => now - releaseDate(r).getTime() < WEEK_MS);
  const pool = week.length > 0 ? week : releases;
  return [...pool].sort((a, b) => b.importance - a.importance || releaseDate(b).getTime() - releaseDate(a).getTime())[0];
}

export default function StartScreen() {
  const insets = useSafeAreaInsets();
  const dockSpace = useDockSpace();
  const { status, releases, error, refreshing, refresh } = useRadar();
  const { settings } = useSettings();

  const top = pickTopRelease(releases);
  const latest = releases.filter((r) => r.id !== top?.id).slice(0, 4);
  const newCategories = new Set(releases.filter((r) => isNew(r)).map((r) => r.category));

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: dockSpace }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} colors={[colors.green]} progressBackgroundColor={colors.s2} />}
    >
      <View style={styles.top}>
        <View style={styles.brand}>
          <View style={styles.logo}><RadarLogo size={26} /></View>
          <View>
            <T size={17} weight="extrabold" ls={-0.34}>Release Radar</T>
            <T size={12.5} weight="semibold" color={colors.t3} style={{ marginTop: 1 }}>{formatLongDay(new Date())}</T>
          </View>
        </View>
        <RoundButton icon="bell" label="Benachrichtigungen" badge={settings.pushEnabled} onPress={() => router.navigate('/einstellungen')} />
      </View>

      <RadarStatusPill />
      <UpdateBanner />

      {status === 'loading' ? (
        <View style={{ marginTop: 16, gap: 8 }}>
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : status === 'error' ? (
        <StateCard style={{ marginTop: 16 }} tone="error" icon="wifi-off" title="Keine Verbindung" text={error ?? 'Releases konnten nicht geladen werden.'} actionLabel="Erneut versuchen" onAction={refresh} />
      ) : top ? (
        <HeroCard release={top} />
      ) : (
        <StateCard style={{ marginTop: 16 }} tone="calm" icon="radar" title="Alles ruhig" text="Noch keine Releases erkannt. Das Radar prüft regelmäßig alle Quellen." />
      )}

      <View style={styles.shortcuts}>
        {CATEGORIES.filter((c) => c.id !== 'other').map((c) => (
          <Pressable
            key={c.id}
            onPress={() => router.navigate({ pathname: '/releases', params: { category: c.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Kategorie ${c.label}`}
            style={styles.shortcut}
          >
            <View style={styles.shortcutCircle}>
              <Icon name={c.icon} size={22} />
              {newCategories.has(c.id) ? <View style={styles.shortcutBadge} /> : null}
            </View>
            <T size={12} weight="semibold" color={colors.t2}>{c.label}</T>
          </Pressable>
        ))}
      </View>

      {latest.length > 0 ? (
        <>
          <SectionHeader title="Neueste" action="Alle" onAction={() => router.navigate('/releases')} />
          <View style={{ gap: 8 }}>
            {latest.map((r) => <ReleaseRow key={r.id} release={r} />)}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

function HeroCard({ release }: { release: Release }) {
  const { width } = useWindowDimensions();
  const date = releaseDate(release);
  const recent = Date.now() - date.getTime() < WEEK_MS;
  return (
    <Pressable onPress={() => openRelease(release.id)} accessibilityRole="button" style={({ pressed }) => [pressed && { opacity: 0.9 }]}>
      <Surface level={2} radius={32} style={styles.hero}>
        <Svg width={360} height={360} viewBox="0 0 360 360" style={styles.rings}>
          <G fill="none" stroke="rgba(255,255,255,0.055)" strokeWidth={1}>
            <Circle cx={180} cy={180} r={46} />
            <Circle cx={180} cy={180} r={82} />
            <Circle cx={180} cy={180} r={118} />
            <Circle cx={180} cy={180} r={154} />
          </G>
        </Svg>
        <View style={styles.heroTop}>
          <Mono text={monogram(release.company_id, companyName(release))} size={44} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={14.5} weight="bold" numberOfLines={1}>{companyName(release)}</T>
            <T size={12.5} color={colors.t2} numberOfLines={1} style={{ marginTop: 1 }}>
              {RELEASE_TYPE_LABEL[release.release_type]} · {formatRelativeDay(date)}, {formatTime(date)}
            </T>
          </View>
          {isNew(release) ? <NewBadge /> : null}
        </View>
        <T size={12.5} weight="bold" color={colors.t3} style={{ marginTop: 20 }}>
          {recent ? 'Wichtigste Veröffentlichung' : 'Zuletzt erkannt'}
        </T>
        <T size={32} lh={38} weight="extrabold" ls={-1.28} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ marginTop: 2 }}>
          {releaseName(release)}
        </T>
        <T size={14} lh={21} color={colors.t2} numberOfLines={2} style={{ marginTop: 6 }}>{release.summary}</T>
        <View style={styles.heroFoot}>
          <CategoryChip category={release.category} />
          {/* Auf schmalen Handys nur die Punkte, damit der Pfeil-Knopf Platz hat */}
          <ImportancePill value={release.importance} compact={width < 390} />
          <View style={styles.go}><Icon name="arrow-ur" size={18} color={colors.bg} strokeWidth={2.2} /></View>
        </View>
      </Surface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.s1, boxShadow: shadows.s1, alignItems: 'center', justifyContent: 'center' },
  hero: { marginTop: 16, padding: 22, overflow: 'hidden' },
  rings: { position: 'absolute', right: -135, bottom: -135 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 },
  go: { marginLeft: 'auto', width: 46, height: 46, borderRadius: 23, backgroundColor: colors.t1, alignItems: 'center', justifyContent: 'center', boxShadow: shadows.button },
  shortcuts: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22, paddingHorizontal: 1 },
  shortcut: { alignItems: 'center', gap: 8, width: 64 },
  shortcutCircle: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.s1, boxShadow: shadows.s1, alignItems: 'center', justifyContent: 'center' },
  shortcutBadge: { position: 'absolute', top: 2, right: 2, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.green, borderWidth: 3, borderColor: colors.bg },
});
