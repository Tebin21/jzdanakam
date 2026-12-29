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
import { ArrowDownLeft, ArrowUpRight, Banknote, Landmark, Trash2 } from 'lucide-react-native';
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

  const [mode, setMode] = useState<'deposit' | 'withdraw' | null>(null);
  const [amountText, setAmountText] = useState('');
  const [walletId, setWalletId] = useState<WalletId>('cash');
  const [note, setNote] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'month' | 'all'>('month');
  const [saving, setSaving] = useState(false);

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
    const curY = now.getFullYear();
    const curM = now.getMonth();
    return savingsLogs.filter((entry) => {
      if (entry.currency !== systemCurrency) return false;
      if (historyFilter === 'month') {
        const d = new Date(entry.createdAt);
        return d.getFullYear() === curY && d.getMonth() === curM;
      }
      return true;
    });
  }, [savingsLogs, systemCurrency, historyFilter]);

  const handleSubmit = async () => {
    if (!mode) return;
    const amt = parseFloat(amountText.replace(/,/g, '')) || 0;
    if (amt <= 0) {
      Alert.alert(t('fillAllFields'));
      return;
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
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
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
              <ModalHeaderBar title={titleText} onClose={onClose} />
            </View>

            {/* Vault Balance Hero */}
            <GlassCard strong style={styles.heroCard}>
              <View style={[styles.heroHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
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
              </View>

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
                  <ArrowDownLeft size={16} color={mode === 'deposit' ? '#FFFFFF' : theme.success} />
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: mode === 'deposit' ? '#FFFFFF' : theme.text }}>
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

              <View style={[styles.walletGrid, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {walletList.map((wid) => {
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
                          borderColor: active ? meta.accent : theme.glassBorder,
                          borderWidth: active ? 2.5 : 1,
                          backgroundColor: active ? `${meta.accent}24` : theme.inputBg,
                        },
                      ]}
                    >
                      {logoSource ? (
                        <Image source={logoSource} style={styles.walletLogo} resizeMode="cover" />
                      ) : (
                        <Banknote size={24} color={active ? meta.accent : theme.textSecondary} />
                      )}
                      <Text numberOfLines={1} style={{ fontFamily: FONTS.bold, fontSize: 12.5, color: active ? theme.text : theme.textSecondary, marginTop: 4 }}>
                        {t(wid)}
                      </Text>
                      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ fontFamily: FONTS.bold, fontSize: 11.5, color: active ? meta.accent : theme.textSecondary }}>
                        {formatMoney(wBal, systemCurrency)}
                      </Text>
                    </Pressable>
                  );
                })}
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
                <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: '#FFFFFF' }}>
                  {mode === 'deposit'
                    ? language === 'ku'
                      ? '✅ خستنە ناو قاسە'
                      : language === 'ar'
                      ? '✅ إيداع في الخزنة'
                      : '✅ Deposit to Vault'
                    : language === 'ku'
                    ? '↩️ ڕاکێشان لە قاسەوە بۆ سیستەم'
                    : language === 'ar'
                    ? '↩️ سحب إلى النظام'
                    : '↩️ Withdraw to System'}
                </Text>
              </Pressable>
                </>
              )}
            </GlassCard>

            {/* Detailed History & Monthly Report */}
            <GlassCard style={styles.sectionCard}>
              <View style={[styles.historyHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: theme.text }}>
                  {language === 'ku'
                    ? 'ڕاپۆرت و مێژووی قاسە'
                    : language === 'ar'
                    ? 'تقرير وسجل الخزنة'
                    : 'Vault Report & History'}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {(['month', 'all'] as const).map((f) => {
                    const active = historyFilter === f;
                    return (
                      <Pressable
                        key={f}
                        onPress={() => setHistoryFilter(f)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 10,
                          backgroundColor: active ? theme.primary : theme.inputBg,
                        }}
                      >
                        <Text style={{ fontFamily: FONTS.bold, fontSize: 11.5, color: active ? '#FFFFFF' : theme.textSecondary }}>
                          {f === 'month' ? t('rangeMonth') : t('rangeAll')}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {visibleLogs.length === 0 ? (
                <Text style={{ fontFamily: FONTS.regular, fontSize: 13, color: theme.textMuted, textAlign: 'center', paddingVertical: 14 }}>
                  {language === 'ku' ? 'هێشتا هیچ جووڵەیەکی قاسە نییە' : language === 'ar' ? 'لا توجد حركات في الخزنة بعد' : 'No vault activity yet'}
                </Text>
              ) : (
                <View style={{ gap: 8, marginTop: 8 }}>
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
          </ScrollView>
        </KeyboardAvoidingView>
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 60 },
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
  walletGrid: { flexWrap: 'wrap', gap: 8, marginTop: 4 },
  walletBtn: {
    minWidth: '30%',
    flexGrow: 1,
    minHeight: 82,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  walletLogo: { width: 32, height: 32, borderRadius: 9 },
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
