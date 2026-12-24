import React, { createContext, useContext } from 'react';
import { Pressable, Text, View, StyleSheet, TextProps, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { initial } from '../preferences';
export const marine = '#0d6385';
export const gold = '#ffcb35';
export const dark = {
  bg: '#091925',
  card: '#10293a',
  raised: '#19425b',
  line: '#244353',
  ink: '#f5fbff',
  muted: '#b3c9d6',
  accent: '#ffd272',
  primary: '#79d4fa',
  blue: '#80ccff',
  warn: '#3b3024',
  red: '#ff9c91',
  high: '#ff9984',
  low: '#72c5ff',
};
export const light = {
  bg: '#edf4f7',
  card: '#ffffff',
  raised: '#e3f2f8',
  line: '#d9e6ed',
  ink: '#102f45',
  muted: '#516a7c',
  accent: '#905408',
  primary: '#09648c',
  blue: '#08689d',
  warn: '#fff5db',
  red: '#a72831',
  high: '#be4330',
  low: '#1473b0',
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
      <Icon size={20} color={c.primary} strokeWidth={2} />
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
  card: { padding: 16, borderRadius: 10, gap: 14 },
  action: { height: 44, width: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stack: { gap: 12 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  tap: { minHeight: 46, justifyContent: 'center' },
});

export function Panel({
  Icon,
  title,
  side,
  children,
}: {
  Icon: LucideIcon;
  title: string;
  side?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { c } = useUI();
  return (
    <View
      style={{
        backgroundColor: c.card,
        borderRadius: 9,
        shadowColor: '#092a3b',
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 4,
        shadowOpacity: 0.11,
        elevation: 2,
      }}
    >
      <View style={{ overflow: 'hidden', borderRadius: 9 }}>
        <View
          style={[
            styles.row,
            {
              minHeight: 44,
              backgroundColor: marine,
              paddingLeft: 14,
              paddingRight: side ? 6 : 14,
              borderBottomWidth: 1.5,
              borderBottomColor: gold,
            },
          ]}
        >
          <Icon size={21} color="#fff" strokeWidth={1.7} />
          <T color="#fff" size={17} style={{ flex: 1, paddingVertical: 8, letterSpacing: -0.35 }}>
            {title}
          </T>
          {side}
        </View>
        {children}
      </View>
    </View>
  );
}
