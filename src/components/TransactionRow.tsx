import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Camera,
  ChevronDown,
  ChevronUp,
  HandCoins,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard } from './LiquidGlass';
import { FONTS, WALLET_META } from '../theme/theme';
import { Transaction } from '../types';

interface Props {
  item: Transaction;
  onPress?: () => void;
  expandable?: boolean;
}

export const TransactionRow: React.FC<Props> = ({ item, onPress, expandable = false }) => {
  const { theme, rtl, language, t, formatMoney, getCategoryLabel } = useApp();
  const [expanded, setExpanded] = useState(false);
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

  const typeLabel =
    item.type === 'income'
      ? t('typeIncome')
      : item.type === 'expense'
      ? t('typeExpense')
      : item.type === 'transfer'
      ? t('typeTransfer')
      : item.type === 'debt_given'
      ? t('typeDebtGiven')
      : t('typeDebtTaken');

  return (
    <GlassCard
      onPress={() => {
        if (expandable) {
          setExpanded((v) => !v);
        } else {
          onPress?.();
        }
      }}
      style={styles.card}
    >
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

        <View style={{ alignItems: rtl ? 'flex-start' : 'flex-end', gap: 2 }}>
          <Text style={[styles.amount, { color: amountColor }]}>
            {item.type === 'transfer' ? '' : isPositive ? '+' : '-'}
            {formatMoney(item.amount, item.currency)}
          </Text>
          <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 4 }}>
            <Text style={[styles.dateText, { color: theme.textMuted }]}>
              {new Date(item.createdAt).toLocaleDateString()}
            </Text>
            {expandable &&
              (expanded ? (
                <ChevronUp size={14} color={theme.primary} />
              ) : (
                <ChevronDown size={14} color={theme.textMuted} />
              ))}
          </View>
        </View>
      </View>

      {expandable && expanded && (
        <View
          style={[
            styles.expandedBox,
            { borderTopColor: theme.glassBorder, backgroundColor: theme.inputBg },
          ]}
        >
          <View style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.detailLbl, { color: theme.textMuted }]}>
              {language === 'ku' ? 'جۆر:' : language === 'ar' ? 'النوع:' : 'Type:'}
            </Text>
            <Text style={[styles.detailVal, { color: theme.text }]}>
              {typeLabel} • {getCategoryLabel(item.category)}
            </Text>
          </View>

          <View style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.detailLbl, { color: theme.textMuted }]}>
              {language === 'ku' ? 'جزدان / پەیمێنت:' : language === 'ar' ? 'المحفظة:' : 'Wallet:'}
            </Text>
            <Text style={[styles.detailVal, { color: walletMeta.accent }]}>
              {item.type === 'transfer' && item.toWalletId
                ? `${t(item.walletId)} ${rtl ? '←' : '→'} ${t(item.toWalletId)}`
                : t(item.walletId)}
            </Text>
          </View>

          {!!item.feeAmount && item.feeAmount > 0 && (
            <View style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.detailLbl, { color: theme.textMuted }]}>
                {language === 'ku' ? 'عمولە:' : language === 'ar' ? 'العمولة:' : 'Fee:'}
              </Text>
              <Text style={[styles.detailVal, { color: theme.warning }]}>
                {formatMoney(item.feeAmount, item.currency)}
              </Text>
            </View>
          )}

          {!!item.personName && (
            <View style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.detailLbl, { color: theme.textMuted }]}>{t('personName')}:</Text>
              <Text style={[styles.detailVal, { color: theme.text }]}>{item.personName}</Text>
            </View>
          )}

          <View style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.detailLbl, { color: theme.textMuted }]}>
              {language === 'ku' ? 'کات:' : language === 'ar' ? 'الوقت:' : 'Time:'}
            </Text>
            <Text style={[styles.detailVal, { color: theme.textSecondary }]}>
              {new Date(item.createdAt).toLocaleString()}
            </Text>
          </View>

          {!!item.note && (
            <View style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'flex-start' }]}>
              <Text style={[styles.detailLbl, { color: theme.textMuted }]}>{t('noteLabel')}:</Text>
              <Text style={[styles.detailVal, { color: theme.text, flex: 1, textAlign: rtl ? 'right' : 'left' }]}>
                {item.note}
              </Text>
            </View>
          )}

          {!!item.photoUri && (
            <Image
              source={{ uri: item.photoUri }}
              style={[styles.detailPhoto, { borderColor: theme.glassBorder }]}
              resizeMode="cover"
            />
          )}
        </View>
      )}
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
  expandedBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    borderTopWidth: 1,
    gap: 5,
  },
  detailRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  detailLbl: { fontFamily: FONTS.bold, fontSize: 11.5 },
  detailVal: { fontFamily: FONTS.bold, fontSize: 12 },
  detailPhoto: {
    width: '100%',
    height: 130,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  amount: { fontFamily: FONTS.bold, fontSize: 15 },
  dateText: { fontFamily: FONTS.regular, fontSize: 11, marginTop: 2 },
});
