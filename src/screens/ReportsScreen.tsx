import React, { useMemo, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient as SvgGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { Banknote, BarChart3, Clock, FileSpreadsheet, FileText, SlidersHorizontal } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, ResponsiveContainer } from '../components/LiquidGlass';
import { TransactionRow } from '../components/TransactionRow';
import { HistoryScreen } from './HistoryScreen';
import {
  exportTransactionsExcelCsv,
  exportTransactionsPrintableHtml,
} from '../services/reportExport';
import { FONTS, WALLET_LOGOS, WALLET_META } from '../theme/theme';
import { Transaction } from '../types';

type RangeFilter = 'today' | 'week' | 'month' | 'all' | 'custom';

interface Props {
  onSelectTx: (tx: Transaction) => void;
  initialSubTab?: 'charts' | 'history';
}

export const ReportsScreen: React.FC<Props> = ({ onSelectTx, initialSubTab = 'charts' }) => {
  const { theme, rtl, language, t, transactions, activeWallets, systemCurrency, formatMoney, getCategoryLabel } = useApp();
  const [subTab, setSubTab] = useState<'charts' | 'history'>(initialSubTab);
  const [range, setRange] = useState<RangeFilter>('today');
  const [showTypeFilter, setShowTypeFilter] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense' | 'transfer'>('all');
  const [customFrom, setCustomFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const { width } = useWindowDimensions();
  const chartWidth = Math.min(width - 64, 620);

  const filteredTx = useMemo(() => {
    let list = transactions;
    if (range === 'today') {
      const now = new Date();
      list = list.filter((tx) => {
        const d = new Date(tx.createdAt);
        return (
          d.getFullYear() === now.getFullYear() &&
          d.getMonth() === now.getMonth() &&
          d.getDate() === now.getDate()
        );
      });
    } else if (range === 'custom') {
      list = list.filter((tx) => {
        const d = tx.createdAt.slice(0, 10);
        return (!customFrom || d >= customFrom) && (!customTo || d <= customTo);
      });
    } else if (range === 'week' || range === 'month') {
      const now = new Date();
      const nowMs = now.getTime();
      const cutoff = new Date(nowMs);
      if (range === 'week') {
        cutoff.setTime(nowMs - 7 * 24 * 60 * 60 * 1000);
      } else {
        cutoff.setMonth(cutoff.getMonth() - 1);
      }
      const cutoffMs = cutoff.getTime();
      list = list.filter((tx) => {
        const txMs = new Date(tx.createdAt).getTime();
        return !Number.isNaN(txMs) && txMs >= cutoffMs && txMs <= nowMs;
      });
    }
    if (typeFilter !== 'all') {
      list = list.filter((tx) => tx.type === typeFilter);
    }
    return list;
  }, [transactions, range, customFrom, customTo, typeFilter]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let owedToMe = 0;
    let iOwe = 0;

    for (const tx of filteredTx) {
      if (tx.currency !== systemCurrency) continue;
      const fee = tx.feeAmount ?? 0;
      if (tx.type === 'income') income += Math.max(0, tx.amount - fee);
      else if (tx.type === 'expense') expense += tx.amount;
      else if (tx.type === 'transfer' && fee > 0) expense += fee;
      else if (tx.type === 'debt_given' && !tx.isSettled) {
        owedToMe += Math.max(0, tx.amount - tx.settledAmount);
      } else if (tx.type === 'debt_taken' && !tx.isSettled) {
        iOwe += Math.max(0, tx.amount - tx.settledAmount);
      }
    }

    const total = income + expense + owedToMe + iOwe;
    return { income, expense, owedToMe, iOwe, net: income - expense, total };
  }, [filteredTx, systemCurrency]);

  // Donut Chart Segments
  const donutSize = 158;
  const strokeWidth = 20;
  const radius = (donutSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const donutSegments = useMemo(() => {
    const raw = [
      { key: 'income', label: t('income'), value: summary.income, color: theme.success },
      { key: 'expense', label: t('expense'), value: summary.expense, color: theme.danger },
      { key: 'owedToMe', label: t('owedToMe'), value: summary.owedToMe, color: theme.warning },
      { key: 'iOwe', label: t('iOwe'), value: summary.iOwe, color: theme.info },
    ];
    if (summary.total <= 0) return [];
    let offset = 0;
    return raw
      .filter((s) => s.value > 0)
      .map((s) => {
        const pct = s.value / summary.total;
        const len = pct * circumference;
        const seg = { ...s, pct, len, offset };
        offset += len;
        return seg;
      });
  }, [summary, circumference, theme, t]);

  // 7-Day Line Chart Data
  const weeklyData = useMemo(() => {
    const days: { label: string; income: number; expense: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      let inc = 0;
      let exp = 0;
      for (const tx of transactions) {
        if (tx.currency !== systemCurrency) continue;
        if (tx.createdAt.slice(0, 10) === dayKey) {
          if (tx.type === 'income') inc += tx.amount;
          else if (tx.type === 'expense') exp += tx.amount;
        }
      }
      days.push({
        label: `${d.getDate()}/${d.getMonth() + 1}`,
        income: inc,
        expense: exp,
      });
    }
    const maxVal = Math.max(1, ...days.flatMap((d) => [d.income, d.expense]));
    return { days, maxVal };
  }, [transactions, systemCurrency]);

  const buildLinePath = (values: number[], maxVal: number, w: number, h: number) => {
    if (values.length === 0) return '';
    const padX = 14;
    const padY = 14;
    const usableW = Math.max(1, w - padX * 2);
    const usableH = Math.max(1, h - padY * 2);
    return values
      .map((v, i) => {
        const x = padX + (i / Math.max(1, values.length - 1)) * usableW;
        const y = padY + usableH - (v / maxVal) * usableH;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const buildAreaPath = (values: number[], maxVal: number, w: number, h: number) => {
    const line = buildLinePath(values, maxVal, w, h);
    if (!line) return '';
    const padX = 14;
    const lastX = w - padX;
    return `${line} L ${lastX.toFixed(1)} ${h} L ${padX} ${h} Z`;
  };

  // Top Categories Breakdown
  const topCategories = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of filteredTx) {
      if (tx.currency !== systemCurrency || tx.type === 'transfer') continue;
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
    }
    const arr = Array.from(map.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    const maxAmt = Math.max(1, ...arr.map((a) => a.amount));
    return { arr, maxAmt };
  }, [filteredTx, systemCurrency]);

  const totalWalletBalance = useMemo(
    () =>
      activeWallets.reduce(
        (acc, w) => acc + Math.max(0, systemCurrency === 'USD' ? w.balanceUSD : w.balanceIQD),
        0
      ),
    [activeWallets, systemCurrency]
  );

  const movementMetrics = useMemo(() => {
    let transferTotal = 0;
    let feeTotal = 0;
    let largestExpense = 0;
    let countIncome = 0;
    let countExpense = 0;
    let countTransfer = 0;

    const perWallet: Record<
      string,
      { income: number; expense: number; transferIn: number; transferOut: number; count: number }
    > = {};
    for (const w of activeWallets) {
      perWallet[w.walletId] = { income: 0, expense: 0, transferIn: 0, transferOut: 0, count: 0 };
    }

    for (const tx of filteredTx) {
      if (tx.currency !== systemCurrency) continue;
      const fee = tx.feeAmount ?? 0;
      feeTotal += fee;

      if (!perWallet[tx.walletId]) {
        perWallet[tx.walletId] = { income: 0, expense: 0, transferIn: 0, transferOut: 0, count: 0 };
      }
      perWallet[tx.walletId].count += 1;

      if (tx.type === 'income') {
        countIncome += 1;
        perWallet[tx.walletId].income += Math.max(0, tx.amount - fee);
      } else if (tx.type === 'expense') {
        countExpense += 1;
        if (tx.amount > largestExpense) largestExpense = tx.amount;
        perWallet[tx.walletId].expense += tx.amount;
      } else if (tx.type === 'transfer') {
        countTransfer += 1;
        transferTotal += tx.amount;
        perWallet[tx.walletId].transferOut += tx.amount + fee;
        if (tx.toWalletId) {
          if (!perWallet[tx.toWalletId]) {
            perWallet[tx.toWalletId] = { income: 0, expense: 0, transferIn: 0, transferOut: 0, count: 0 };
          }
          perWallet[tx.toWalletId].transferIn += tx.amount;
          perWallet[tx.toWalletId].count += 1;
        }
      }
    }

    const maxWalletFlow = Math.max(
      1,
      ...Object.values(perWallet).map((v) => Math.max(v.income + v.transferIn, v.expense + v.transferOut))
    );

    return {
      totalCount: filteredTx.length,
      countIncome,
      countExpense,
      countTransfer,
      transferTotal,
      feeTotal,
      largestExpense,
      perWallet,
      maxWalletFlow,
    };
  }, [filteredTx, activeWallets, systemCurrency]);

  const lineH = 140;
  const incomeLine = buildLinePath(
    weeklyData.days.map((d) => d.income),
    weeklyData.maxVal,
    chartWidth,
    lineH
  );
  const incomeArea = buildAreaPath(
    weeklyData.days.map((d) => d.income),
    weeklyData.maxVal,
    chartWidth,
    lineH
  );
  const expenseLine = buildLinePath(
    weeklyData.days.map((d) => d.expense),
    weeklyData.maxVal,
    chartWidth,
    lineH
  );

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ResponsiveContainer>
        <View style={[styles.headerExportRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.pageTitle, { color: theme.text, marginBottom: 0 }]}>
            {t('reportsTitle')}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Pressable
              onPress={() => setShowTypeFilter((v) => !v)}
              style={[
                styles.exportChip,
                {
                  backgroundColor:
                    showTypeFilter || typeFilter !== 'all' ? theme.primarySoft : theme.inputBg,
                  borderColor:
                    showTypeFilter || typeFilter !== 'all' ? theme.primary : theme.glassBorder,
                },
              ]}
            >
              <SlidersHorizontal
                size={14}
                color={showTypeFilter || typeFilter !== 'all' ? theme.primary : theme.textSecondary}
              />
            </Pressable>
            <Pressable
              onPress={() =>
                exportTransactionsExcelCsv(filteredTx, undefined, language).catch(() =>
                  Alert.alert(t('reportsTitle'), t('syncError'))
                )
              }
              style={[
                styles.exportChip,
                { backgroundColor: theme.successSoft, borderColor: theme.success + '55' },
              ]}
            >
              <FileSpreadsheet size={14} color={theme.success} />
              <Text style={[styles.exportChipText, { color: theme.success }]}>Excel</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const todayStr = new Date().toISOString().slice(0, 10);
                const basePeriod =
                  range === 'today'
                    ? `${t('rangeToday')} (${todayStr})`
                    : range === 'week'
                    ? t('rangeWeek')
                    : range === 'month'
                    ? t('rangeMonth')
                    : range === 'custom'
                    ? `${customFrom || '...'} → ${customTo || '...'}`
                    : t('rangeAll');
                const typeTag =
                  typeFilter === 'income'
                    ? ` • ${t('typeIncome')}`
                    : typeFilter === 'expense'
                    ? ` • ${t('typeExpense')}`
                    : typeFilter === 'transfer'
                    ? ` • ${t('typeTransfer')}`
                    : '';
                exportTransactionsPrintableHtml(
                  filteredTx,
                  t('reportsTitle'),
                  language,
                  `${basePeriod}${typeTag}`
                ).catch(() => Alert.alert(t('reportsTitle'), t('syncError')));
              }}
              style={[
                styles.exportChip,
                { backgroundColor: theme.primarySoft, borderColor: theme.primary + '55' },
              ]}
            >
              <FileText size={14} color={theme.primary} />
              <Text style={[styles.exportChipText, { color: theme.primary }]}>PDF</Text>
            </Pressable>
          </View>
        </View>

        {showTypeFilter && (
          <GlassCard style={[styles.rangeCard, { marginBottom: 10 }]}>
            <View style={[styles.rangeFixedRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              {(
                [
                  { id: 'all', label: t('filterAll'), color: theme.primary },
                  { id: 'income', label: t('typeIncome'), color: theme.success },
                  { id: 'expense', label: t('typeExpense'), color: theme.danger },
                  { id: 'transfer', label: t('typeTransfer'), color: theme.info },
                ] as const
              ).map((opt) => {
                const active = typeFilter === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setTypeFilter(opt.id)}
                    style={[
                      styles.rangeBtnPill,
                      active && { backgroundColor: opt.color },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                      style={{
                        color: active ? '#FFFFFF' : theme.text,
                        fontFamily: FONTS.bold,
                        fontSize: 12,
                        textAlign: 'center',
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </GlassCard>
        )}

        {/* Sub-tab Switcher: Charts vs History */}
        <GlassCard style={styles.rangeCard}>
          <View style={[styles.rangeRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {(
              [
                {
                  id: 'charts',
                  label: t('tabCharts'),
                  icon: (c: string) => <BarChart3 size={15} color={c} />,
                },
                {
                  id: 'history',
                  label: t('filterAll') === 'هەمووی' ? 'مێژوو' : t('filterAll') === 'الكل' ? 'السجل' : 'History',
                  icon: (c: string) => <Clock size={15} color={c} />,
                },
              ] as const
            ).map((st) => {
              const active = subTab === st.id;
              return (
                <Pressable
                  key={st.id}
                  onPress={() => setSubTab(st.id)}
                  style={[
                    styles.subTabBtn,
                    { flexDirection: rtl ? 'row-reverse' : 'row' },
                    active && { backgroundColor: theme.primary },
                  ]}
                >
                  {st.icon(active ? '#FFFFFF' : theme.text)}
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : theme.text,
                      fontFamily: FONTS.bold,
                      fontSize: 13,
                      lineHeight: 20,
                    }}
                  >
                    {st.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        {subTab === 'history' ? (
          <HistoryScreen onSelectTx={onSelectTx} />
        ) : (
          <>
                {/* Time Range Selector (Defaults to Today + Custom) */}
            <GlassCard style={styles.rangeCard}>
              <View style={[styles.rangeFixedRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {(
                  [
                    { id: 'today', label: t('rangeToday') },
                    { id: 'week', label: t('rangeWeek') },
                    { id: 'month', label: t('rangeMonth') },
                    { id: 'all', label: t('rangeAll') },
                    { id: 'custom', label: t('rangeCustom') },
                  ] as { id: RangeFilter; label: string }[]
                ).map((r) => {
                  const active = range === r.id;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => setRange(r.id)}
                      style={[styles.rangeBtnPill, active && { backgroundColor: theme.primary }]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.75}
                        style={{
                          color: active ? '#FFFFFF' : theme.text,
                          fontFamily: FONTS.bold,
                          fontSize: 11.5,
                          lineHeight: 16,
                          textAlign: 'center',
                        }}
                      >
                        {r.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {range === 'custom' && (
                <View style={[styles.customRangeRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, fontSize: 11, textAlign: rtl ? 'right' : 'left' }}>
                      {t('fromDateLabel')}
                    </Text>
                    <TextInput
                      value={customFrom}
                      onChangeText={setCustomFrom}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.dateInput,
                        { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder },
                      ]}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, fontSize: 11, textAlign: rtl ? 'right' : 'left' }}>
                      {t('toDateLabel')}
                    </Text>
                    <TextInput
                      value={customTo}
                      onChangeText={setCustomTo}
                      placeholder="YYYY-MM-DD"
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.dateInput,
                        { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder },
                      ]}
                    />
                  </View>
                </View>
              )}
            </GlassCard>

        {/* 0. Detailed Movement KPIs Grid */}
        <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          {[
            {
              label:
                language === 'ku'
                  ? 'ژمارەی جووڵەکان'
                  : language === 'ar'
                  ? 'عدد الحركات'
                  : 'Movements',
              val: `${movementMetrics.totalCount}`,
              sub: `${movementMetrics.countIncome}↑ • ${movementMetrics.countExpense}↓ • ${movementMetrics.countTransfer}⇄`,
              bg: theme.primarySoft,
              color: theme.primary,
            },
            {
              label: t('typeTransfer'),
              val: formatMoney(movementMetrics.transferTotal, systemCurrency),
              sub: `${movementMetrics.countTransfer} ${language === 'ku' ? 'جار' : language === 'ar' ? 'مرة' : 'tx'}`,
              bg: theme.infoSoft,
              color: theme.info,
            },
            {
              label:
                language === 'ku'
                  ? 'کۆی عمولەکان'
                  : language === 'ar'
                  ? 'مجموع العمولات'
                  : 'Total Fees',
              val: formatMoney(movementMetrics.feeTotal, systemCurrency),
              sub: language === 'ku' ? 'عمولەی ناردن' : language === 'ar' ? 'عمولات' : 'Commissions',
              bg: theme.warningSoft,
              color: theme.warning,
            },
            {
              label:
                language === 'ku'
                  ? 'گەورەترین خەرجی'
                  : language === 'ar'
                  ? 'أكبر مصروف'
                  : 'Largest Expense',
              val: formatMoney(movementMetrics.largestExpense, systemCurrency),
              sub: t('typeExpense'),
              bg: theme.dangerSoft,
              color: theme.danger,
            },
          ].map((kpi) => (
            <View
              key={kpi.label}
              style={{
                width: '48.4%',
                borderRadius: 16,
                padding: 12,
                borderWidth: 1,
                borderColor: `${kpi.color}38`,
                backgroundColor: kpi.bg,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3,
              }}
            >
              <Text style={{ fontFamily: FONTS.bold, fontSize: 11.5, color: kpi.color, textAlign: 'center' }}>
                {kpi.label}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={{ fontFamily: FONTS.bold, fontSize: 15, color: theme.text, textAlign: 'center' }}
              >
                {kpi.val}
              </Text>
              <Text style={{ fontFamily: FONTS.regular, fontSize: 10.5, color: theme.textMuted, textAlign: 'center' }}>
                {kpi.sub}
              </Text>
            </View>
          ))}
        </View>

        {/* 1. Donut Chart Overview */}
        <GlassCard strong style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
            {t('overviewChart')}
          </Text>

          <View style={[styles.donutWrap, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={{ width: donutSize, height: donutSize, alignItems: 'center', justifyContent: 'center' }}>
              <Svg width={donutSize} height={donutSize}>
                <G rotation="-90" origin={`${donutSize / 2}, ${donutSize / 2}`}>
                  <Circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={radius}
                    stroke={theme.inputBg}
                    strokeWidth={strokeWidth}
                    fill="transparent"
                  />
                  {donutSegments.map((seg) => (
                    <Circle
                      key={seg.key}
                      cx={donutSize / 2}
                      cy={donutSize / 2}
                      r={radius}
                      stroke={seg.color}
                      strokeWidth={strokeWidth}
                      strokeDasharray={`${seg.len} ${circumference}`}
                      strokeDashoffset={-seg.offset}
                      strokeLinecap="round"
                      fill="transparent"
                    />
                  ))}
                </G>
              </Svg>
              <View style={styles.donutCenter}>
                <Text style={[styles.netLabel, { color: theme.textMuted }]}>{t('netFlow')}</Text>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.netVal,
                    { color: summary.net >= 0 ? theme.success : theme.danger },
                  ]}
                >
                  {formatMoney(summary.net, systemCurrency)}
                </Text>
              </View>
            </View>

            {/* Legend */}
            <View style={styles.legendCol}>
              {[
                { label: t('income'), val: summary.income, color: theme.success },
                { label: t('expense'), val: summary.expense, color: theme.danger },
                { label: t('owedToMe'), val: summary.owedToMe, color: theme.warning },
                { label: t('iOwe'), val: summary.iOwe, color: theme.info },
              ].map((item) => (
                <View
                  key={item.label}
                  style={[styles.legendRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
                >
                  <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                  <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                    <Text style={[styles.legendLabel, { color: theme.textSecondary }]}>
                      {item.label}
                    </Text>
                    <Text style={[styles.legendVal, { color: theme.text }]}>
                      {formatMoney(item.val, systemCurrency)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </GlassCard>

        {/* 2. 7-Day Line & Area Chart */}
        <GlassCard style={styles.card}>
          <View style={[styles.chartHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0 }]}>
              {t('weeklyTrend')}
            </Text>
            <View style={[styles.miniLegend, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={[styles.miniLegItem, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <View style={[styles.legendDot, { backgroundColor: theme.success }]} />
                <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, fontSize: 11 }}>
                  {t('income')}
                </Text>
              </View>
              <View style={[styles.miniLegItem, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <View style={[styles.legendDot, { backgroundColor: theme.danger }]} />
                <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, fontSize: 11 }}>
                  {t('expense')}
                </Text>
              </View>
            </View>
          </View>

          <Svg width={chartWidth} height={lineH} style={{ marginTop: 10 }}>
            <Defs>
              <SvgGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={theme.success} stopOpacity="0.35" />
                <Stop offset="1" stopColor={theme.success} stopOpacity="0.0" />
              </SvgGradient>
            </Defs>
            {!!incomeArea && <Path d={incomeArea} fill="url(#incGrad)" />}
            {!!incomeLine && (
              <Path d={incomeLine} stroke={theme.success} strokeWidth={3} fill="none" strokeLinecap="round" />
            )}
            {!!expenseLine && (
              <Path d={expenseLine} stroke={theme.danger} strokeWidth={3} fill="none" strokeLinecap="round" />
            )}
          </Svg>

          <View style={styles.axisRow}>
            {weeklyData.days.map((d) => (
              <Text key={d.label} style={[styles.axisText, { color: theme.textMuted }]}>
                {d.label}
              </Text>
            ))}
          </View>
        </GlassCard>

        {/* 3. Top Categories Bar Chart */}
        <GlassCard style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
            {t('topCategories')}
          </Text>

          {topCategories.arr.length === 0 ? (
            <Text style={{ color: theme.textMuted, fontFamily: FONTS.regular, fontSize: 13, textAlign: 'center' }}>
              {t('noTransactions')}
            </Text>
          ) : (
            <View style={{ gap: 12 }}>
              {topCategories.arr.map((cat) => {
                const pct = Math.round((cat.amount / topCategories.maxAmt) * 100);
                return (
                  <View key={cat.name} style={{ gap: 5 }}>
                    <View style={[styles.barHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 13 }}>
                        {getCategoryLabel(cat.name)}
                      </Text>
                      <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 13 }}>
                        {formatMoney(cat.amount, systemCurrency)}
                      </Text>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: theme.inputBg }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${Math.max(8, pct)}%`,
                            backgroundColor: theme.primary,
                            alignSelf: rtl ? 'flex-end' : 'flex-start',
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </GlassCard>

        {/* 4. Wallet Distribution */}
        <GlassCard style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
            {t('walletShare')}
          </Text>
          <View style={{ gap: 12 }}>
            {activeWallets.map((w) => {
              const meta = WALLET_META[w.walletId];
              const logoSource = WALLET_LOGOS[w.walletId];
              const wBal = Math.max(0, systemCurrency === 'USD' ? w.balanceUSD : w.balanceIQD);
              const pct = totalWalletBalance > 0 ? Math.round((wBal / totalWalletBalance) * 100) : 0;
              return (
                <View key={w.walletId} style={[styles.walletRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  {logoSource ? (
                    <Image source={logoSource} style={styles.walletLogo} resizeMode="cover" />
                  ) : (
                    <View style={[styles.cashBadge, { backgroundColor: `${meta.accent}24` }]}>
                      <Banknote size={18} color={meta.accent} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 5 }}>
                    <View style={[styles.barHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 13 }}>
                        {formatMoney(systemCurrency === 'USD' ? w.balanceUSD : w.balanceIQD, systemCurrency)}
                      </Text>
                      <Text style={{ color: meta.accent, fontFamily: FONTS.bold, fontSize: 12 }}>
                        {pct}%
                      </Text>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: theme.inputBg }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${Math.max(pct > 0 ? 6 : 0, pct)}%`,
                            backgroundColor: meta.accent,
                            alignSelf: rtl ? 'flex-end' : 'flex-start',
                          },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </GlassCard>

        {/* 5. Per-Wallet Movement Activity */}
        <GlassCard style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
            {language === 'ku'
              ? 'جووڵەکان بەپێی جزدان و پەیمێنت'
              : language === 'ar'
              ? 'الحركات حسب المحفظة وطريقة الدفع'
              : 'Movements by Wallet & Payment'}
          </Text>
          <View style={{ gap: 12 }}>
            {activeWallets.map((w) => {
              const meta = WALLET_META[w.walletId];
              const logoSource = WALLET_LOGOS[w.walletId];
              const flow = movementMetrics.perWallet[w.walletId] || {
                income: 0,
                expense: 0,
                transferIn: 0,
                transferOut: 0,
                count: 0,
              };
              const totalIn = flow.income + flow.transferIn;
              const totalOut = flow.expense + flow.transferOut;
              const inPct = Math.round((totalIn / movementMetrics.maxWalletFlow) * 100);
              const outPct = Math.round((totalOut / movementMetrics.maxWalletFlow) * 100);
              return (
                <View key={w.walletId} style={[styles.walletRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  {logoSource ? (
                    <Image source={logoSource} style={styles.walletLogo} resizeMode="cover" />
                  ) : (
                    <View style={[styles.cashBadge, { backgroundColor: `${meta.accent}24` }]}>
                      <Banknote size={18} color={meta.accent} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={[styles.barHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 13 }}>
                        {t(w.walletId)} ({flow.count})
                      </Text>
                      <Text style={{ color: theme.textSecondary, fontFamily: FONTS.bold, fontSize: 11 }}>
                        +{formatMoney(totalIn, systemCurrency)} / -{formatMoney(totalOut, systemCurrency)}
                      </Text>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: theme.inputBg, height: 6 }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${totalIn > 0 ? Math.max(6, inPct) : 0}%`,
                            backgroundColor: theme.success,
                            alignSelf: rtl ? 'flex-end' : 'flex-start',
                          },
                        ]}
                      />
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: theme.inputBg, height: 6 }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${totalOut > 0 ? Math.max(6, outPct) : 0}%`,
                            backgroundColor: theme.danger,
                            alignSelf: rtl ? 'flex-end' : 'flex-start',
                          },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </GlassCard>

        {/* 6. Filtered Movements Preview */}
        <GlassCard style={styles.card}>
          <View style={[styles.chartHead, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 10 }]}>
            <Text style={[styles.cardTitle, { color: theme.text, marginBottom: 0 }]}>
              {language === 'ku'
                ? 'دواین جووڵەکانی ئەم فلتەرە'
                : language === 'ar'
                ? 'أحدث الحركات في هذا الفلتر'
                : 'Recent Filtered Movements'}
            </Text>
            <Pressable onPress={() => setSubTab('history')}>
              <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12.5 }}>
                {t('seeAll')}
              </Text>
            </Pressable>
          </View>
          {filteredTx.length === 0 ? (
            <Text style={{ color: theme.textMuted, fontFamily: FONTS.regular, fontSize: 13, textAlign: 'center', paddingVertical: 10 }}>
              {t('noTransactions')}
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {filteredTx.slice(0, 5).map((tx) => (
                <TransactionRow key={tx.id} item={tx} onPress={() => onSelectTx(tx)} />
              ))}
            </View>
          )}
        </GlassCard>
          </>
        )}
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  headerExportRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  exportChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
  },
  exportChipText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, marginBottom: 12, lineHeight: 34 },
  rangeCard: { marginBottom: 14, padding: 0 },
  rangeRow: { gap: 6 },
  subTabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rangeFixedRow: {
    width: '100%',
    gap: 4,
    alignItems: 'center',
  },
  rangeBtnPill: {
    flex: 1,
    paddingHorizontal: 4,
    paddingVertical: 9,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customRangeRow: {
    gap: 10,
    marginTop: 12,
  },
  dateInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: FONTS.bold,
    fontSize: 12,
    textAlign: 'center',
  },
  card: { marginBottom: 14 },
  cardTitle: { fontFamily: FONTS.bold, fontSize: 16, marginBottom: 14, lineHeight: 24 },
  donutWrap: { alignItems: 'center', gap: 16 },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  netLabel: { fontFamily: FONTS.regular, fontSize: 10 },
  netVal: { fontFamily: FONTS.bold, fontSize: 12, textAlign: 'center' },
  legendCol: { flex: 1, gap: 8 },
  legendRow: { alignItems: 'center', gap: 8 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontFamily: FONTS.regular, fontSize: 11, lineHeight: 16 },
  legendVal: { fontFamily: FONTS.bold, fontSize: 13, lineHeight: 19 },
  chartHead: { alignItems: 'center', justifyContent: 'space-between' },
  miniLegend: { gap: 10 },
  miniLegItem: { alignItems: 'center', gap: 4 },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, paddingHorizontal: 6 },
  axisText: { fontFamily: FONTS.regular, fontSize: 10 },
  barHead: { justifyContent: 'space-between', alignItems: 'center' },
  barTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 4 },
  walletRow: { alignItems: 'center', gap: 10 },
  walletLogo: { width: 34, height: 34, borderRadius: 10 },
  cashBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
