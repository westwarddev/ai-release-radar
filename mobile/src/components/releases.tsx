// Darstellungen eines Releases: kompakte Zeile (Start) und Karte (Release-Liste)
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { isNew, releaseDate } from '@/data/radar';
import type { Release } from '@/lib/api';
import { categoryMeta, monogram } from '@/lib/catalog';
import { formatListTime, formatRelativeDay } from '@/lib/format';
import { colors, shadows } from '@/theme/tokens';
import { ImportanceDots, Mono, NewBadge, T } from './ui';

export function openRelease(id: string) {
  router.push({ pathname: '/release/[id]', params: { id } });
}

export function releaseName(r: Release): string {
  return r.product_name || r.title;
}

export function companyName(r: Release): string {
  return r.companies?.name ?? r.company_id;
}

export function ReleaseRow({ release }: { release: Release }) {
  return (
    <Pressable
      onPress={() => openRelease(release.id)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Mono text={monogram(release.company_id, companyName(release))} size={44} />
      <View style={styles.flex}>
        <T size={15} weight="bold" ls={-0.22} numberOfLines={1}>{releaseName(release)}</T>
        <T size={12.5} color={colors.t3} numberOfLines={1} style={{ marginTop: 2 }}>
          {companyName(release)} · {categoryMeta(release.category).label}
        </T>
      </View>
      <View style={styles.side}>
        <T size={12} weight="semibold" color={colors.t2}>{formatRelativeDay(releaseDate(release))}</T>
        <ImportanceDots value={release.importance} />
      </View>
    </Pressable>
  );
}

export function ReleaseCard({ release }: { release: Release }) {
  const fresh = isNew(release);
  return (
    <Pressable
      onPress={() => openRelease(release.id)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cardHead}>
        <Mono text={monogram(release.company_id, companyName(release))} size={40} />
        <View style={styles.flex}>
          <View style={styles.line}>
            <T size={16} weight="bold" ls={-0.32} numberOfLines={1} style={{ flexShrink: 1 }}>{releaseName(release)}</T>
            {fresh ? <NewBadge /> : null}
            <T size={12} weight="semibold" color={colors.t3} style={{ marginLeft: 'auto' }}>
              {formatListTime(releaseDate(release))}
            </T>
          </View>
          <View style={[styles.line, { marginTop: 3 }]}>
            <T size={12.5} color={colors.t3} numberOfLines={1} style={{ flexShrink: 1 }}>
              {companyName(release)} · {categoryMeta(release.category).label}
            </T>
            <View style={{ marginLeft: 'auto' }}><ImportanceDots value={release.importance} /></View>
          </View>
        </View>
      </View>
      <T size={13.5} lh={20} color={colors.t2} numberOfLines={2} style={{ marginTop: 10 }}>{release.summary}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 12, paddingRight: 16, borderRadius: 24, backgroundColor: colors.s1, boxShadow: shadows.s1 },
  side: { alignItems: 'flex-end', gap: 8 },
  card: { borderRadius: 26, backgroundColor: colors.s1, boxShadow: shadows.s1, paddingTop: 14, paddingBottom: 16, paddingLeft: 14, paddingRight: 16 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
