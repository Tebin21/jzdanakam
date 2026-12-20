import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, Clock } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, ResponsiveContainer } from '../components/LiquidGlass';
import { FONTS } from '../theme/theme';
import { Transaction, TransactionType } from '../types';

interface Props {
  onSelectTx: (tx: Transaction) => void;
  onOpenAdd: (type: TransactionType) => void;
}

export const DebtsScreen: React.FC<Props> = ({ onSelectTx, onOpenAdd }) => {
  const { theme, rtl, t, transactions, formatMoney } = useApp();
  const [tab, setTab] = useState<'debt_given' | 'debt_taken'>('debt_given');

  const debts = useMemo(
    () => transactions.filter((tx) => tx.type === tab),
    [transactions, tab]
  );

  const openTotalIQD = useMemo(
    () =>
      debts
        .filter((d) => d.currency === 'IQD' && !d.isSettled)
        .reduce((acc, d) => acc + Math.max(0, d.amount - d.settledAmount), 0),
    [debts]
  );

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ResponsiveContainer>
        <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.pageTitle, { color: theme.text }]}>{t('tabDebts')}</Text>
          <Pressable
            onPress={() => onOpenAdd(tab)}
            style={[styles.addBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={styles.addBtnText}>+ {t('quickAdd')}</Text>
          </Pressable>
        </View>

        {/* Segmented Control */}
        <GlassCard style={styles.segmentCard}>
          <View style={[styles.segmentRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {(['debt_given', 'debt_taken'] as const).map((typeKey) => {
              const active = tab === typeKey;
              return (
                <Pressable
                  key={typeKey}
                  onPress={() => setTab(typeKey)}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: theme.primary },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : theme.text,
                      fontFamily: FONTS.bold,
                      fontSize: 13,
                    }}
                  >
                    {typeKey === 'debt_given' ? t('owedToMe') : t('iOwe')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        {/* Summary Card */}
        <GlassCard strong style={styles.summaryCard}>
          <Text style={[styles.summaryLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
            {tab === 'debt_given' ? t('owedToMe') : t('iOwe')} ({t('unsettled')})
          </Text>
          <Text
            style={[
              styles.summaryAmount,
              {
                color: tab === 'debt_given' ? theme.warning : theme.info,
                textAlign: rtl ? 'right' : 'left',
              },
            ]}
          >
            {formatMoney(openTotalIQD, 'IQD')}
          </Text>
        </GlassCard>

        {debts.length === 0 ? (
          <GlassCard>
            <View style={styles.emptyInner}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                {t('noTransactions')}
              </Text>
            </View>
          </GlassCard>
        ) : (
          debts.map((d) => {
            const remaining = Math.max(0, d.amount - d.settledAmount);
            return (
              <GlassCard key={d.id} onPress={() => onSelectTx(d)} style={styles.debtCard}>
                <View style={[styles.debtRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text
                      style={[
                        styles.personTitle,
                        { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                      ]}
                    >
                      {d.personName || d.title}
                    </Text>
                    <Text
                      style={[
                        styles.subTitle,
                        { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                      ]}
                    >
                      {d.title} • {t(d.walletId)}
                    </Text>
                    {!!d.note && (
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.note,
                          { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' },
                        ]}
                      >
                        {d.note}
                      </Text>
                    )}
                  </View>

                  <View style={{ alignItems: rtl ? 'flex-start' : 'flex-end', gap: 4 }}>
                    <Text style={[styles.debtAmt, { color: theme.text }]}>
                      {formatMoney(remaining, d.currency)}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: d.isSettled ? theme.successSoft : theme.warningSoft },
                      ]}
                    >
                      {d.isSettled ? (
                        <CheckCircle2 size={12} color={theme.success} />
                      ) : (
                        <Clock size={12} color={theme.warning} />
                      )}
                      <Text
                        style={{
                          color: d.isSettled ? theme.success : theme.warning,
                          fontFamily: FONTS.bold,
                          fontSize: 11,
                        }}
                      >
                        {d.isSettled ? t('settled') : t('unsettled')}
                      </Text>
                    </View>
                  </View>
                </View>
              </GlassCard>
            );
          })
        )}
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  header: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24 },
  addBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16 },
  addBtnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 13 },
  segmentCard: { marginBottom: 12, padding: 0 },
  segmentRow: { gap: 6 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCard: { marginBottom: 14 },
  summaryLabel: { fontFamily: FONTS.bold, fontSize: 13 },
  summaryAmount: { fontFamily: FONTS.bold, fontSize: 28, marginTop: 4 },
  emptyInner: { alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  emptyText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  debtCard: { marginBottom: 10 },
  debtRow: { alignItems: 'center', gap: 12 },
  personTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  subTitle: { fontFamily: FONTS.regular, fontSize: 13 },
  note: { fontFamily: FONTS.regular, fontSize: 12 },
  debtAmt: { fontFamily: FONTS.bold, fontSize: 16 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
});
