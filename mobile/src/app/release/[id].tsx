// 03 Detail: Einordnung, Benchmarks (oder Zusammenfassung) und direkter Weg zur Originalquelle
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BenchmarkCard } from '@/components/BenchmarkTable';
import { Icon } from '@/components/Icon';
import { companyName, releaseName } from '@/components/releases';
import { ImportanceDots, Mono, NewBadge, PrimaryButton, RoundButton, SkeletonCard, StateCard, Surface, T } from '@/components/ui';
import { isNew, useRadar } from '@/data/radar';
import { categoryMeta, importanceLabel, monogram, RELEASE_TYPE_LABEL } from '@/lib/catalog';
import { formatFullDate, formatTime, hostOf, prettyUrl } from '@/lib/format';
import { colors, shadows } from '@/theme/tokens';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

function openSource(url: string) {
  WebBrowser.openBrowserAsync(url, { toolbarColor: colors.bg, controlsColor: colors.green }).catch(() => {});
}

export default function ReleaseDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status, releases, refresh } = useRadar();
  const release = releases.find((r) => r.id === id);

  const bar = (
    <View style={styles.bar}>
      <RoundButton icon="chev-l" label="Zurück" onPress={goBack} />
      <T size={14} weight="bold" color={colors.t2}>Release</T>
      {release ? (
        <RoundButton
          icon="share"
          label="Teilen"
          onPress={() => Share.share({ message: `${companyName(release)}: ${releaseName(release)}\n${release.source_url}` }).catch(() => {})}
        />
      ) : <View style={{ width: 44 }} />}
    </View>
  );

  if (!release) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
        {bar}
        {status === 'loading' ? (
          <View style={{ marginTop: 8 }}><SkeletonCard /></View>
        ) : (
          <StateCard style={{ marginTop: 8 }} tone="warning" icon="alert" title="Release nicht gefunden"
            text="Es wurde vielleicht entfernt oder ist noch nicht geladen." actionLabel="Neu laden" onAction={refresh} />
        )}
      </View>
    );
  }

  const meta = categoryMeta(release.category);
  const published = release.published_at ? new Date(release.published_at) : null;
  const detected = new Date(release.detected_at);
  const ctaSpace = insets.bottom + 26 + 58 + 24;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: ctaSpace }}>
        {bar}

        <Surface radius={32} style={styles.head}>
          <View style={styles.headTop}>
            <Mono text={monogram(release.company_id, companyName(release))} size={48} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={15} weight="bold">{companyName(release)}</T>
              <View style={styles.official}>
                <Icon name="shield" size={14} color={colors.t3} />
                <T size={12.5} color={colors.t3} numberOfLines={1}>Offizielle Quelle · {hostOf(release.source_url)}</T>
              </View>
            </View>
            {isNew(release) ? <View style={{ alignSelf: 'flex-start', marginTop: 4 }}><NewBadge /></View> : null}
          </View>

          <T size={34} lh={40} weight="extrabold" ls={-1.36} style={{ marginTop: 14 }} adjustsFontSizeToFit numberOfLines={2} minimumFontScale={0.75}>
            {releaseName(release)}
          </T>
          {release.product_name && release.product_name !== release.title ? (
            <T size={13.5} color={colors.t3} style={{ marginTop: 3 }}>„{release.title}“</T>
          ) : null}

          <View style={styles.facts}>
            <Fact label="Kategorie" icon={meta.icon} value={meta.label} />
            <Fact label="Art" icon="sparkle" value={RELEASE_TYPE_LABEL[release.release_type]} />
            <View style={styles.fact}>
              <T size={11.5} weight="semibold" color={colors.t3}>Wichtigkeit · {release.importance}/5</T>
              <View style={styles.factValue}>
                <ImportanceDots value={release.importance} />
                <T size={13.5} weight="bold">{importanceLabel(release.importance)}</T>
              </View>
            </View>
            <View style={styles.fact}>
              <T size={11.5} weight="semibold" color={colors.t3}>{published ? 'Veröffentlicht' : 'Erkannt'}</T>
              <T size={13.5} weight="bold" style={{ marginTop: 5 }}>
                {formatFullDate(published ?? detected)} · {formatTime(published ?? detected)}
              </T>
            </View>
          </View>
        </Surface>

        {release.benchmarks && release.benchmarks.rows.length > 0 ? (
          <BenchmarkCard table={release.benchmarks} />
        ) : (
        <Surface radius={28} style={styles.summary}>
          <T size={14} weight="extrabold" ls={-0.14}>Zusammenfassung</T>
          <T size={14} lh={22} color={colors.summary} style={{ marginTop: 6 }}>{release.summary}</T>
          <View style={styles.note}>
            <Icon name="sparkle" size={14} color={colors.t1} />
            <T size={12} lh={17} color={colors.t2} style={{ flex: 1 }}>
              Zusammengefasst von Claude Haiku – ausschließlich mit Fakten aus der Originalmeldung.
            </T>
          </View>
        </Surface>
        )}

        <Pressable onPress={() => openSource(release.source_url)} accessibilityRole="link" style={({ pressed }) => [styles.source, pressed && { opacity: 0.85 }]}>
          <View style={styles.linkIcon}><Icon name="link" size={16} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={11} weight="bold" lh={14} color={colors.t3}>Originalquelle · erkannt {formatFullDate(detected)}, {formatTime(detected)}</T>
            <T size={12.5} weight="semibold" lh={17} numberOfLines={1}>{prettyUrl(release.source_url)}</T>
          </View>
          <Icon name="external" size={16} color={colors.t2} />
        </Pressable>
      </ScrollView>

      <LinearGradient
        pointerEvents="none"
        colors={['rgba(14, 16, 18, 0)', colors.bg]}
        locations={[0, 0.45]}
        style={[styles.ctaScrim, { height: ctaSpace + 20 }]}
      />
      <PrimaryButton
        label="Originalmeldung öffnen"
        icon="external"
        onPress={() => openSource(release.source_url)}
        style={[styles.cta, { bottom: insets.bottom + 26 }]}
      />
    </View>
  );
}

function Fact({ label, icon, value }: { label: string; icon: Parameters<typeof Icon>[0]['name']; value: string }) {
  return (
    <View style={styles.fact}>
      <T size={11.5} weight="semibold" color={colors.t3}>{label}</T>
      <View style={styles.factValue}>
        <Icon name={icon} size={16} />
        <T size={13.5} weight="bold" numberOfLines={1}>{value}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  head: { marginTop: 8, padding: 18 },
  headTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  official: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  fact: { width: '48%', flexGrow: 1, backgroundColor: colors.s2, borderRadius: 20, paddingTop: 10, paddingBottom: 11, paddingLeft: 14, paddingRight: 12 },
  factValue: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 },
  summary: { marginTop: 10, paddingTop: 16, paddingBottom: 12, paddingLeft: 18, paddingRight: 16 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 12, paddingTop: 10, paddingBottom: 11, paddingLeft: 12, paddingRight: 14, borderRadius: 18, backgroundColor: colors.s2 },
  source: { marginTop: 10, height: 58, borderRadius: 29, backgroundColor: colors.s1, boxShadow: shadows.s1, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 9, paddingRight: 18 },
  linkIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.s3, alignItems: 'center', justifyContent: 'center' },
  ctaScrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  cta: { position: 'absolute', left: 20, right: 20 },
});
