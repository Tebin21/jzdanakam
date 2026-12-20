import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Search } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, ResponsiveContainer } from '../components/LiquidGlass';
import { TransactionRow } from '../components/TransactionRow';
import { FONTS } from '../theme/theme';
import { Transaction, TransactionType } from '../types';

interface Props {
  onSelectTx: (tx: Transaction) => void;
}

export const HistoryScreen: React.FC<Props> = ({ onSelectTx }) => {
  const { theme, rtl, t, transactions } = useApp();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | TransactionType>('all');
  const filterScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter !== 'all' && tx.type !== filter) return false;
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.personName.toLowerCase().includes(q) ||
        tx.walletId.toLowerCase().includes(q)
      );
    });
  }, [transactions, search, filter]);

  const filters: { id: 'all' | TransactionType; label: string }[] = [
    { id: 'all', label: t('filterAll') },
    { id: 'expense', label: t('expense') },
    { id: 'income', label: t('income') },
    { id: 'debt_given', label: t('owedToMe') },
    { id: 'debt_taken', label: t('iOwe') },
    { id: 'transfer', label: t('typeTransfer') },
  ];

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ResponsiveContainer>
        <Text style={[styles.pageTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
          {t('tabHistory')}
        </Text>

        {/* Search Input */}
        <GlassCard style={styles.searchCard}>
          <View style={[styles.searchRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Search size={18} color={theme.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('searchPlaceholder')}
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}
            />
          </View>
        </GlassCard>

        {/* Filter Pills - Single Horizontal Row (RTL-aware) */}
        <ScrollView
          ref={filterScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          onContentSizeChange={() => {
            if (rtl) {
              filterScrollRef.current?.scrollToEnd({ animated: false });
            }
          }}
          contentContainerStyle={[
            styles.filterRow,
            { flexDirection: rtl ? 'row-reverse' : 'row' },
          ]}
        >
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => setFilter(f.id)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? theme.primary : theme.glassBg,
                    borderColor: active ? theme.primary : theme.glassBorder,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : theme.text,
                    fontFamily: FONTS.bold,
                    fontSize: 12,
                    lineHeight: 18,
                  }}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filtered.length === 0 ? (
          <GlassCard style={styles.emptyCard}>
            <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
              {t('noTransactions')}
            </Text>
          </GlassCard>
        ) : (
          filtered.map((tx) => (
            <TransactionRow key={tx.id} item={tx} onPress={() => onSelectTx(tx)} />
          ))
        )}
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, marginBottom: 12 },
  searchCard: { marginBottom: 12 },
  searchRow: { alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, fontFamily: FONTS.regular, fontSize: 14, paddingVertical: 2 },
  filterRow: { gap: 8, paddingBottom: 14, minWidth: '100%' },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  emptyCard: { alignItems: 'center', paddingVertical: 28 },
  emptyText: { fontFamily: FONTS.bold, fontSize: 15 },
});
