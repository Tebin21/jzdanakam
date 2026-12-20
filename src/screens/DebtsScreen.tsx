import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Search,
  Table2,
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, ResponsiveContainer } from '../components/LiquidGlass';
import { exportDebtsExcelCsv, exportDebtsPrintableHtml } from '../services/reportExport';
import { FONTS } from '../theme/theme';
import { Transaction, TransactionType } from '../types';

interface Props {
  onSelectTx: (tx: Transaction) => void;
  onOpenAdd: (type: TransactionType) => void;
}

type DebtSort = 'newest' | 'highest' | 'lowest' | 'name';

export const DebtsScreen: React.FC<Props> = ({ onSelectTx, onOpenAdd }) => {
  const { theme, rtl, t, language, user, transactions, systemCurrency, formatMoney } = useApp();
  const [tab, setTab] = useState<'debt_given' | 'debt_taken'>('debt_given');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [sortBy, setSortBy] = useState<DebtSort>('newest');
  const [showArchived, setShowArchived] = useState(false);
  const [archivedIds, setArchivedIds] = useState<string[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const archiveKey = user ? `@jzdanakam_archived_debts_${user.id}` : '@jzdanakam_archived_debts';

  useEffect(() => {
    AsyncStorage.getItem(archiveKey)
      .then((raw) => {
        if (raw) setArchivedIds(JSON.parse(raw) as string[]);
        else setArchivedIds([]);
      })
      .catch(() => {});
  }, [archiveKey]);

  const toggleArchive = async (id: string) => {
    const next = archivedIds.includes(id)
      ? archivedIds.filter((x) => x !== id)
      : [...archivedIds, id];
    setArchivedIds(next);
    await AsyncStorage.setItem(archiveKey, JSON.stringify(next)).catch(() => {});
  };

  const cycleSort = () => {
    const order: DebtSort[] = ['newest', 'highest', 'lowest', 'name'];
    const next = order[(order.indexOf(sortBy) + 1) % order.length];
    setSortBy(next);
  };

  const sortLabel =
    sortBy === 'newest'
      ? language === 'ku'
        ? 'نوێترین'
        : language === 'ar'
        ? 'الأحدث'
        : 'Newest'
      : sortBy === 'highest'
      ? language === 'ku'
        ? 'زۆرترین بڕ'
        : language === 'ar'
        ? 'الأعلى مبلغاً'
        : 'Highest'
      : sortBy === 'lowest'
      ? language === 'ku'
        ? 'کەمترین بڕ'
        : language === 'ar'
        ? 'الأقل مبلغاً'
        : 'Lowest'
      : language === 'ku'
      ? 'ناو'
      : language === 'ar'
      ? 'الاسم'
      : 'Name';

  const debts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (tx.type !== tab) return false;
      const isArch = archivedIds.includes(tx.id);
      if (showArchived ? !isArch : isArch) return false;
      if (q) {
        const hay = `${tx.personName || ''} ${tx.title} ${tx.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'highest') return b.amount - b.settledAmount - (a.amount - a.settledAmount);
      if (sortBy === 'lowest') return a.amount - a.settledAmount - (b.amount - b.settledAmount);
      if (sortBy === 'name') return (a.personName || a.title).localeCompare(b.personName || b.title);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [transactions, tab, archivedIds, showArchived, sortBy, searchQuery]);

  const openTotal = useMemo(
    () =>
      debts
        .filter((d) => d.currency === systemCurrency && !d.isSettled)
        .reduce((acc, d) => acc + Math.max(0, d.amount - d.settledAmount), 0),
    [debts, systemCurrency]
  );

  const handleExport = async (kind: 'excel' | 'pdf') => {
    try {
      if (kind === 'excel') {
        await exportDebtsExcelCsv(debts, undefined, language);
      } else {
        await exportDebtsPrintableHtml(
          debts,
          tab === 'debt_given' ? t('owedToMe') : t('iOwe'),
          language
        );
      }
    } catch {
      Alert.alert(t('tabDebts'), t('syncError'));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ResponsiveContainer>
        <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.pageTitle, { color: theme.text }]}>{t('tabDebts')}</Text>
          <View style={[styles.headerActions, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Pressable
              onPress={() => handleExport('excel')}
              style={[
                styles.exportTopBtn,
                { backgroundColor: theme.successSoft, borderColor: theme.success + '55' },
              ]}
            >
              <FileSpreadsheet size={14} color={theme.success} />
              <Text style={[styles.toolText, { color: theme.success }]}>Excel</Text>
            </Pressable>

            <Pressable
              onPress={() => handleExport('pdf')}
              style={[
                styles.exportTopBtn,
                { backgroundColor: theme.primarySoft, borderColor: theme.primary + '55' },
              ]}
            >
              <FileText size={14} color={theme.primary} />
              <Text style={[styles.toolText, { color: theme.primary }]}>PDF</Text>
            </Pressable>

            <Pressable
              onPress={() => onOpenAdd(tab)}
              style={[styles.addBtn, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.addBtnText}>+ {t('quickAdd')}</Text>
            </Pressable>
          </View>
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
                  style={[styles.segmentBtn, active && { backgroundColor: theme.primary }]}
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

        {/* Tools Bar: Search (expands in place) + Table/Card + Sort + Archive */}
        <View style={[styles.toolsRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          {searchOpen ? (
            <View
              style={[
                styles.inlineSearchBox,
                {
                  flexDirection: rtl ? 'row-reverse' : 'row',
                  backgroundColor: theme.glassBg,
                  borderColor: theme.primary,
                },
              ]}
            >
              <Search size={16} color={theme.primary} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
                placeholder={
                  language === 'ku'
                    ? 'گەڕان بە ناوی کەس...'
                    : language === 'ar'
                    ? 'ابحث باسم الشخص...'
                    : 'Search by person name...'
                }
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.searchInput,
                  { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                ]}
              />
              <Pressable
                onPress={() => {
                  setSearchQuery('');
                  setSearchOpen(false);
                }}
                hitSlop={8}
              >
                <X size={16} color={theme.textMuted} />
              </Pressable>
            </View>
          ) : (
            <>
              <Pressable
                onPress={() => setSearchOpen(true)}
                style={[
                  styles.toolChip,
                  {
                    backgroundColor: theme.glassBg,
                    borderColor: theme.glassBorder,
                  },
                ]}
              >
                <Search size={14} color={theme.text} />
              </Pressable>

              <Pressable
                onPress={() => setViewMode((m) => (m === 'cards' ? 'table' : 'cards'))}
                style={[
                  styles.toolChip,
                  {
                    backgroundColor: viewMode === 'table' ? theme.primarySoft : theme.glassBg,
                    borderColor: viewMode === 'table' ? theme.primary : theme.glassBorder,
                  },
                ]}
              >
                {viewMode === 'table' ? (
                  <LayoutGrid size={14} color={theme.primary} />
                ) : (
                  <Table2 size={14} color={theme.text} />
                )}
                <Text style={[styles.toolText, { color: viewMode === 'table' ? theme.primary : theme.text }]}>
                  {viewMode === 'table'
                    ? language === 'ku'
                      ? 'کارت'
                      : 'Cards'
                    : language === 'ku'
                    ? 'تەیبڵ'
                    : 'Table'}
                </Text>
              </Pressable>

              <Pressable
                onPress={cycleSort}
                style={[
                  styles.toolChip,
                  { backgroundColor: theme.glassBg, borderColor: theme.glassBorder },
                ]}
              >
                <ArrowUpDown size={14} color={theme.primary} />
                <Text style={[styles.toolText, { color: theme.text }]}>{sortLabel}</Text>
              </Pressable>

              <Pressable
                onPress={() => setShowArchived((v) => !v)}
                style={[
                  styles.toolChip,
                  {
                    backgroundColor: showArchived ? theme.warningSoft : theme.glassBg,
                    borderColor: showArchived ? theme.warning : theme.glassBorder,
                  },
                ]}
              >
                <Archive size={14} color={showArchived ? theme.warning : theme.textMuted} />
                <Text style={[styles.toolText, { color: showArchived ? theme.warning : theme.text }]}>
                  {language === 'ku' ? 'ئەرشیف' : language === 'ar' ? 'الأرشيف' : 'Archive'}
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {/* Summary Card */}
        <GlassCard strong style={styles.summaryCard}>
          <Text
            style={[
              styles.summaryLabel,
              { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
            ]}
          >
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
            {formatMoney(openTotal, systemCurrency)}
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
        ) : viewMode === 'table' ? (
          <GlassCard style={styles.tableCard}>
            <View
              style={[
                styles.tableRow,
                styles.tableHeader,
                { flexDirection: rtl ? 'row-reverse' : 'row', borderBottomColor: theme.glassBorder },
              ]}
            >
              <Text style={[styles.thCell, { flex: 1.4, color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {language === 'ku' ? 'کەس' : language === 'ar' ? 'الشخص' : 'Person'}
              </Text>
              <Text style={[styles.thCell, { flex: 1, color: theme.textSecondary, textAlign: 'center' }]}>
                {language === 'ku' ? 'ماوە' : language === 'ar' ? 'المتبقي' : 'Left'}
              </Text>
              <Text style={[styles.thCell, { flex: 0.9, color: theme.textSecondary, textAlign: 'center' }]}>
                {language === 'ku' ? 'دۆخ' : language === 'ar' ? 'الحالة' : 'Status'}
              </Text>
            </View>
            {debts.map((d) => {
              const remaining = Math.max(0, d.amount - d.settledAmount);
              return (
                <Pressable
                  key={d.id}
                  onPress={() => onSelectTx(d)}
                  style={[
                    styles.tableRow,
                    { flexDirection: rtl ? 'row-reverse' : 'row', borderBottomColor: theme.glassBorder },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[styles.tdCell, { flex: 1.4, color: theme.text, fontFamily: FONTS.bold, textAlign: rtl ? 'right' : 'left' }]}
                  >
                    {d.personName || d.title}
                  </Text>
                  <Text style={[styles.tdCell, { flex: 1, color: theme.text, textAlign: 'center' }]}>
                    {formatMoney(remaining, d.currency)}
                  </Text>
                  <View style={{ flex: 0.9, alignItems: 'center' }}>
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
                </Pressable>
              );
            })}
          </GlassCard>
        ) : (
          debts.map((d) => {
            const remaining = Math.max(0, d.amount - d.settledAmount);
            const isArch = archivedIds.includes(d.id);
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

                  <View style={{ alignItems: rtl ? 'flex-start' : 'flex-end', gap: 5 }}>
                    <Text style={[styles.debtAmt, { color: theme.text }]}>
                      {formatMoney(remaining, d.currency)}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Pressable
                        onPress={() => toggleArchive(d.id)}
                        hitSlop={8}
                        style={[styles.archBtn, { borderColor: theme.glassBorder }]}
                      >
                        {isArch ? (
                          <ArchiveRestore size={13} color={theme.primary} />
                        ) : (
                          <Archive size={13} color={theme.textMuted} />
                        )}
                      </Pressable>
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
  header: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 8 },
  headerActions: { alignItems: 'center', gap: 6, flexShrink: 1 },
  exportTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 22 },
  addBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14 },
  addBtnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 12.5 },
  segmentCard: { marginBottom: 10, padding: 0 },
  segmentRow: { gap: 6 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolsRow: {
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 12,
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  toolText: { fontFamily: FONTS.bold, fontSize: 12 },
  inlineSearchBox: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 14,
    paddingVertical: 2,
  },
  summaryCard: { marginBottom: 14 },
  summaryLabel: { fontFamily: FONTS.bold, fontSize: 13 },
  summaryAmount: { fontFamily: FONTS.bold, fontSize: 28, marginTop: 4 },
  emptyInner: { alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  emptyText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  tableCard: { padding: 0 },
  tableRow: {
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    gap: 6,
  },
  tableHeader: { opacity: 0.9 },
  thCell: { fontFamily: FONTS.bold, fontSize: 12 },
  tdCell: { fontFamily: FONTS.regular, fontSize: 13 },
  debtCard: { marginBottom: 10 },
  debtRow: { alignItems: 'center', gap: 12 },
  personTitle: { fontFamily: FONTS.bold, fontSize: 16 },
  subTitle: { fontFamily: FONTS.regular, fontSize: 13 },
  note: { fontFamily: FONTS.regular, fontSize: 12 },
  debtAmt: { fontFamily: FONTS.bold, fontSize: 16 },
  archBtn: {
    padding: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
});
