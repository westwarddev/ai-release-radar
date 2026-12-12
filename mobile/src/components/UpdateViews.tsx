// Darstellung der Update-Suche: Karte in den Einstellungen und Hinweis auf „Start“
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useUpdates } from '@/data/updates';
import { formatMegabytes } from '@/lib/updates';
import { colors, shadows } from '@/theme/tokens';
import { Icon } from './Icon';
import { GhostButton, IconCircle, PrimaryButton, T } from './ui';

export function UpdateCard() {
  const { status, currentVersion, unsupportedReason, check, install } = useUpdates();
  const busy = status.kind === 'checking' || status.kind === 'downloading';

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <IconCircle icon="refresh" tone={status.kind === 'available' ? 'green' : 'neutral'} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={15} weight="bold" ls={-0.15}>App-Version</T>
          <T size={12.5} lh={17} color={colors.t3} style={{ marginTop: 1 }}>Version {currentVersion}</T>
        </View>
        {unsupportedReason ? null : busy ? (
          <ActivityIndicator color={colors.green} />
        ) : (
          <GhostButton label="Prüfen" icon="refresh" onPress={check} />
        )}
      </View>

      {unsupportedReason ? (
        <T size={12} lh={17} color={colors.t3} style={styles.below}>{unsupportedReason}</T>
      ) : status.kind === 'checking' ? (
        <T size={12.5} color={colors.t2} style={styles.below}>Suche nach Updates …</T>
      ) : status.kind === 'current' ? (
        <View style={[styles.below, styles.inline]}>
          <Icon name="check" size={16} color={colors.green} strokeWidth={2.4} />
          <T size={12.5} weight="semibold" color={colors.t2}>Du hast die neueste Version.</T>
        </View>
      ) : status.kind === 'available' ? (
        <View style={styles.box}>
          <T size={14.5} weight="bold">Version {status.release.version} ist verfügbar</T>
          {status.release.notes ? (
            <T size={12.5} lh={18} color={colors.t2} numberOfLines={5} style={{ marginTop: 4 }}>{status.release.notes}</T>
          ) : null}
          <PrimaryButton
            label={`Update installieren · ${formatMegabytes(status.release.apkSize)}`}
            icon="arrow-ur"
            onPress={install}
            style={{ marginTop: 12, height: 50, borderRadius: 25 }}
          />
        </View>
      ) : status.kind === 'downloading' ? (
        <View style={styles.box}>
          <T size={13} weight="semibold" color={colors.t2}>
            Version {status.release.version} wird geladen{status.progress !== null ? ` … ${Math.round(status.progress * 100)} %` : ' …'}
          </T>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round((status.progress ?? 0.05) * 100)}%` }]} />
          </View>
        </View>
      ) : status.kind === 'installing' ? (
        <View style={styles.box}>
          <T size={13} lh={19} color={colors.t2}>
            Die Installation wurde geöffnet. Beim ersten Update fragt Android, ob „Release Radar“ Apps installieren darf –
            bitte erlauben und danach „Installieren“ antippen.
          </T>
          <View style={{ marginTop: 10, alignSelf: 'flex-start' }}>
            <GhostButton label="Installation erneut öffnen" icon="refresh" onPress={install} />
          </View>
        </View>
      ) : status.kind === 'error' ? (
        <View style={[styles.below, styles.inline]}>
          <Icon name="alert" size={16} color={colors.orange} />
          <T size={12.5} color={colors.orange} style={{ flex: 1 }}>{status.message}</T>
        </View>
      ) : null}
    </View>
  );
}

/** Kurzer Hinweis auf dem Start-Screen, sobald eine neue Version bereitsteht */
export function UpdateBanner() {
  const { status } = useUpdates();
  if (status.kind !== 'available' && status.kind !== 'downloading') return null;
  return (
    <Pressable
      onPress={() => router.navigate('/einstellungen')}
      accessibilityRole="button"
      style={({ pressed }) => [styles.banner, pressed && { opacity: 0.85 }]}
    >
      <IconCircle icon="refresh" tone="green" size={38} iconSize={17} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={14.5} weight="bold">Update verfügbar</T>
        <T size={12} color={colors.t2} numberOfLines={1} style={{ marginTop: 1 }}>
          Version {status.release.version} – in den Einstellungen installieren
        </T>
      </View>
      <Icon name="chev-r" size={18} color={colors.t2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, backgroundColor: colors.s1, boxShadow: shadows.s1, paddingVertical: 14, paddingLeft: 14, paddingRight: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  below: { marginTop: 12, marginLeft: 2 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  box: { marginTop: 12, padding: 14, borderRadius: 20, backgroundColor: colors.s2 },
  track: { marginTop: 10, height: 8, borderRadius: 4, backgroundColor: colors.well, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.green },
  banner: { marginTop: 10, height: 62, borderRadius: 31, backgroundColor: colors.greenDim, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 12, paddingRight: 16 },
});
