import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeftRight, Plus } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, ResponsiveContainer } from '../components/LiquidGlass';
import { TransactionRow } from '../components/TransactionRow';
import { FONTS, WALLET_META } from '../theme/theme';
import { Transaction, TransactionType, WalletId } from '../types';

interface Props {
  onOpenAdd: (type?: TransactionType, wallet?: WalletId) => void;
  onSelectTx: (tx: Transaction) => void;
}

export const WalletsScreen: React.FC<Props> = ({ onOpenAdd, onSelectTx }) => {
  const { theme, rtl, t, wallets, transactions, formatMoney } = useApp();
  const [selectedWallet, setSelectedWallet] = useState<WalletId | 'all'>('all');

  const walletTransactions = useMemo(() => {
    if (selectedWallet === 'all') return transactions;
    return transactions.filter(
      (tx) => tx.walletId === selectedWallet || tx.toWalletId === selectedWallet
    );
  }, [transactions, selectedWallet]);

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ResponsiveContainer>
        <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.pageTitle, { color: theme.text }]}>{t('myWallets')}</Text>
          <Pressable
            onPress={() => onOpenAdd('transfer', 'fib')}
            style={[styles.transferBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primary }]}
          >
            <ArrowLeftRight size={15} color={theme.primary} />
            <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12 }}>
              {t('typeTransfer')}
            </Text>
          </Pressable>
        </View>

        {/* 2x2 Grid of FIB, FastPay, Qi, Cash */}
        <View style={styles.grid}>
          {wallets.map((w) => {
            const meta = WALLET_META[w.walletId];
            const active = selectedWallet === w.walletId;
            return (
              <Pressable
                key={w.walletId}
                onPress={() => setSelectedWallet(active ? 'all' : w.walletId)}
                style={styles.cardWrap}
              >
                <LinearGradient
                  colors={meta.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[
                    styles.walletCard,
                    active && { borderWidth: 2.5, borderColor: '#FFFFFF' },
                  ]}
                >
                  <View style={styles.cardTop}>
                    <Text style={styles.walletTitle}>{t(w.walletId)}</Text>
                    <Pressable
                      onPress={() => onOpenAdd('income', w.walletId)}
                      style={styles.plusCircle}
                    >
                      <Plus size={16} color="#FFFFFF" />
                    </Pressable>
                  </View>

                  <Text style={styles.balanceIQD}>{formatMoney(w.balanceIQD, 'IQD')}</Text>
                  <Text style={styles.balanceUSD}>{formatMoney(w.balanceUSD, 'USD')}</Text>
                </LinearGradient>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
          {selectedWallet === 'all' ? t('recentActivity') : `${t(selectedWallet)} — ${t('tabHistory')}`}
        </Text>

        {walletTransactions.length === 0 ? (
          <GlassCard style={styles.emptyCard}>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t('noTransactions')}
            </Text>
          </GlassCard>
        ) : (
          walletTransactions.map((tx) => (
            <TransactionRow key={tx.id} item={tx} onPress={() => onSelectTx(tx)} />
          ))
        )}
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  header: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24 },
  transferBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  cardWrap: { width: '48.4%' },
  walletCard: {
    borderRadius: 22,
    padding: 15,
    minHeight: 126,
    justifyContent: 'space-between',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walletTitle: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 16 },
  plusCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceIQD: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 17, marginTop: 12 },
  balanceUSD: { color: 'rgba(255,255,255,0.85)', fontFamily: FONTS.bold, fontSize: 12 },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 17, marginBottom: 10 },
  emptyCard: { alignItems: 'center', paddingVertical: 28 },
  emptyText: { fontFamily: FONTS.bold, fontSize: 15 },
});
