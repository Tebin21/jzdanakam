import React, { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  HandCoins,
  Moon,
  Sun,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, ResponsiveContainer } from '../components/LiquidGlass';
import { TransactionRow } from '../components/TransactionRow';
import { FONTS, WALLET_LOGOS, WALLET_META } from '../theme/theme';
import { Transaction, TransactionType, WalletId } from '../types';

interface Props {
  onOpenAdd: (type?: TransactionType, wallet?: WalletId) => void;
  onSelectTx: (tx: Transaction) => void;
  onGoToTab: (tab: string) => void;
}

export const DashboardScreen: React.FC<Props> = ({ onOpenAdd, onSelectTx, onGoToTab }) => {
  const { user, theme, themeMode, toggleTheme, rtl, t, wallets, transactions, formatMoney } =
    useApp();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const stats = useMemo(() => {
    let totalIQD = 0;
    let totalUSD = 0;
    for (const w of wallets) {
      totalIQD += w.balanceIQD;
      totalUSD += w.balanceUSD;
    }

    let incomeIQD = 0;
    let expenseIQD = 0;
    let owedToMeIQD = 0;
    let iOweIQD = 0;

    for (const tx of transactions) {
      if (tx.currency !== 'IQD') continue;
      if (tx.type === 'income') incomeIQD += tx.amount;
      else if (tx.type === 'expense') expenseIQD += tx.amount;
      else if (tx.type === 'debt_given' && !tx.isSettled) {
        owedToMeIQD += Math.max(0, tx.amount - tx.settledAmount);
      } else if (tx.type === 'debt_taken' && !tx.isSettled) {
        iOweIQD += Math.max(0, tx.amount - tx.settledAmount);
      }
    }

    return { totalIQD, totalUSD, incomeIQD, expenseIQD, owedToMeIQD, iOweIQD };
  }, [wallets, transactions]);

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <ResponsiveContainer>
        {/* Top Greeting Header */}
        <View style={[styles.headerRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.userRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={[styles.avatar, { backgroundColor: user?.avatarColor ?? theme.primary }]}>
              <Text style={styles.avatarLetter}>
                {(user?.fullName ?? 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ alignItems: rtl ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.helloText, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {t('hello')}
              </Text>
              <Text style={[styles.userName, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                {user?.fullName}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={toggleTheme}
            style={[styles.themeBtn, { backgroundColor: theme.glassBg, borderColor: theme.glassBorder }]}
          >
            {themeMode === 'dark' ? (
              <Sun size={18} color={theme.warning} />
            ) : (
              <Moon size={18} color={theme.primary} />
            )}
          </Pressable>
        </View>

        {/* Total Balance Liquid Glass Hero Card */}
        <GlassCard strong style={styles.heroCard}>
          <Text style={[styles.heroLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
            {t('totalBalance')}
          </Text>
          <Text style={[styles.heroIQD, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
            {formatMoney(stats.totalIQD, 'IQD')}
          </Text>
          {stats.totalUSD !== 0 && (
            <Text style={[styles.heroUSD, { color: theme.primary, textAlign: rtl ? 'right' : 'left' }]}>
              + {formatMoney(stats.totalUSD, 'USD')}
            </Text>
          )}

          {/* Income / Expense / Debts 2x2 Grid */}
          <View style={styles.miniGrid}>
            <View style={[styles.miniRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={[styles.miniBox, { backgroundColor: theme.successSoft }]}>
                <View style={[styles.miniHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <ArrowDownLeft size={15} color={theme.success} />
                  <Text style={[styles.miniLabel, { color: theme.success }]}>{t('income')}</Text>
                </View>
                <Text style={[styles.miniVal, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                  {formatMoney(stats.incomeIQD, 'IQD')}
                </Text>
              </View>

              <View style={[styles.miniBox, { backgroundColor: theme.dangerSoft }]}>
                <View style={[styles.miniHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <ArrowUpRight size={15} color={theme.danger} />
                  <Text style={[styles.miniLabel, { color: theme.danger }]}>{t('expense')}</Text>
                </View>
                <Text style={[styles.miniVal, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                  {formatMoney(stats.expenseIQD, 'IQD')}
                </Text>
              </View>
            </View>

            <View style={[styles.miniRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={[styles.miniBox, { backgroundColor: theme.warningSoft }]}>
                <View style={[styles.miniHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <HandCoins size={15} color={theme.warning} />
                  <Text style={[styles.miniLabel, { color: theme.warning }]}>{t('owedToMe')}</Text>
                </View>
                <Text style={[styles.miniVal, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                  {formatMoney(stats.owedToMeIQD, 'IQD')}
                </Text>
              </View>

              <View style={[styles.miniBox, { backgroundColor: theme.infoSoft }]}>
                <View style={[styles.miniHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <HandCoins size={15} color={theme.info} />
                  <Text style={[styles.miniLabel, { color: theme.info }]}>{t('iOwe')}</Text>
                </View>
                <Text style={[styles.miniVal, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                  {formatMoney(stats.iOweIQD, 'IQD')}
                </Text>
              </View>
            </View>
          </View>
        </GlassCard>

        {/* Payment Wallets: Unified Liquid Glass Container like Top Hero Card */}
        <GlassCard strong style={styles.paymentsContainer}>
          <View style={[styles.sectionHeadInCard, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('myWallets')}</Text>
            <Pressable onPress={() => onGoToTab('wallets')}>
              <Text style={[styles.seeAll, { color: theme.primary }]}>{t('seeAll')}</Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.paymentGrid,
              { flexDirection: rtl ? 'row-reverse' : 'row' },
            ]}
          >
            {wallets.map((w, idx) => {
              const meta = WALLET_META[w.walletId];
              const logoSource = WALLET_LOGOS[w.walletId];
              const isLastOddMobile = !isTablet && wallets.length % 2 === 1 && idx === wallets.length - 1;
              return (
                <Pressable
                  key={w.walletId}
                  onPress={() => onOpenAdd('expense', w.walletId)}
                  style={({ pressed }) => [
                    styles.paymentTile,
                    {
                      width: isTablet ? '31.8%' : isLastOddMobile ? '100%' : '48.2%',
                      backgroundColor: `${meta.accent}1A`,
                      borderColor: `${meta.accent}38`,
                      opacity: pressed ? 0.85 : 1,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.paymentInner,
                      { flexDirection: rtl ? 'row-reverse' : 'row' },
                    ]}
                  >
                    {logoSource ? (
                      <Image
                        source={logoSource}
                        style={[styles.paymentLogo, { borderColor: theme.glassBorder }]}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.cashIconBox,
                          { backgroundColor: `${meta.accent}28`, borderColor: meta.accent },
                        ]}
                      >
                        <Banknote size={22} color={meta.accent} />
                      </View>
                    )}

                    <View
                      style={{
                        flex: 1,
                        alignItems: rtl ? 'flex-end' : 'flex-start',
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.paymentAmount,
                          { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                        ]}
                      >
                        {formatMoney(w.balanceIQD, 'IQD')}
                      </Text>
                      {w.balanceUSD !== 0 && (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.paymentUSD,
                            { color: meta.accent, textAlign: rtl ? 'right' : 'left' },
                          ]}
                        >
                          {formatMoney(w.balanceUSD, 'USD')}
                        </Text>
                      )}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        {/* Recent Activity */}
        <View style={[styles.sectionHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('recentActivity')}</Text>
          <Pressable onPress={() => onGoToTab('history')}>
            <Text style={[styles.seeAll, { color: theme.primary }]}>{t('seeAll')}</Text>
          </Pressable>
        </View>

        {transactions.length === 0 ? (
          <GlassCard style={styles.emptyCard}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>{t('noTransactions')}</Text>
            <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
              {t('startAdding')}
            </Text>
          </GlassCard>
        ) : (
          transactions.slice(0, 6).map((tx) => (
            <TransactionRow key={tx.id} item={tx} onPress={() => onSelectTx(tx)} />
          ))
        )}
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  userRow: { alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 18 },
  helloText: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 18 },
  userName: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 24 },
  themeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: { marginBottom: 18 },
  heroLabel: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 20 },
  heroIQD: { fontFamily: FONTS.bold, fontSize: 30, marginTop: 2, lineHeight: 38 },
  heroUSD: { fontFamily: FONTS.bold, fontSize: 15, marginTop: 2, lineHeight: 22 },
  miniGrid: {
    gap: 10,
    marginTop: 14,
  },
  miniRow: {
    gap: 10,
  },
  miniBox: {
    flex: 1,
    borderRadius: 16,
    padding: 12,
    gap: 5,
  },
  miniHeader: { alignItems: 'center', gap: 5 },
  miniLabel: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 18 },
  miniVal: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 22 },
  sectionHead: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 6,
  },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 25 },
  seeAll: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 20 },
  paymentsContainer: {
    marginBottom: 18,
  },
  sectionHeadInCard: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  paymentGrid: {
    flexWrap: 'wrap',
    gap: 10,
  },
  paymentTile: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 11,
  },
  paymentInner: {
    alignItems: 'center',
    gap: 10,
  },
  paymentLogo: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
  },
  cashIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentAmount: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    lineHeight: 22,
  },
  paymentUSD: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    lineHeight: 18,
  },
  emptyCard: { alignItems: 'center', paddingVertical: 24 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 16, marginBottom: 4, lineHeight: 24 },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
