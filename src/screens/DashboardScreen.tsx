import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  HandCoins,
  Moon,
  Sparkles,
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
  onOpenAi: () => void;
}

export const DashboardScreen: React.FC<Props> = ({ onOpenAdd, onSelectTx, onGoToTab, onOpenAi }) => {
  const {
    user,
    theme,
    themeMode,
    toggleTheme,
    rtl,
    language,
    t,
    wallets,
    activeWallets,
    transactions,
    hideAmounts,
    toggleHideAmounts,
    formatMoney,
  } = useApp();
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [dayOffset, setDayOffset] = useState(0); // shifts the 5-day window left/right
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [nowTime, setNowTime] = useState(() => new Date());
  const dateScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dayNames = useMemo(() => {
    if (language === 'ku') {
      return ['1 شەممە', '2 شەممە', '3 شەممە', '4 شەممە', '5 شەممە', 'هەینی', 'شەممە'];
    }
    if (language === 'ar') {
      return ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    }
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  }, [language]);

  // 31-day swipeable strip centered around today + dayOffset; 5 squares visible at once
  const dayItemWidth = useMemo(() => {
    const usable = Math.min(width, 720) - 64 - 24; // card padding + 4 gaps
    return Math.max(52, Math.floor(usable / 5));
  }, [width]);

  const calendarDays = useMemo(() => {
    const base = new Date();
    base.setDate(base.getDate() + dayOffset);
    const list: { key: string; dayNum: number; dayName: string; isToday: boolean }[] = [];
    const todayKey = new Date().toISOString().slice(0, 10);
    for (let i = -15; i <= 15; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      list.push({
        key,
        dayNum: d.getDate(),
        dayName: dayNames[d.getDay()],
        isToday: key === todayKey,
      });
    }
    return rtl ? [...list].reverse() : list;
  }, [dayOffset, dayNames, rtl]);

  useEffect(() => {
    if (!showDateFilter) return;
    const centerIndex = 13; // centers the 5-day window around today
    const x = centerIndex * (dayItemWidth + 6);
    const timer = setTimeout(() => {
      dateScrollRef.current?.scrollTo({ x, animated: false });
    }, 40);
    return () => clearTimeout(timer);
  }, [dayItemWidth, dayOffset, rtl, showDateFilter]);

  const filteredTransactions = useMemo(() => {
    if (!selectedDateKey) return transactions;
    return transactions.filter((tx) => tx.createdAt.slice(0, 10) === selectedDateKey);
  }, [transactions, selectedDateKey]);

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

    for (const tx of filteredTransactions) {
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
  }, [wallets, filteredTransactions]);

  const rawH = nowTime.getHours();
  const ampm = rawH >= 12 ? 'PM' : 'AM';
  const h12 = rawH % 12 === 0 ? 12 : rawH % 12;
  const timeString = `${String(h12).padStart(2, '0')}:${String(nowTime.getMinutes()).padStart(
    2,
    '0'
  )} ${ampm}`;
  const headerDateLabel = selectedDateKey ?? new Date().toISOString().slice(0, 10);

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <ResponsiveContainer>
        {/* Top Greeting Header (Single Line, Clean Text) */}
        <View style={[styles.headerRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.greetingSingleRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.helloText, { color: theme.textSecondary }]}>
              {t('hello')}
            </Text>
            <Text style={[styles.userName, { color: theme.text }]}>
              {user?.fullName}
            </Text>
          </View>

          <View style={[styles.headerActions, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Pressable
              onPress={onOpenAi}
              style={[
                styles.aiHeaderBtn,
                { backgroundColor: theme.primarySoft, borderColor: theme.primary },
                { flexDirection: rtl ? 'row-reverse' : 'row' },
              ]}
            >
              <Sparkles size={15} color={theme.primary} />
              <Text style={[styles.aiHeaderText, { color: theme.primary }]}>
                {language === 'ar' ? 'الذكاء الاصطناعي' : language === 'en' ? 'AI Chat' : 'زیرەکی دەستکرد'}
              </Text>
            </Pressable>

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
        </View>

        {/* 5-Day Date Filter Bar (Shown only when Calendar icon is tapped) */}
        {showDateFilter && (
          <GlassCard style={styles.dateFilterCard}>
            <View style={[styles.dateTopBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={[styles.timeBadgeRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Clock size={14} color={theme.primary} />
                <Text style={[styles.timeText, { color: theme.text }]}>
                  {timeString} • {headerDateLabel}
                </Text>
              </View>

              <View style={[styles.dateNavGroup, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Pressable
                  onPress={() => {
                    const todayKey = new Date().toISOString().slice(0, 10);
                    setDayOffset(0);
                    setSelectedDateKey(todayKey);
                    const centerIndex = 13;
                    dateScrollRef.current?.scrollTo({
                      x: centerIndex * (dayItemWidth + 6),
                      animated: true,
                    });
                  }}
                  style={[
                    styles.allDaysBtn,
                    {
                      backgroundColor:
                        selectedDateKey === new Date().toISOString().slice(0, 10)
                          ? theme.primary
                          : theme.primarySoft,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color:
                        selectedDateKey === new Date().toISOString().slice(0, 10)
                          ? '#FFFFFF'
                          : theme.primary,
                      fontFamily: FONTS.bold,
                      fontSize: 11,
                    }}
                  >
                    {t('todayBtn')}
                  </Text>
                </Pressable>
                {selectedDateKey && (
                  <Pressable
                    onPress={() => setSelectedDateKey(null)}
                    style={[styles.allDaysBtn, { backgroundColor: theme.primarySoft }]}
                  >
                    <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 11 }}>
                      {t('filterAll')}
                    </Text>
                  </Pressable>
                )}
                <Pressable
                  onPress={() => setDayOffset((d) => d + (rtl ? 5 : -5))}
                  style={[styles.navArrowBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                >
                  {rtl ? <ChevronRight size={16} color={theme.text} /> : <ChevronLeft size={16} color={theme.text} />}
                </Pressable>
                <Pressable
                  onPress={() => setDayOffset((d) => d + (rtl ? -5 : 5))}
                  style={[styles.navArrowBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                >
                  {rtl ? <ChevronLeft size={16} color={theme.text} /> : <ChevronRight size={16} color={theme.text} />}
                </Pressable>
              </View>
            </View>

            <ScrollView
              ref={dateScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={dayItemWidth + 6}
              decelerationRate="fast"
              onLayout={() => {
                const centerIndex = 13;
                dateScrollRef.current?.scrollTo({
                  x: centerIndex * (dayItemWidth + 6),
                  animated: false,
                });
              }}
              contentContainerStyle={styles.fiveDayRow}
            >
              {calendarDays.map((day) => {
                const active = selectedDateKey === day.key;
                return (
                  <Pressable
                    key={day.key}
                    onPress={() => setSelectedDateKey(active ? null : day.key)}
                    style={[
                      styles.daySquare,
                      {
                        width: dayItemWidth,
                        backgroundColor: active
                          ? theme.primary
                          : day.isToday
                          ? theme.primarySoft
                          : theme.inputBg,
                        borderColor: active || day.isToday ? theme.primary : theme.glassBorder,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.dayNameText,
                        { color: active ? '#FFFFFF' : theme.textSecondary },
                      ]}
                    >
                      {day.dayName}
                    </Text>
                    <Text
                      style={[
                        styles.dayNumText,
                        { color: active ? '#FFFFFF' : theme.text },
                      ]}
                    >
                      {day.dayNum}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </GlassCard>
        )}

        {/* Total Balance Liquid Glass Hero Card */}
        <GlassCard strong style={styles.heroCard}>
          <View style={[styles.heroTopRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.heroLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
              {t('totalBalance')}
            </Text>
            <View style={[styles.heroIconActions, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Pressable
                onPress={() => setShowDateFilter((v) => !v)}
                hitSlop={10}
                style={styles.eyeBtn}
              >
                <Calendar
                  size={18}
                  color={showDateFilter || selectedDateKey ? theme.primary : theme.textMuted}
                />
              </Pressable>
              <Pressable
                onPress={toggleHideAmounts}
                hitSlop={10}
                style={styles.eyeBtn}
              >
                {hideAmounts ? (
                  <EyeOff size={18} color={theme.textMuted} />
                ) : (
                  <Eye size={18} color={theme.textMuted} />
                )}
              </Pressable>
            </View>
          </View>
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

        {/* Payment Wallets: Unified Liquid Glass Container (hidden when only Cash is active) */}
        {activeWallets.some((w) => w.walletId !== 'cash') && (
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
              {activeWallets.map((w, idx) => {
                const meta = WALLET_META[w.walletId];
                const logoSource = WALLET_LOGOS[w.walletId];
                const isLastOddMobile = !isTablet && activeWallets.length % 2 === 1 && idx === activeWallets.length - 1;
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
        )}

        {/* Recent Activity */}
        <View style={[styles.sectionHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('recentActivity')}</Text>
          <Pressable onPress={() => onGoToTab('history')}>
            <Text style={[styles.seeAll, { color: theme.primary }]}>{t('seeAll')}</Text>
          </Pressable>
        </View>

        {filteredTransactions.length === 0 ? (
          <GlassCard>
            <View style={styles.emptyInner}>
              <Text style={[styles.emptyTitle, { color: theme.text }]}>{t('noTransactions')}</Text>
              <Text style={[styles.emptySub, { color: theme.textSecondary }]}>
                {t('startAdding')}
              </Text>
            </View>
          </GlassCard>
        ) : (
          filteredTransactions.slice(0, 6).map((tx) => (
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
  greetingSingleRow: {
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  helloText: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 24 },
  userName: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 24 },
  headerActions: {
    alignItems: 'center',
    gap: 8,
  },
  aiHeaderBtn: {
    height: 38,
    paddingHorizontal: 11,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  aiHeaderText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  themeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateFilterCard: {
    marginBottom: 14,
  },
  dateTopBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  timeBadgeRow: {
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    lineHeight: 18,
  },
  dateNavGroup: {
    alignItems: 'center',
    gap: 6,
  },
  allDaysBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  navArrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fiveDayRow: {
    flexDirection: 'row',
    gap: 6,
  },
  daySquare: {
    borderRadius: 15,
    borderWidth: 1,
    paddingVertical: 9,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dayNameText: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    lineHeight: 15,
  },
  dayNumText: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  heroCard: { marginBottom: 18 },
  heroTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroIconActions: {
    alignItems: 'center',
    gap: 10,
  },
  eyeBtn: {
    padding: 4,
  },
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
  emptyInner: { alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  emptyTitle: { fontFamily: FONTS.bold, fontSize: 16, marginBottom: 4, lineHeight: 24, textAlign: 'center' },
  emptySub: { fontFamily: FONTS.regular, fontSize: 13, textAlign: 'center', lineHeight: 20 },
});
