import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Check, Delete } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { FONTS } from '../theme/theme';

interface InlineAmountKeypadProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  currencyLabel?: string;
}

export const InlineAmountKeypad: React.FC<InlineAmountKeypadProps> = ({
  value,
  onChange,
  placeholder = '0',
  currencyLabel = 'IQD',
}) => {
  const { theme, rtl, t } = useApp();
  const [open, setOpen] = useState(false);

  const formatted = value
    ? Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })
    : placeholder;

  return (
    <View style={{ width: '100%' }}>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpen((v) => !v);
        }}
        style={[
          styles.amountDisplayBtn,
          {
            backgroundColor: theme.inputBg,
            borderColor: open ? theme.primary : theme.glassBorder,
            flexDirection: rtl ? 'row-reverse' : 'row',
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.amountText,
            {
              color: value ? theme.text : theme.textMuted,
              textAlign: rtl ? 'right' : 'left',
            },
          ]}
        >
          {formatted}
        </Text>
        <View style={[styles.iqdBadge, { backgroundColor: theme.primarySoft }]}>
          <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12 }}>
            {currencyLabel}
          </Text>
        </View>
      </Pressable>

      {open && (
        <View style={styles.inlineKeypadWrap}>
          {/* Quick Preset Chips */}
          <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {[1000, 5000, 10000, 25000, 50000].map((preset) => (
              <Pressable
                key={preset}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  const cur = parseFloat(value || '0') || 0;
                  onChange(String(cur + preset));
                }}
                style={[
                  styles.presetChip,
                  { backgroundColor: theme.primarySoft, borderColor: theme.glassBorder },
                ]}
              >
                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12 }}>
                  +{preset.toLocaleString('en-US')}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* 3x4 Touch Numpad */}
          <View style={styles.numpadGrid}>
            {[
              ['1', '2', '3'],
              ['4', '5', '6'],
              ['7', '8', '9'],
              ['000', '0', 'BACK'],
            ].map((row, rIdx) => (
              <View key={rIdx} style={styles.numpadRow}>
                {row.map((key) => (
                  <Pressable
                    key={key}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      if (key === 'BACK') {
                        onChange(value.slice(0, -1));
                      } else if (key === '000') {
                        onChange(value && value !== '0' ? `${value}000` : '');
                      } else {
                        onChange(value === '0' ? key : `${value}${key}`);
                      }
                    }}
                    onLongPress={() => {
                      if (key === 'BACK') onChange('');
                    }}
                    style={({ pressed }) => [
                      styles.numKey,
                      {
                        backgroundColor: pressed ? theme.primarySoft : theme.inputBg,
                        borderColor: theme.glassBorder,
                      },
                    ]}
                  >
                    {key === 'BACK' ? (
                      <Delete size={19} color={theme.danger} />
                    ) : (
                      <Text style={[styles.numKeyText, { color: theme.text }]}>{key}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            ))}
          </View>

          <View style={styles.keypadActions}>
            <Pressable
              onPress={() => onChange('')}
              style={[styles.clearKeyBtn, { backgroundColor: theme.dangerSoft }]}
            >
              <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 14 }}>C</Text>
            </Pressable>
            <Pressable
              onPress={() => setOpen(false)}
              style={[styles.doneKeyBtn, { backgroundColor: theme.primary }]}
            >
              <Check size={17} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 14 }}>
                {t('saveRecord')}
              </Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  amountDisplayBtn: {
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 10,
  },
  amountText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 17,
  },
  iqdBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  inlineKeypadWrap: {
    marginTop: 8,
    gap: 8,
  },
  presetRow: {
    flexWrap: 'wrap',
    gap: 6,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 11,
    borderWidth: 1,
  },
  numpadGrid: {
    gap: 6,
  },
  numpadRow: {
    flexDirection: 'row',
    gap: 6,
  },
  numKey: {
    flex: 1,
    height: 46,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numKeyText: {
    fontFamily: FONTS.bold,
    fontSize: 18,
  },
  keypadActions: {
    flexDirection: 'row',
    gap: 8,
  },
  clearKeyBtn: {
    width: 52,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneKeyBtn: {
    flex: 1,
    height: 44,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
