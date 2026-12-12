// Grundbausteine im Stil „Soft Layers“
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { colors, fonts, shadows } from '@/theme/tokens';
import { Icon, type IconName } from './Icon';
import { categoryMeta, importanceLabel } from '@/lib/catalog';

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

type Weight = keyof typeof fonts;

export function T({ size = 14, weight = 'medium', color = colors.t1, lh, ls, style, ...rest }: TextProps & {
  size?: number;
  weight?: Weight;
  color?: string;
  lh?: number;
  ls?: number;
}) {
  return (
    <Text
      {...rest}
      style={[{ fontFamily: fonts[weight], fontSize: size, color, lineHeight: lh, letterSpacing: ls }, style]}
    />
  );
}

export function LargeTitle({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <T size={30} lh={36} weight="extrabold" ls={-1.05} style={style}>{children}</T>;
}

// ---------------------------------------------------------------------------
// Flächen
// ---------------------------------------------------------------------------

export function Surface({ level = 1, radius = 26, style, children }: {
  level?: 1 | 2;
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  return (
    <View style={[{ backgroundColor: level === 1 ? colors.s1 : colors.s2, borderRadius: radius, boxShadow: level === 1 ? shadows.s1 : shadows.s2 }, style]}>
      {children}
    </View>
  );
}

export function IconCircle({ icon, size = 40, iconSize = 18, tone = 'neutral', style }: {
  icon: IconName;
  size?: number;
  iconSize?: number;
  tone?: 'neutral' | 'green' | 'orange' | 'red' | 'muted';
  style?: StyleProp<ViewStyle>;
}) {
  const bg = { neutral: colors.s3, green: colors.greenDim, orange: colors.orangeDim, red: colors.redDim, muted: colors.s1 }[tone];
  const fg = { neutral: colors.t1, green: colors.green, orange: colors.orange, red: colors.red, muted: colors.t3 }[tone];
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Icon name={icon} size={iconSize} color={fg} />
    </View>
  );
}

export function RoundButton({ icon, onPress, badge, active, label }: {
  icon: IconName;
  onPress?: () => void;
  badge?: boolean;
  active?: boolean;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.roundBtn, active && { backgroundColor: colors.t1 }, pressed && { opacity: 0.75 }]}
    >
      <Icon name={icon} size={20} color={active ? colors.bg : colors.t1} />
      {badge ? <View style={styles.roundBadge} /> : null}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Firmen, Badges, Chips, Wichtigkeit
// ---------------------------------------------------------------------------

export function Mono({ text, size = 44, dim }: { text: string; size?: number; dim?: boolean }) {
  const fontSize = text.length >= 3 ? size * 0.24 : size * 0.31;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: dim ? colors.s1 : colors.s3, alignItems: 'center', justifyContent: 'center' }}>
      <T size={fontSize} weight="extrabold" ls={-0.3} color={dim ? colors.t3 : colors.t1}>{text}</T>
    </View>
  );
}

export function NewBadge() {
  return (
    <View style={styles.newBadge}>
      <T size={11} weight="extrabold" ls={0.66} color={colors.greenInk}>NEU</T>
    </View>
  );
}

export function CategoryChip({ category }: { category: string }) {
  const meta = categoryMeta(category);
  return (
    <View style={styles.chip}>
      <Icon name={meta.icon} size={14} color={colors.t2} />
      <T size={12.5} weight="semibold" color={colors.t2}>{meta.label}</T>
    </View>
  );
}

