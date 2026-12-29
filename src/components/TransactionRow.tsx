import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Camera,
  HandCoins,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard } from './LiquidGlass';
import { FONTS, WALLET_META } from '../theme/theme';
import { Transaction } from '../types';

interface Props {
  item: Transaction;
  onPress: () => void;
}

export const TransactionRow: React.FC<Props> = ({ item, onPress }) => {
  const { theme, rtl, t, formatMoney } = useApp();
  const walletMeta = WALLET_META[item.walletId];

  const isPositive = item.type === 'income' || item.type === 'debt_taken';
  const amountColor =
    item.type === 'transfer'
      ? theme.primary
      : isPositive
      ? theme.success
      : theme.danger;

  const iconBg =
    item.type === 'income'
      ? theme.successSoft
      : item.type === 'expense'
      ? theme.dangerSoft
      : item.type === 'transfer'
      ? theme.primarySoft
      : theme.warningSoft;

  const renderIcon = () => {
    if (item.type === 'income') return <ArrowDownLeft size={20} color={theme.success} />;
    if (item.type === 'expense') return <ArrowUpRight size={20} color={theme.danger} />;
    if (item.type === 'transfer') return <ArrowLeftRight size={20} color={theme.primary} />;
    return <HandCoins size={20} color={theme.warning} />;
  };

  return (
    <GlassCard onPress={onPress} style={styles.card}>
      <View style={[styles.row, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <View style={[styles.iconBox, { backgroundColor: iconBg }]}>{renderIcon()}</View>

        <View style={styles.mid}>
          <Text
            numberOfLines={1}
            style={[styles.title, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}
          >
            {item.title}
          </Text>
          <View style={[styles.subRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={[styles.walletTag, { backgroundColor: `${walletMeta.accent}22` }]}>
              <Text style={[styles.walletTagText, { color: walletMeta.accent }]}>
                {item.type === 'transfer' && item.toWalletId
                  ? `${t(item.walletId)} ${rtl ? '←' : '→'} ${t(item.toWalletId)}`
                  : t(item.walletId)}
              </Text>
            </View>
            {!!item.feeAmount && item.feeAmount > 0 && (
              <Text numberOfLines={1} style={[styles.subText, { color: theme.warning }]}>
                • {formatMoney(item.feeAmount, item.currency)}
              </Text>
            )}
            {!!item.personName && (
              <Text numberOfLines={1} style={[styles.subText, { color: theme.textSecondary }]}>
                • {item.personName}
              </Text>
            )}
            {!!item.photoUri && <Camera size={13} color={theme.primary} />}
          </View>
          {!!item.note && (
            <Text
              numberOfLines={1}
              style={[styles.notePreview, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}
            >
              {item.note}
            </Text>
          )}
        </View>

        <View style={{ alignItems: rtl ? 'flex-start' : 'flex-end' }}>
          <Text style={[styles.amount, { color: amountColor }]}>
            {item.type === 'transfer' ? '' : isPositive ? '+' : '-'}
            {formatMoney(item.amount, item.currency)}
          </Text>
          <Text style={[styles.dateText, { color: theme.textMuted }]}>
            {new Date(item.createdAt).toLocaleDateString()}
          </Text>
        </View>
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
  row: { alignItems: 'center', gap: 12 },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mid: { flex: 1, gap: 3 },
  title: { fontFamily: FONTS.bold, fontSize: 15 },
  subRow: { alignItems: 'center', gap: 6 },
  walletTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  walletTagText: { fontFamily: FONTS.bold, fontSize: 11 },
  subText: { fontFamily: FONTS.regular, fontSize: 12, maxWidth: 110 },
  notePreview: { fontFamily: FONTS.regular, fontSize: 12 },
  amount: { fontFamily: FONTS.bold, fontSize: 15 },
  dateText: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 2 },
});
