// Status-Pille des Radars (Start-Screen)
import { StyleSheet, View } from 'react-native';
import { useRadar } from '@/data/radar';
import { formatTime, nextMainScan } from '@/lib/format';
import { colors, shadows } from '@/theme/tokens';
import { T } from './ui';

export function useRadarStatusText() {
  const { health, lastScan, sources, failingSources } = useRadar();
  const scanTime = lastScan ? formatTime(new Date(lastScan.finished_at ?? lastScan.started_at)) : null;
  const sourceCount = sources.length;
  switch (health) {
    case 'ok':
      return { tone: 'green' as const, title: 'Radar aktiv', detail: `Scan ${scanTime} · ${sourceCount} Quellen` };
    case 'warning':
      return {
        tone: 'orange' as const,
        title: 'Radar aktiv – mit Hinweis',
        detail: failingSources.length > 0
          ? `${failingSources.length} ${failingSources.length === 1 ? 'Quelle' : 'Quellen'} nicht erreichbar`
          : `Letzter Scan ${scanTime} – Zeitplan verzögert`,
      };
    case 'error':
      return { tone: 'red' as const, title: 'Letzter Scan fehlgeschlagen', detail: `Versuch um ${scanTime}` };
    default:
      return { tone: 'muted' as const, title: 'Radar wird geladen', detail: 'Status wird abgefragt …' };
  }
}

const TONE = {
  green: { bg: colors.greenDim, dot: colors.green, ring: 'rgba(61, 220, 151, 0.2)' },
  orange: { bg: colors.orangeDim, dot: colors.orange, ring: 'rgba(245, 165, 36, 0.2)' },
  red: { bg: colors.redDim, dot: colors.red, ring: 'rgba(240, 82, 74, 0.2)' },
  muted: { bg: colors.s3, dot: colors.t3, ring: 'rgba(108, 116, 122, 0.25)' },
};

export function RadarStatusPill() {
  const status = useRadarStatusText();
  const tone = TONE[status.tone];
  return (
    <View style={styles.pill} accessibilityRole="summary">
      <View style={[styles.icon, { backgroundColor: tone.bg }]}>
        <View style={[styles.dot, { backgroundColor: tone.dot, boxShadow: `0 0 0 4px ${tone.ring}` }]} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={14.5} weight="bold" numberOfLines={1}>{status.title}</T>
        <T size={12} color={status.tone === 'orange' ? colors.orange : colors.t2} numberOfLines={1} style={{ marginTop: 1 }}>
          {status.detail}
        </T>
      </View>
      <View style={styles.next}>
        <T size={10.5} weight="bold" color={colors.t3} lh={13}>Nächster Scan</T>
        <T size={15} weight="extrabold" lh={19} ls={-0.15}>{formatTime(nextMainScan())}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { marginTop: 14, height: 62, borderRadius: 31, backgroundColor: colors.s1, boxShadow: shadows.s1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 12, paddingRight: 10 },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  next: { height: 44, borderRadius: 22, backgroundColor: colors.s2, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'flex-end' },
});
