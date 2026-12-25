import React, { createContext, useContext } from 'react';
import { Pressable, Text, View, StyleSheet, TextProps, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { initial } from '../preferences';
export const marine = '#0a1c32';
export const gold = '#ffd058';
export const dark = {
  bg: '#061527',
  card: '#10263d',
  raised: '#1c405e',
  line: '#25425d',
  ink: '#f5fbff',
  muted: '#b7cde2',
  accent: '#ffd272',
  primary: '#80dfff',
  blue: '#80ccff',
  warn: '#3b3024',
  red: '#ff9c91',
  high: '#ff9984',
  low: '#72c5ff',
};
export const light = {
  bg: '#eff4fa',
  card: '#ffffff',
  raised: '#e4f2ff',
  line: '#d9e6ed',
  ink: '#102c4a',
  muted: '#516a7c',
  accent: '#905408',
  primary: '#086498',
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
      <Icon
        color={on ? c.accent : c.ink}
        fill={on ? c.accent : 'none'}
        size={21}
        strokeWidth={1.9}
      />
    </Pressable>
  );
}
export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  card: { padding: 16, borderRadius: 18, gap: 14 },
  action: {
    height: 44,
    width: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
        borderRadius: 18,
        shadowColor: '#092a3b',
        shadowOffset: { width: 0, height: 2 },
        shadowRadius: 4,
        shadowOpacity: 0.06,
        elevation: 2,
      }}
    >
      <View style={{ overflow: 'hidden', borderRadius: 18 }}>
        <View
          style={[
            styles.row,
            {
              minHeight: 48,
              backgroundColor: c === dark ? dark.card : '#153a5b',
              paddingLeft: 14,
              paddingRight: side ? 6 : 14,
              borderBottomWidth: 1,
              borderBottomColor: c.line,
            },
          ]}
        >
          <Icon size={20} color="#8fe0ff" strokeWidth={1.9} />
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
