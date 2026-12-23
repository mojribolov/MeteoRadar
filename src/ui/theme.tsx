import React, { createContext, useContext } from 'react';
import { Pressable, Text, View, StyleSheet, TextProps, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { initial } from '../preferences';
export const dark = {
  bg: '#14131d',
  card: '#21202d',
  raised: '#2d2b3c',
  line: '#353344',
  ink: '#f7f5ff',
  muted: '#b2aec4',
  accent: '#ffcf76',
  purple: '#c4b5fb',
  blue: '#93d1ef',
  warn: '#382e26',
  red: '#ff9e99',
};
export const light = {
  bg: '#f3f2f7',
  card: '#ffffff',
  raised: '#efedf6',
  line: '#e8e5ee',
  ink: '#222034',
  muted: '#6b687c',
  accent: '#995207',
  purple: '#6b51ad',
  blue: '#296a91',
  warn: '#fff1d9',
  red: '#a82829',
};
export const Theme = createContext({ p: initial, c: dark, hr: true, fonts: false, wide: false });
export function useUI() {
  return useContext(Theme);
}
type Props = TextProps & { size?: number; bold?: boolean; color?: string; regular?: boolean };
export function T({ size = 14, bold, color, regular, style, ...rest }: Props) {
  const { c, fonts } = useUI();
  return (
    <Text
      {...rest}
      style={[
        {
          fontSize: size,
          color: color ?? c.ink,
          fontFamily: fonts ? (bold ? 'Strong' : regular ? 'Book' : 'Medium') : undefined,
          fontWeight: fonts ? undefined : bold ? '700' : regular ? '400' : '500',
        },
        style,
      ]}
    />
  );
}
export function Card({ style, children }: { style?: ViewStyle; children: React.ReactNode }) {
  const { c } = useUI();
  return <View style={[styles.card, { backgroundColor: c.card }, style]}>{children}</View>;
}
export function Heading({
  Icon,
  children,
  side,
}: {
  Icon: LucideIcon;
  children: string;
  side?: React.ReactNode;
}) {
  const { c } = useUI();
  return (
    <View style={styles.row}>
      <Icon size={20} color={c.purple} strokeWidth={2} />
      <T size={17} bold style={{ flex: 1 }}>
        {children}
      </T>
      {side}
    </View>
  );
}
export function Action({
  Icon,
  label,
  onPress,
  on = false,
  plain = false,
  disabled = false,
}: {
  Icon: LucideIcon;
  label: string;
  onPress: () => void;
  on?: boolean;
  plain?: boolean;
  disabled?: boolean;
}) {
  const { c } = useUI();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityRole="button"
      hitSlop={3}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: plain ? 'transparent' : c.card, opacity: pressed || disabled ? 0.6 : 1 },
      ]}
    >
      <Icon color={on ? c.accent : c.ink} fill={on ? c.accent : 'none'} size={21} strokeWidth={1.9} />
    </Pressable>
  );
}
export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card: { padding: 18, borderRadius: 24, gap: 14 },
  action: { height: 44, width: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stack: { gap: 14 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  tap: { minHeight: 46, justifyContent: 'center' },
});
