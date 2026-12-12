// 05 Einstellungen: Prüfplan, Benachrichtigungen und Status
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDockSpace } from '@/components/FloatingTabBar';
import { Icon } from '@/components/Icon';
import { useNextCheck, useRadarStatusText } from '@/components/RadarStatus';
import { UpdateCard } from '@/components/UpdateViews';
import { IconCircle, LargeTitle, Segmented, T, Toggle } from '@/components/ui';
import { useRadar } from '@/data/radar';
import { useSettings } from '@/data/settings';
import { CATEGORIES } from '@/lib/catalog';
import { formatUpcoming } from '@/lib/format';
import { describeSchedule } from '@/lib/schedule';
import { colors, shadows } from '@/theme/tokens';

export default function EinstellungenScreen() {
  const insets = useSafeAreaInsets();
  const dockSpace = useDockSpace();
  const { settings, pushNotice, setPushEnabled, setMinImportance, toggleCategory } = useSettings();
  const { sources, failingSources } = useRadar();
  const status = useRadarStatusText();
  const activeCategories = settings.categories.length;
  const next = useNextCheck();

  const statusPill = {
    green: { bg: colors.greenDim, fg: colors.green, label: 'Aktiv' },
    orange: { bg: colors.orangeDim, fg: colors.orange, label: 'Hinweis' },
    red: { bg: colors.redDim, fg: colors.red, label: 'Fehler' },
    muted: { bg: colors.s3, fg: colors.t2, label: 'Lädt' },
  }[status.tone];

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: dockSpace }}
    >
      <View style={{ height: 52, justifyContent: 'center' }}><LargeTitle>Einstellungen</LargeTitle></View>

      <T size={13} weight="bold" color={colors.t3} style={styles.groupLabel}>Prüfplan</T>

      <Pressable
        onPress={() => router.push('/pruefplan')}
        accessibilityRole="button"
        accessibilityLabel={`Prüfplan: ${describeSchedule(settings.schedule)}. Ändern`}
        style={({ pressed }) => [styles.card, styles.planCard, pressed && { transform: [{ scale: 0.985 }], opacity: 0.92 }]}
      >
        <View style={styles.row}>
          <IconCircle icon="clock" tone="green" />
          <View style={styles.text}>
            <T size={15} weight="bold" ls={-0.15}>Wann geprüft wird</T>
            <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }} numberOfLines={1}>{describeSchedule(settings.schedule)}</T>
          </View>
          <View style={styles.nextChip}>
            <T size={12} weight="extrabold" color={colors.green}>{formatUpcoming(next)}</T>
          </View>
          <Icon name="chev-r" size={18} color={colors.t3} />
        </View>
      </Pressable>

      <T size={13} weight="bold" color={colors.t3} style={styles.groupLabel}>Benachrichtigungen</T>

      <View style={styles.card}>
        <View style={styles.row}>
          <IconCircle icon="bell" />
          <View style={styles.text}>
            <T size={15} weight="bold" ls={-0.15}>Push-Benachrichtigungen</T>
            <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }}>Bei wichtigen neuen Releases</T>
          </View>
          <Toggle value={settings.pushEnabled} onChange={setPushEnabled} label="Push-Benachrichtigungen" />
        </View>
        {pushNotice && settings.pushEnabled ? (
          <View style={styles.notice}>
            <T size={12} lh={17} color={colors.t2} style={{ flex: 1 }}>{pushNotice}</T>
          </View>
        ) : null}
      </View>

      <View style={[styles.card, { marginTop: 8 }]}>
        <View style={styles.row}>
          <IconCircle icon="filter" />
          <View style={styles.text}>
            <T size={15} weight="bold" ls={-0.15}>Mindest-Wichtigkeit</T>
            <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }}>Nur ab dieser Stufe benachrichtigen</T>
          </View>
        </View>
        <Segmented
          value={settings.minImportance}
          onChange={setMinImportance}
          options={[{ value: 3, label: 'ab 3' }, { value: 4, label: 'ab 4' }, { value: 5, label: 'nur 5' }]}
        />
      </View>

      <View style={[styles.card, { marginTop: 8 }]}>
        <View style={styles.row}>
          <IconCircle icon="grid" />
          <View style={styles.text}>
            <T size={15} weight="bold" ls={-0.15}>Kategorien</T>
            <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }}>
              {activeCategories} von {CATEGORIES.length} Bereichen aktiv
            </T>
          </View>
        </View>
        <View style={styles.chips}>
          {CATEGORIES.map((c) => {
            const on = settings.categories.includes(c.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => toggleCategory(c.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                style={[styles.cchip, on ? styles.cchipOn : styles.cchipOff]}
              >
                {on ? <Icon name="check" size={14} color={colors.green} strokeWidth={2.4} /> : null}
                <T size={13} weight="semibold" color={on ? colors.t1 : colors.t3}>{c.label}</T>
              </Pressable>
            );
          })}
        </View>
      </View>

      <T size={13} weight="bold" color={colors.t3} style={styles.groupLabel}>Status</T>

      <View style={styles.card}>
        <View style={styles.row}>
          <IconCircle icon="radar" tone={status.tone === 'muted' ? 'neutral' : status.tone} />
          <View style={styles.text}>
            <T size={15} weight="bold" ls={-0.15}>Status</T>
            <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }}>{status.detail}</T>
          </View>
          <View style={[styles.statPill, { backgroundColor: statusPill.bg }]}>
            <View style={[styles.statDot, { backgroundColor: statusPill.fg }]} />
            <T size={12.5} weight="bold" color={statusPill.fg}>{statusPill.label}</T>
          </View>
        </View>
        <View style={[styles.row, styles.divided]}>
          <IconCircle icon="shield" />
          <View style={styles.text}>
            <T size={15} weight="bold" ls={-0.15}>Quellen</T>
            <T size={12.5} lh={17} color={failingSources.length ? colors.orange : colors.t3} style={{ marginTop: 1 }}>
              {sources.length} offizielle Blogs und Feeds{failingSources.length ? ` · ${failingSources.length} nicht erreichbar` : ''}
            </T>
          </View>
        </View>
      </View>

      <T size={13} weight="bold" color={colors.t3} style={styles.groupLabel}>App</T>
      <UpdateCard />

      <T size={12} lh={18} color={colors.t3} style={styles.footer}>
        Novum {Constants.expoConfig?.version ?? ''} · Nur offizielle Meldungen mit Originalquelle und Datum.
        Zusammenfassungen und Benchmarks von Claude Haiku.
      </T>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  groupLabel: { marginTop: 20, marginBottom: 10, marginHorizontal: 6 },
  card: { borderRadius: 26, backgroundColor: colors.s1, boxShadow: shadows.s1, paddingVertical: 14, paddingLeft: 14, paddingRight: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divided: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.045)' },
  text: { flex: 1, minWidth: 0 },
  notice: { flexDirection: 'row', gap: 8, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, backgroundColor: colors.s2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  cchip: { height: 36, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 6 },
  cchipOn: { backgroundColor: colors.greenDim, paddingLeft: 11, paddingRight: 14 },
  cchipOff: { backgroundColor: colors.well, boxShadow: shadows.sunk, paddingHorizontal: 15 },
  statPill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 28, paddingLeft: 10, paddingRight: 12, borderRadius: 14 },
  statDot: { width: 7, height: 7, borderRadius: 4 },
  footer: { marginTop: 22, marginHorizontal: 6, textAlign: 'center' },
  planCard: { paddingVertical: 16 },
  nextChip: { height: 26, paddingHorizontal: 10, borderRadius: 13, backgroundColor: colors.greenDim, justifyContent: 'center' },
});
