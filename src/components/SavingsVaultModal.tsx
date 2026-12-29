import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowDownLeft, ArrowUpRight, Banknote, BarChart3, ChevronDown, ChevronUp, Landmark, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground, ModalHeaderBar } from './LiquidGlass';
import { FONTS, WALLET_LOGOS, WALLET_META } from '../theme/theme';
import { WalletId } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const SavingsVaultModal: React.FC<Props> = ({ visible, onClose }) => {
  const {
    theme,
    rtl,
    language,
    t,
    wallets,
    enabledWallets,
    savingsLogs,
    systemCurrency,
    formatMoney,
    addSavings,
    removeSavings,
  } = useApp();

  const [vaultTab, setVaultTab] = useState<'main' | 'reports'>('main');
  const [showMonthlyStats, setShowMonthlyStats] = useState(false);
  const [mode, setMode] = useState<'deposit' | 'withdraw' | null>(null);
  const [amountText, setAmountText] = useState('');
  const [walletId, setWalletId] = useState<WalletId>('cash');
  const [note, setNote] = useState('');
  const [reportRange, setReportRange] = useState<'today' | 'week' | 'month' | 'all' | 'custom'>('month');
  const [customFrom, setCustomFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    setVaultTab('main');
    setShowMonthlyStats(false);
    setMode(null);
    onClose();
  };

  const walletList: WalletId[] = useMemo(() => {
    const base = [...enabledWallets];
    if (!base.includes('cash')) base.unshift('cash');
    for (const w of wallets) {
      if ((w.balanceIQD !== 0 || w.balanceUSD !== 0) && !base.includes(w.walletId)) {
        base.push(w.walletId);
      }
    }
    return base;
  }, [enabledWallets, wallets]);

  const stats = useMemo(() => {
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth();
    let totalSaved = 0;
    let monthDeposited = 0;
    let monthWithdrawn = 0;

    const byWallet: Record<string, { dep: number; wit: number }> = {};
    for (const wid of walletList) {
      byWallet[wid] = { dep: 0, wit: 0 };
    }

    for (const entry of savingsLogs) {
      if (entry.currency !== systemCurrency) continue;
      if (entry.type === 'deposit') totalSaved += entry.amount;
      else totalSaved -= entry.amount;

      const d = new Date(entry.createdAt);
      const isThisMonth = d.getFullYear() === curY && d.getMonth() === curM;
      if (isThisMonth) {
        if (entry.type === 'deposit') monthDeposited += entry.amount;
        else monthWithdrawn += entry.amount;
      }

      if (!byWallet[entry.walletId]) byWallet[entry.walletId] = { dep: 0, wit: 0 };
      if (entry.type === 'deposit') byWallet[entry.walletId].dep += entry.amount;
      else byWallet[entry.walletId].wit += entry.amount;
    }

    return {
      totalSaved: Math.max(0, totalSaved),
      monthDeposited,
      monthWithdrawn,
      byWallet,
    };
  }, [savingsLogs, systemCurrency, walletList]);

  const visibleLogs = useMemo(() => {
    const now = new Date();
    const nowMs = now.getTime();
    return savingsLogs.filter((entry) => {
      if (entry.currency !== systemCurrency) return false;
      if (reportRange === 'today') {
        const d = new Date(entry.createdAt);
        return (
          d.getFullYear() === now.getFullYear() &&
          d.getMonth() === now.getMonth() &&
          d.getDate() === now.getDate()
        );
      }
      if (reportRange === 'week') {
        const tMs = new Date(entry.createdAt).getTime();
        return !Number.isNaN(tMs) && tMs >= nowMs - 7 * 24 * 60 * 60 * 1000;
      }
      if (reportRange === 'month') {
        const cutoff = new Date(nowMs);
        cutoff.setMonth(cutoff.getMonth() - 1);
        const tMs = new Date(entry.createdAt).getTime();
        return !Number.isNaN(tMs) && tMs >= cutoff.getTime();
      }
      if (reportRange === 'custom') {
        const d = entry.createdAt.slice(0, 10);
        return (!customFrom || d >= customFrom) && (!customTo || d <= customTo);
      }
      return true;
    });
  }, [savingsLogs, systemCurrency, reportRange, customFrom, customTo]);

  const reportStats = useMemo(() => {
    let deposited = 0;
    let withdrawn = 0;
    const perWallet: Record<string, { dep: number; wit: number; count: number }> = {};
    for (const wid of walletList) {
      perWallet[wid] = { dep: 0, wit: 0, count: 0 };
    }
    for (const entry of visibleLogs) {
      if (!perWallet[entry.walletId]) perWallet[entry.walletId] = { dep: 0, wit: 0, count: 0 };
      perWallet[entry.walletId].count += 1;
      if (entry.type === 'deposit') {
        deposited += entry.amount;
        perWallet[entry.walletId].dep += entry.amount;
      } else {
        withdrawn += entry.amount;
        perWallet[entry.walletId].wit += entry.amount;
      }
    }
    const maxFlow = Math.max(
      1,
      ...Object.values(perWallet).map((v) => Math.max(v.dep, v.wit))
    );
    return {
      deposited,
      withdrawn,
      net: deposited - withdrawn,
      count: visibleLogs.length,
      perWallet,
      maxFlow,
    };
  }, [visibleLogs, walletList]);

  const handleSubmit = async () => {
    if (!mode) return;
    const amt = parseFloat(amountText.replace(/,/g, '')) || 0;
    if (amt <= 0) {
      Alert.alert(t('fillAllFields'));
      return;
    }
    if (mode === 'deposit') {
      const wObj = wallets.find((x) => x.walletId === walletId);
      const wBal = wObj ? (systemCurrency === 'USD' ? wObj.balanceUSD : wObj.balanceIQD) : 0;
      if (amt > wBal) {
        const wName = t(walletId);
        Alert.alert(
          language === 'ku' ? 'باڵانس بەش ناکات' : language === 'ar' ? 'الرصيد غير كافٍ' : 'Insufficient Balance',
          language === 'ku'
            ? `بڕی پارەی ناو «${wName}» تەنها (${formatMoney(Math.max(0, wBal), systemCurrency)})ـە، ناتوانیت (${formatMoney(amt, systemCurrency)}) بخەیتە ناو قاسە!\n\nنابێت هیچ جزدان یان پەیمێنتێک بچێتە ناقس.`
            : language === 'ar'
            ? `الرصيد المتاح في «${wName}» هو (${formatMoney(Math.max(0, wBal), systemCurrency)}) فقط، لا يمكن إيداع (${formatMoney(amt, systemCurrency)}) في الخزنة!`
            : `Available balance in "${wName}" is only ${formatMoney(Math.max(0, wBal), systemCurrency)}, which cannot cover depositing ${formatMoney(amt, systemCurrency)}.`
        );
        return;
      }
    }
    if (mode === 'withdraw' && amt > stats.totalSaved) {
      Alert.alert(
        language === 'ku' ? 'قاسە' : language === 'ar' ? 'الخزنة' : 'Savings Vault',
        language === 'ku'
          ? 'بڕی ڕاکێشان لە پارەی ناو قاسەکە زیاترە!'
          : language === 'ar'
          ? 'مبلغ السحب أكبر من الرصيد الموجود في الخزنة!'
          : 'Withdraw amount exceeds vault balance!'
      );
      return;
    }
    setSaving(true);
    try {
      await addSavings({
        type: mode,
        amount: amt,
        currency: systemCurrency,
        walletId,
        note: note.trim(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setAmountText('');
      setNote('');
      setMode(null);
    } finally {
      setSaving(false);
    }
  };

  const titleText =
    language === 'ku'
      ? 'قاسە و پارەی پاشەکەوتکراو'
      : language === 'ar'
      ? 'الخزنة والمدخرات'
      : 'Savings Vault';

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <LiquidBackground>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ marginHorizontal: -16 }}>
              <ModalHeaderBar title={titleText} onClose={handleClose} />
            </View>

            {/* 2-Tab Navigation: Main (Dashboard) | Reports */}
            <GlassCard style={{ marginBottom: 14, padding: 0 }}>
              <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', gap: 6 }}>
                <Pressable
                  onPress={() => setVaultTab('main')}
                  style={[
                    styles.tabBtn,
                    { flexDirection: rtl ? 'row-reverse' : 'row' },
                    vaultTab === 'main' && { backgroundColor: theme.primary },
                  ]}
                >
                  <Landmark size={15} color={vaultTab === 'main' ? '#FFFFFF' : theme.text} />
                  <Text
                    style={{
                      fontFamily: FONTS.bold,
                      fontSize: 13,
                      color: vaultTab === 'main' ? '#FFFFFF' : theme.text,
                    }}
                  >
                    {t('tabHome')}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setVaultTab('reports')}
                  style={[
                    styles.tabBtn,
                    { flexDirection: rtl ? 'row-reverse' : 'row' },
                    vaultTab === 'reports' && { backgroundColor: theme.primary },
                  ]}
                >
                  <BarChart3 size={15} color={vaultTab === 'reports' ? '#FFFFFF' : theme.text} />
                  <Text
                    style={{
                      fontFamily: FONTS.bold,
                      fontSize: 13,
                      color: vaultTab === 'reports' ? '#FFFFFF' : theme.text,
                    }}
                  >
                    {language === 'ku' ? 'ڕاپۆرت' : language === 'ar' ? 'التقارير' : 'Reports'}
                  </Text>
                </Pressable>
              </View>
            </GlassCard>

            {vaultTab === 'main' ? (
              <>
            {/* Vault Balance Hero */}
            <GlassCard strong style={styles.heroCard}>
              <View style={[styles.heroHead, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: showMonthlyStats ? 12 : 0 }]}>
                <View style={[styles.vaultIconBox, { backgroundColor: theme.primarySoft }]}>
                  <Landmark size={26} color={theme.primary} />
                </View>
                <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: theme.textSecondary }}>
                    {language === 'ku'
                      ? 'کۆی پارەی ناو قاسە'
                      : language === 'ar'
                      ? 'إجمالي المدخرات في الخزنة'
                      : 'Total Saved in Vault'}
                  </Text>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 28, color: theme.text, marginTop: 2 }}>
                    {formatMoney(stats.totalSaved, systemCurrency)}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setShowMonthlyStats((v) => !v)}
                  hitSlop={8}
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: showMonthlyStats ? theme.primary : theme.inputBg,
                    borderWidth: 1,
                    borderColor: showMonthlyStats ? theme.primary : theme.glassBorder,
                  }}
                >
                  {showMonthlyStats ? (
                    <ChevronUp size={20} color="#FFFFFF" />
                  ) : (
                    <ChevronDown size={20} color={theme.primary} />
                  )}
                </Pressable>
              </View>

              {showMonthlyStats && (
              <View style={[styles.monthRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <View style={[styles.monthBox, { backgroundColor: theme.successSoft }]}>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: theme.success }}>
                    {language === 'ku'
                      ? 'زیادکراوی ئەم مانگە'
                      : language === 'ar'
                      ? 'إيداع هذا الشهر'
                      : 'Added This Month'}
                  </Text>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: theme.text }}>
                    +{formatMoney(stats.monthDeposited, systemCurrency)}
                  </Text>
                </View>
                <View style={[styles.monthBox, { backgroundColor: theme.dangerSoft }]}>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: theme.danger }}>
                    {language === 'ku'
                      ? 'ڕاکێشراوی ئەم مانگە'
                      : language === 'ar'
                      ? 'سحب هذا الشهر'
                      : 'Withdrawn This Month'}
                  </Text>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 14, color: theme.text }}>
                    -{formatMoney(stats.monthWithdrawn, systemCurrency)}
                  </Text>
                </View>
              </View>
              )}
            </GlassCard>

            {/* Deposit / Withdraw Form (Collapsible until user taps one) */}
            <GlassCard style={styles.sectionCard}>
              <View style={[styles.modeRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: mode ? 12 : 0 }]}>
                <Pressable
                  onPress={() => setMode((m) => (m === 'deposit' ? null : 'deposit'))}
                  style={[
                    styles.modeBtn,
                    {
                      backgroundColor: mode === 'deposit' ? theme.success : theme.inputBg,
                      borderColor: mode === 'deposit' ? theme.success : theme.glassBorder,
                    },
                  ]}
                >
                  <ArrowDownLeft size={16} color={mode === 'deposit' ? '#071A12' : theme.success} />
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: mode === 'deposit' ? '#071A12' : theme.text }}>
                    {language === 'ku'
                      ? 'خستنە ناو قاسە'
                      : language === 'ar'
                      ? 'إيداع في الخزنة'
                      : 'Deposit to Vault'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setMode((m) => (m === 'withdraw' ? null : 'withdraw'))}
                  style={[
                    styles.modeBtn,
                    {
                      backgroundColor: mode === 'withdraw' ? theme.danger : theme.inputBg,
                      borderColor: mode === 'withdraw' ? theme.danger : theme.glassBorder,
                    },
                  ]}
                >
                  <ArrowUpRight size={16} color={mode === 'withdraw' ? '#FFFFFF' : theme.danger} />
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: mode === 'withdraw' ? '#FFFFFF' : theme.text }}>
                    {language === 'ku'
                      ? 'ڕاکێشان بۆ سیستەم'
                      : language === 'ar'
                      ? 'سحب إلى المحفظة'
                      : 'Withdraw to Wallet'}
                  </Text>
                </Pressable>
              </View>

              {mode !== null && (
                <>

              <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {t('amount')} ({systemCurrency})
              </Text>
              <TextInput
                value={amountText}
                onChangeText={(txt) => setAmountText(txt.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.inputBg,
                    borderColor: theme.glassBorder,
                    textAlign: rtl ? 'right' : 'left',
                    fontSize: 20,
                  },
                ]}
              />

              {/* 5 Presets in One Row */}
              <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {[1000, 5000, 10000, 25000, 50000].map((preset) => (
                  <Pressable
                    key={preset}
                    onPress={() => {
                      const cur = parseFloat(amountText || '0') || 0;
                      setAmountText(String(cur + preset));
                    }}
                    style={[
                      styles.presetChip,
                      { backgroundColor: theme.primarySoft, borderColor: theme.glassBorder },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                      style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 11.5, textAlign: 'center' }}
                    >
                      +{preset.toLocaleString('en-US')}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 6 }]}>
                {mode === 'deposit'
                  ? language === 'ku'
                    ? 'لە کام جزدان یان پەیمێنت پارە بخەیتە ناو قاسە؟'
                    : language === 'ar'
                    ? 'من أي محفظة أو طريقة دفع تريد الإيداع؟'
                    : 'Deposit from which wallet?'
                  : language === 'ku'
                  ? 'پارەکە بچێتە سەر کام جزدان یان پەیمێنت لە سیستەمدا؟'
                  : language === 'ar'
                  ? 'إلى أي محفظة تريد إعادة المبلغ؟'
                  : 'Withdraw into which wallet?'}
              </Text>

              <View style={{ gap: 8, width: '100%', marginTop: 4 }}>
                {[walletList.slice(0, 3), walletList.slice(3)].map((rowWallets, rowIdx) => (
                  <View key={rowIdx} style={[styles.walletGrid, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    {rowWallets.map((wid) => {
                      const meta = WALLET_META[wid];
                      const logoSource = WALLET_LOGOS[wid];
                      const wObj = wallets.find((x) => x.walletId === wid);
                      const wBal = wObj ? (systemCurrency === 'USD' ? wObj.balanceUSD : wObj.balanceIQD) : 0;
                      const active = walletId === wid;
                      return (
                        <Pressable
                          key={wid}
                          onPress={() => setWalletId(wid)}
                          style={[
                            styles.walletBtn,
                            {
                              borderColor: active ? meta.accent : 'transparent',
                              borderWidth: active ? 2 : 0,
                              backgroundColor: active ? `${meta.accent}1C` : 'transparent',
                              transform: [{ scale: active ? 1.04 : 1 }],
                            },
                          ]}
                        >
                          {logoSource ? (
                            <Image source={logoSource} style={active ? styles.walletLogoActive : styles.walletLogo} resizeMode="cover" />
                          ) : (
                            <View style={{ height: active ? 44 : 34, alignItems: 'center', justifyContent: 'center' }}>
                              <Text
                                style={{
                                  fontFamily: FONTS.bold,
                                  fontSize: active ? 18 : 15,
                                  color: active ? meta.accent : theme.text,
                                }}
                              >
                                {language === 'ku' ? 'کاش' : language === 'ar' ? 'نقد' : 'Cash'}
                              </Text>
                            </View>
                          )}
                          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={{ fontFamily: FONTS.bold, fontSize: active ? 15.5 : 13.5, color: active ? meta.accent : theme.textSecondary, marginTop: 5, textAlign: 'center', width: '100%' }}>
                            {formatMoney(wBal, systemCurrency)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>

              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder={language === 'ku' ? 'تێبینی (ئیختیاری)...' : language === 'ar' ? 'ملاحظة (اختياري)...' : 'Note (optional)...'}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  {
                    color: theme.text,
                    backgroundColor: theme.inputBg,
                    borderColor: theme.glassBorder,
                    textAlign: rtl ? 'right' : 'left',
                    marginTop: 10,
                  },
                ]}
              />

              <Pressable
                onPress={handleSubmit}
                disabled={saving}
                style={[
                  styles.submitBtn,
                  { backgroundColor: mode === 'deposit' ? theme.success : theme.danger },
                ]}
              >
                <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: mode === 'deposit' ? '#071A12' : '#FFFFFF' }}>
                  {mode === 'deposit'
                    ? language === 'ku'
                      ? 'خستنە ناو قاسە'
                      : language === 'ar'
                      ? 'إيداع في الخزنة'
                      : 'Deposit to Vault'
                    : language === 'ku'
                    ? 'ڕاکێشان لە قاسەوە بۆ سیستەم'
                    : language === 'ar'
                    ? 'سحب إلى النظام'
                    : 'Withdraw to System'}
                </Text>
              </Pressable>
                </>
              )}
            </GlassCard>

            {/* Recent Vault Activity Preview on Main Tab */}
            <GlassCard style={styles.sectionCard}>
              <View style={[styles.historyHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: theme.text }}>
                  {language === 'ku'
                    ? 'دواین جووڵەکانی قاسە'
                    : language === 'ar'
                    ? 'أحدث حركات الخزنة'
                    : 'Recent Vault Activity'}
                </Text>
                <Pressable onPress={() => setVaultTab('reports')}>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 12.5, color: theme.primary }}>
                    {t('seeAll')}
                  </Text>
                </Pressable>
              </View>
              {savingsLogs.filter((e) => e.currency === systemCurrency).length === 0 ? (
                <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: theme.textMuted, textAlign: 'center', paddingVertical: 12 }}>
                  {language === 'ku' ? 'هێشتا هیچ جووڵەیەکی قاسە نییە' : language === 'ar' ? 'لا توجد حركات في الخزنة بعد' : 'No vault activity yet'}
                </Text>
              ) : (
                <View style={{ gap: 8, marginTop: 6 }}>
                  {savingsLogs
                    .filter((e) => e.currency === systemCurrency)
                    .slice(0, 3)
                    .map((entry) => {
                      const isDep = entry.type === 'deposit';
                      return (
                        <View
                          key={entry.id}
                          style={[
                            styles.logRow,
                            {
                              flexDirection: rtl ? 'row-reverse' : 'row',
                              backgroundColor: theme.inputBg,
                              borderColor: theme.glassBorder,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.logIcon,
                              { backgroundColor: isDep ? theme.successSoft : theme.dangerSoft },
                            ]}
                          >
                            {isDep ? (
                              <ArrowDownLeft size={16} color={theme.success} />
                            ) : (
                              <ArrowUpRight size={16} color={theme.danger} />
                            )}
                          </View>
                          <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                            <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: theme.text }}>
                              {isDep
                                ? language === 'ku'
                                  ? `زیادکردن لە ${t(entry.walletId)}`
                                  : `Deposit from ${t(entry.walletId)}`
                                : language === 'ku'
                                ? `ڕاکێشان بۆ ${t(entry.walletId)}`
                                : `Withdraw to ${t(entry.walletId)}`}
                            </Text>
                            <Text style={{ fontFamily: FONTS.regular, fontSize: 11, color: theme.textMuted }}>
                              {entry.createdAt.slice(0, 16).replace('T', ' ')}
                              {entry.note ? ` • ${entry.note}` : ''}
                            </Text>
                          </View>
                          <Text
                            style={{
                              fontFamily: FONTS.bold,
                              fontSize: 13.5,
                              color: isDep ? theme.success : theme.danger,
                            }}
                          >
                            {isDep ? '+' : '-'}
                            {formatMoney(entry.amount, entry.currency)}
                          </Text>
                        </View>
                      );
                    })}
                </View>
              )}
            </GlassCard>
              </>
            ) : (
              <>
                {/* Vault Reports Tab */}
                <GlassCard style={{ marginBottom: 14, padding: 0 }}>
                  <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', gap: 4 }}>
                    {(
                      [
                        { id: 'today', label: t('rangeToday') },
                        { id: 'week', label: t('rangeWeek') },
                        { id: 'month', label: t('rangeMonth') },
                        { id: 'all', label: t('rangeAll') },
                        { id: 'custom', label: t('rangeCustom') },
                      ] as const
                    ).map((r) => {
                      const active = reportRange === r.id;
                      return (
                        <Pressable
                          key={r.id}
                          onPress={() => setReportRange(r.id)}
                          style={{
                            flex: 1,
                            paddingVertical: 9,
                            paddingHorizontal: 3,
                            borderRadius: 12,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: active ? theme.primary : 'transparent',
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.72}
                            style={{
                              fontFamily: FONTS.bold,
                              fontSize: 11,
                              color: active ? '#FFFFFF' : theme.text,
                              textAlign: 'center',
                            }}
                          >
                            {r.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {reportRange === 'custom' && (
                    <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', gap: 10, marginTop: 12 }}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, fontSize: 11, textAlign: rtl ? 'right' : 'left' }}>
                          {t('fromDateLabel')}
                        </Text>
                        <TextInput
                          value={customFrom}
                          onChangeText={setCustomFrom}
                          placeholder="YYYY-MM-DD"
                          placeholderTextColor={theme.textMuted}
                          style={{
                            borderRadius: 12,
                            borderWidth: 1,
                            paddingHorizontal: 10,
                            paddingVertical: 8,
                            fontFamily: FONTS.bold,
                            fontSize: 12,
                            textAlign: 'center',
                            color: theme.text,
                            backgroundColor: theme.inputBg,
                            borderColor: theme.glassBorder,
                          }}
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
                          style={{
                            borderRadius: 12,
                            borderWidth: 1,
                            paddingHorizontal: 10,
                            paddingVertical: 8,
                            fontFamily: FONTS.bold,
                            fontSize: 12,
                            textAlign: 'center',
                            color: theme.text,
                            backgroundColor: theme.inputBg,
                            borderColor: theme.glassBorder,
                          }}
                        />
                      </View>
                    </View>
                  )}
                </GlassCard>

                {/* 4 Vault Report KPIs */}
                <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                  {[
                    {
                      label: language === 'ku' ? 'کۆی زیادکراو' : language === 'ar' ? 'إجمالي الإيداع' : 'Total Added',
                      val: `+${formatMoney(reportStats.deposited, systemCurrency)}`,
                      bg: theme.successSoft,
                      color: theme.success,
                    },
                    {
                      label: language === 'ku' ? 'کۆی ڕاکێشراو' : language === 'ar' ? 'إجمالي السحب' : 'Total Withdrawn',
                      val: `-${formatMoney(reportStats.withdrawn, systemCurrency)}`,
                      bg: theme.dangerSoft,
                      color: theme.danger,
                    },
                    {
                      label: language === 'ku' ? 'پوختەی قاسە' : language === 'ar' ? 'صافي الخزنة' : 'Net Vault',
                      val: formatMoney(reportStats.net, systemCurrency),
                      bg: theme.primarySoft,
                      color: theme.primary,
                    },
                    {
                      label: language === 'ku' ? 'ژمارەی جووڵەکان' : language === 'ar' ? 'عدد الحركات' : 'Movements',
                      val: `${reportStats.count}`,
                      bg: theme.infoSoft,
                      color: theme.info,
                    },
                  ].map((k) => (
                    <View
                      key={k.label}
                      style={{
                        width: '48.4%',
                        borderRadius: 16,
                        padding: 12,
                        borderWidth: 1,
                        borderColor: `${k.color}38`,
                        backgroundColor: k.bg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 3,
                      }}
                    >
                      <Text style={{ fontFamily: FONTS.bold, fontSize: 11.5, color: k.color, textAlign: 'center' }}>
                        {k.label}
                      </Text>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.75}
                        style={{ fontFamily: FONTS.bold, fontSize: 15, color: theme.text, textAlign: 'center' }}
                      >
                        {k.val}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Per-Wallet Vault Breakdown */}
                <GlassCard style={styles.sectionCard}>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: theme.text, marginBottom: 12, textAlign: rtl ? 'right' : 'left' }}>
                    {language === 'ku'
                      ? 'جووڵەی قاسە بەپێی جزدان و پەیمێنت'
                      : language === 'ar'
                      ? 'حركات الخزنة حسب المحفظة'
                      : 'Vault Flow by Wallet'}
                  </Text>
                  <View style={{ gap: 12 }}>
                    {walletList.map((wid) => {
                      const meta = WALLET_META[wid];
                      const logoSource = WALLET_LOGOS[wid];
                      const flow = reportStats.perWallet[wid] || { dep: 0, wit: 0, count: 0 };
                      const depPct = Math.round((flow.dep / reportStats.maxFlow) * 100);
                      const witPct = Math.round((flow.wit / reportStats.maxFlow) * 100);
                      return (
                        <View key={wid} style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                          {logoSource ? (
                            <Image source={logoSource} style={styles.walletLogo} resizeMode="cover" />
                          ) : (
                            <View style={{ width: 32, height: 32, borderRadius: 9, backgroundColor: `${meta.accent}24`, alignItems: 'center', justifyContent: 'center' }}>
                              <Banknote size={17} color={meta.accent} />
                            </View>
                          )}
                          <View style={{ flex: 1, gap: 4 }}>
                            <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between' }}>
                              <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: theme.text }}>
                                {t(wid)} ({flow.count})
                              </Text>
                              <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: theme.textSecondary }}>
                                +{formatMoney(flow.dep, systemCurrency)} / -{formatMoney(flow.wit, systemCurrency)}
                              </Text>
                            </View>
                            <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.inputBg, overflow: 'hidden' }}>
                              <View style={{ height: '100%', borderRadius: 3, width: `${flow.dep > 0 ? Math.max(6, depPct) : 0}%`, backgroundColor: theme.success, alignSelf: rtl ? 'flex-end' : 'flex-start' }} />
                            </View>
                            <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.inputBg, overflow: 'hidden' }}>
                              <View style={{ height: '100%', borderRadius: 3, width: `${flow.wit > 0 ? Math.max(6, witPct) : 0}%`, backgroundColor: theme.danger, alignSelf: rtl ? 'flex-end' : 'flex-start' }} />
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </GlassCard>

                {/* Full Vault History List */}
                <GlassCard style={styles.sectionCard}>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: theme.text, marginBottom: 8, textAlign: rtl ? 'right' : 'left' }}>
                    {language === 'ku'
                      ? 'مێژووی جووڵەکانی قاسە'
                      : language === 'ar'
                      ? 'سجل حركات الخزنة'
                      : 'Vault Movement History'}
                  </Text>
                  {visibleLogs.length === 0 ? (
                    <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: theme.textMuted, textAlign: 'center', paddingVertical: 14 }}>
                      {language === 'ku' ? 'هێشتا هیچ جووڵەیەکی قاسە نییە' : language === 'ar' ? 'لا توجد حركات في الخزنة بعد' : 'No vault activity yet'}
                    </Text>
                  ) : (
                    <View style={{ gap: 8 }}>
                      {visibleLogs.map((entry) => {
                        const isDep = entry.type === 'deposit';
                        return (
                          <View
                            key={entry.id}
                            style={[
                              styles.logRow,
                              {
                                flexDirection: rtl ? 'row-reverse' : 'row',
                                backgroundColor: theme.inputBg,
                                borderColor: theme.glassBorder,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.logIcon,
                                { backgroundColor: isDep ? theme.successSoft : theme.dangerSoft },
                              ]}
                            >
                              {isDep ? (
                                <ArrowDownLeft size={16} color={theme.success} />
                              ) : (
                                <ArrowUpRight size={16} color={theme.danger} />
                              )}
                            </View>
                            <View style={{ flex: 1, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                              <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: theme.text }}>
                                {isDep
                                  ? language === 'ku'
                                    ? `زیادکردن لە ${t(entry.walletId)}`
                                    : `Deposit from ${t(entry.walletId)}`
                                  : language === 'ku'
                                  ? `ڕاکێشان بۆ ${t(entry.walletId)}`
                                  : `Withdraw to ${t(entry.walletId)}`}
                              </Text>
                              <Text style={{ fontFamily: FONTS.regular, fontSize: 11, color: theme.textMuted }}>
                                {entry.createdAt.slice(0, 16).replace('T', ' ')}
                                {entry.note ? ` • ${entry.note}` : ''}
                              </Text>
                            </View>
                            <Text
                              style={{
                                fontFamily: FONTS.bold,
                                fontSize: 13.5,
                                color: isDep ? theme.success : theme.danger,
                              }}
                            >
                              {isDep ? '+' : '-'}
                              {formatMoney(entry.amount, entry.currency)}
                            </Text>
                            <Pressable
                              onPress={() => {
                                Alert.alert(t('delete'), t('confirmDelete'), [
                                  { text: t('cancel'), style: 'cancel' },
                                  {
                                    text: t('delete'),
                                    style: 'destructive',
                                    onPress: () => void removeSavings(entry.id),
                                  },
                                ]);
                              }}
                              hitSlop={8}
                              style={{ padding: 4 }}
                            >
                              <Trash2 size={15} color={theme.danger} />
                            </Pressable>
                          </View>
                        );
                      })}
                    </View>
                  )}
                </GlassCard>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 60 },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroCard: { marginBottom: 14 },
  heroHead: { alignItems: 'center', gap: 12 },
  vaultIconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthRow: { gap: 10, marginTop: 14 },
  monthBox: {
    flex: 1,
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
    gap: 3,
  },
  sectionCard: { marginBottom: 14 },
  modeRow: { gap: 8, marginBottom: 12 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  label: { fontFamily: FONTS.bold, fontSize: 13, marginBottom: 6 },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  presetRow: { flexWrap: 'nowrap', gap: 5, marginVertical: 10 },
  presetChip: {
    flex: 1,
    paddingHorizontal: 4,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletGrid: { width: '100%', alignItems: 'center', justifyContent: 'center', gap: 8 },
  walletBtn: {
    width: '31%',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  walletLogo: { width: 34, height: 34, borderRadius: 10 },
  walletLogoActive: { width: 44, height: 44, borderRadius: 12 },
  submitBtn: {
    marginTop: 12,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyHeader: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  logRow: {
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  logIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