export function ImportanceDots({ value, size = 6 }: { value: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessibilityLabel={`Wichtigkeit ${value} von 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: i <= value ? colors.t1 : colors.s4 }} />
      ))}
    </View>
  );
}

export function ImportancePill({ value, compact }: { value: number; compact?: boolean }) {
  return (
    <View style={[styles.chip, { gap: 8, paddingHorizontal: 12 }]}>
      <ImportanceDots value={value} />
      {compact ? null : <T size={12.5} weight="semibold">{importanceLabel(value)}</T>}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Abschnitte
// ---------------------------------------------------------------------------

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <T size={17} weight="extrabold" ls={-0.34}>{title}</T>
      {action ? (
        <Pressable onPress={onAction} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <T size={13} weight="semibold" color={colors.t2}>{action}</T>
          {onAction ? <Icon name="chev-r" size={16} color={colors.t2} /> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Steuerung
// ---------------------------------------------------------------------------

export function Toggle({ value, onChange, label, disabled }: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={[styles.toggle, value ? { backgroundColor: colors.green, boxShadow: undefined } : null, disabled && { opacity: 0.45 }]}
    >
      <View style={[styles.toggleKnob, value ? { left: 23, backgroundColor: '#fff' } : null]} />
    </Pressable>
  );
}

export function Segmented<V extends string | number>({ options, value, onChange }: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            onPress={() => onChange(o.value)}
            style={[styles.segment, sel && styles.segmentSel]}
          >
            <T size={13.5} weight={sel ? 'extrabold' : 'semibold'} color={sel ? colors.bg : colors.t2}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PrimaryButton({ label, icon, onPress, style }: {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }, style]}>
      {icon ? <Icon name={icon} size={18} color={colors.bg} strokeWidth={2.1} /> : null}
      <T size={16} weight="extrabold" ls={-0.16} color={colors.bg}>{label}</T>
    </Pressable>
  );
}

export function GhostButton({ label, icon, onPress }: { label: string; icon?: IconName; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.ghost, pressed && { opacity: 0.8 }]}>
      {icon ? <Icon name={icon} size={16} color={colors.t1} /> : null}
      <T size={13} weight="bold">{label}</T>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Zustände: Laden, Leer, Warnung, Fehler
// ---------------------------------------------------------------------------

export function StateCard({ tone, icon, title, text, actionLabel, onAction, style }: {
  tone: 'calm' | 'warning' | 'error';
  icon: IconName;
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const circleTone = tone === 'calm' ? 'green' : tone === 'warning' ? 'orange' : 'red';
  const titleColor = tone === 'warning' ? colors.orange : tone === 'error' ? colors.red : colors.t1;
  return (
    <View style={[styles.state, style]}>
      <IconCircle icon={icon} size={42} tone={circleTone} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={14.5} weight="bold" color={titleColor}>{title}</T>
        {text ? <T size={12.5} lh={18} color={colors.t2} style={{ marginTop: 2 }}>{text}</T> : null}
      </View>
      {actionLabel ? <GhostButton label={actionLabel} icon="refresh" onPress={onAction} /> : null}
    </View>
  );
}

export function Skeleton({ width, height = 10, style }: { width: number | `${number}%`; height?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width, height, borderRadius: height / 2, backgroundColor: colors.s3 }, style]} />;
}

export function SkeletonCard() {
  return (
    <Surface style={{ padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }} radius={24}>
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.s3 }} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton width="70%" height={11} />
        <Skeleton width="45%" height={9} />
      </View>
    </Surface>
  );
}

const styles = StyleSheet.create({
  roundBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.s1, boxShadow: shadows.s1, alignItems: 'center', justifyContent: 'center' },
  roundBadge: { position: 'absolute', top: 10, right: 11, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green, borderWidth: 2, borderColor: colors.s1 },
  newBadge: { height: 22, paddingHorizontal: 9, borderRadius: 11, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 30, paddingLeft: 10, paddingRight: 12, borderRadius: 15, backgroundColor: colors.s3 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 12, marginHorizontal: 4 },
  toggle: { width: 52, height: 32, borderRadius: 16, backgroundColor: '#2c3136', boxShadow: 'inset 0 2px 4px rgba(0, 0, 0, 0.35)' },
  toggleKnob: { position: 'absolute', top: 3, left: 3, width: 26, height: 26, borderRadius: 13, backgroundColor: '#8b9399', boxShadow: '0 2px 6px rgba(0, 0, 0, 0.4)' },
  segmented: { flexDirection: 'row', height: 46, borderRadius: 23, backgroundColor: colors.well, boxShadow: shadows.sunk, padding: 4, marginTop: 14 },
  segment: { flex: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  segmentSel: { backgroundColor: colors.t1, boxShadow: '0 4px 10px rgba(0, 0, 0, 0.4)' },
  primary: { height: 58, borderRadius: 29, backgroundColor: colors.t1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 18px 36px -8px rgba(0, 0, 0, 0.75)' },
  ghost: { height: 38, borderRadius: 19, backgroundColor: colors.s3, flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 12, paddingRight: 14, boxShadow: shadows.s1 },
  state: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14, borderRadius: 22, backgroundColor: colors.s2 },
});
