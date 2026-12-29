import React, { useEffect, useRef, useState } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

const CAT_TYPE_MAP_KEY = '@jzdanakam_cat_types_v1';
const EXPENSE_DEFAULT_CATS = new Set([
  'catShopping',
  'catFood',
  'catBills',
  'catTransport',
  'catHealth',
  'catOther',
]);
const INCOME_DEFAULT_CATS = new Set(['catSalary', 'catBusiness', 'catGift', 'catOther']);
const TRANSFER_DEFAULT_CATS = new Set(['catBusiness', 'catOther']);
const ALL_DEFAULT_CATS = new Set([
  'catShopping',
  'catFood',
  'catBills',
  'catTransport',
  'catHealth',
  'catSalary',
  'catBusiness',
  'catGift',
  'catOther',
]);
import { LinearGradient } from 'expo-linear-gradient';
import { Banknote, Camera, Check, ChevronDown, Delete, Image as ImageIcon, Percent, Plus, Trash2, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground, ModalHeaderBar } from './LiquidGlass';
import { FONTS, WALLET_LOGOS, WALLET_META } from '../theme/theme';
import { Currency, Transaction, TransactionType, WalletId } from '../types';

interface TransactionModalProps {
  visible: boolean;
  initialType?: TransactionType;
  initialWallet?: WalletId;
  editTransaction?: Transaction | null;
  onClose: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  visible,
  initialType = 'expense',
  initialWallet = 'cash',
  editTransaction = null,
  onClose,
}) => {
  const {
    theme,
    themeMode,
    rtl,
    language,
    t,
    createRecord,
    editRecord,
    categories,
    addCategory,
    removeCategory,
    getCategoryLabel,
    enabledWallets,
    wallets,
    systemCurrency,
    formatMoney,
  } = useApp();

  const hasMultipleWallets = enabledWallets.length > 1;
  const [type, setType] = useState<TransactionType>(
    !hasMultipleWallets && initialType === 'transfer' ? 'expense' : initialType
  );
  const [amountText, setAmountText] = useState('');
  const [feeText, setFeeText] = useState('');
  const [feeOpen, setFeeOpen] = useState(false);
  const currency: Currency = systemCurrency;
  const [walletId, setWalletId] = useState<WalletId>(
    enabledWallets.includes(initialWallet) ? initialWallet : enabledWallets[0] ?? 'cash'
  );
  const cashWallet = wallets.find((w) => w.walletId === (enabledWallets[0] ?? 'cash'));
  const availableCashIQD =
    systemCurrency === 'USD' ? (cashWallet?.balanceUSD ?? 0) : (cashWallet?.balanceIQD ?? 0);
  const [toWalletId, setToWalletId] = useState<WalletId>('fastpay');
  const [category, setCategory] = useState<string>('catShopping');
  const [catPickerOpen, setCatPickerOpen] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const typeScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [newCatName, setNewCatName] = useState('');
  const [catTypeMap, setCatTypeMap] = useState<Record<string, TransactionType>>({});
  const [title, setTitle] = useState('');
  const [personName, setPersonName] = useState('');
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const wasVisibleRef = useRef(false);
  const lastEditIdRef = useRef<string | null>(null);

  const walletList: WalletId[] = React.useMemo(() => {
    const base = [...enabledWallets];
    if (!base.includes('cash')) base.unshift('cash');
    for (const w of wallets) {
      if ((w.balanceIQD !== 0 || w.balanceUSD !== 0) && !base.includes(w.walletId)) {
        base.push(w.walletId);
      }
    }
    if (initialWallet && !base.includes(initialWallet)) base.push(initialWallet);
    if (editTransaction?.walletId && !base.includes(editTransaction.walletId)) base.push(editTransaction.walletId);
    if (editTransaction?.toWalletId && !base.includes(editTransaction.toWalletId)) base.push(editTransaction.toWalletId);
    return base;
  }, [enabledWallets, wallets, initialWallet, editTransaction]);
  const showWalletSelector = walletList.length > 1;

  useEffect(() => {
    AsyncStorage.getItem(CAT_TYPE_MAP_KEY)
      .then((raw) => {
        if (raw) setCatTypeMap(JSON.parse(raw) as Record<string, TransactionType>);
      })
      .catch(() => {});
  }, []);

  const filteredCategories = React.useMemo(() => {
    if (type === 'income') {
      return categories.filter((c) =>
        ALL_DEFAULT_CATS.has(c.name) ? INCOME_DEFAULT_CATS.has(c.name) : catTypeMap[c.name] === 'income'
      );
    }
    if (type === 'transfer') {
      return categories.filter((c) =>
        ALL_DEFAULT_CATS.has(c.name) ? TRANSFER_DEFAULT_CATS.has(c.name) : catTypeMap[c.name] === 'transfer'
      );
    }
    return categories.filter((c) =>
      ALL_DEFAULT_CATS.has(c.name)
        ? EXPENSE_DEFAULT_CATS.has(c.name)
        : (catTypeMap[c.name] ?? 'expense') === 'expense'
    );
  }, [categories, type, catTypeMap]);

  useEffect(() => {
    if (!visible) {
      wasVisibleRef.current = false;
      lastEditIdRef.current = null;
      return;
    }
    const currentEditId = editTransaction?.id ?? null;
    if (wasVisibleRef.current && lastEditIdRef.current === currentEditId) {
      return;
    }
    wasVisibleRef.current = true;
    lastEditIdRef.current = currentEditId;

    const timer = setTimeout(() => {
      if (editTransaction) {
        setType(editTransaction.type);
        setAmountText(String(editTransaction.amount));
        setFeeText(
          editTransaction.feeAmount && editTransaction.feeAmount > 0
            ? String(editTransaction.feeAmount)
            : ''
        );
        setFeeOpen(Boolean(editTransaction.feeAmount && editTransaction.feeAmount > 0));
        setWalletId(editTransaction.walletId);
        if (editTransaction.toWalletId) setToWalletId(editTransaction.toWalletId);
        setCategory(editTransaction.category || 'catShopping');
        setTitle(editTransaction.title || '');
        setPersonName(editTransaction.personName || '');
        setNote(editTransaction.note || '');
        setPhotoUri(editTransaction.photoUri ?? null);
      } else {
        const nextType = !showWalletSelector && initialType === 'transfer' ? 'expense' : initialType;
        const nextFrom = initialWallet || walletList[0] || 'cash';
        setType(nextType);
        setWalletId(nextFrom);
        const fallbackTo =
          nextFrom !== 'cash'
            ? 'cash'
            : walletList.find((w) => w !== nextFrom) ?? 'fastpay';
        setToWalletId(fallbackTo);
        setAmountText('');
        setFeeText('');
        setFeeOpen(false);
        setTitle('');
        setPersonName('');
        setNote('');
        setPhotoUri(null);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, editTransaction, initialType, initialWallet, showWalletSelector, walletList]);

  const resetAndClose = () => {
    setAmountText('');
    setFeeText('');
    setFeeOpen(false);
    setTitle('');
    setPersonName('');
    setNote('');
    setPhotoUri(null);
    onClose();
  };

  const pickImage = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.75,
        });
        if (!res.canceled && res.assets[0]) {
          setPhotoUri(res.assets[0].uri);
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return;
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.75,
        });
        if (!res.canceled && res.assets[0]) {
          setPhotoUri(res.assets[0].uri);
        }
      }
    } catch {
      Alert.alert(t('syncError'));
    }
  };

  const handleSave = async () => {
    const parsedAmount = parseFloat(amountText.replace(/,/g, ''));
    if (!parsedAmount || parsedAmount <= 0) {
      Alert.alert(t('fillAllFields'));
      return;
    }
    if (type === 'transfer' && walletId === toWalletId) {
      Alert.alert(t('syncError'));
      return;
    }

    const showFeeInput = feeOpen && (type === 'transfer' || (type === 'income' && walletId !== 'cash'));
    const parsedFee = showFeeInput ? Math.max(0, parseFloat(feeText.replace(/,/g, '')) || 0) : 0;
    if (type === 'income' && parsedFee > parsedAmount) {
      Alert.alert(
        t('typeIncome'),
        language === 'ku'
          ? 'عمولە نابێت لە بڕی سەرەکی زیاتر بێت.'
          : language === 'ar'
          ? 'العمولة لا يمكن أن تكون أكبر من المبلغ.'
          : 'Fee cannot exceed the amount.'
      );
      return;
    }

    const activeCur = editTransaction ? editTransaction.currency : currency;
    const targetWObj = wallets.find((w) => w.walletId === walletId);
    const rawWalletBal = targetWObj
      ? activeCur === 'USD'
        ? targetWObj.balanceUSD
        : targetWObj.balanceIQD
      : 0;

    if (type === 'expense') {
      const refundedIfSameEdit =
        editTransaction &&
        editTransaction.type === 'expense' &&
        editTransaction.walletId === walletId &&
        editTransaction.currency === activeCur
          ? editTransaction.amount
          : 0;
      const availableBal = rawWalletBal + refundedIfSameEdit;
      if (parsedAmount > availableBal) {
        const wName = t(walletId);
        Alert.alert(
          language === 'ku' ? 'باڵانس بەش ناکات' : language === 'ar' ? 'الرصيد غير كافٍ' : 'Insufficient Balance',
          language === 'ku'
            ? `بڕی پارەی ناو «${wName}» تەنها (${formatMoney(Math.max(0, availableBal), activeCur)})ـە، بەڵام تۆ دەتەوێت (${formatMoney(parsedAmount, activeCur)}) خەرج بکەیت.\n\nنابێت هیچ جزدان یان پەیمێنتێک بچێتە ناقس! سەرەتا داهات زیاد بکە یان پەیمێنتێکی تر هەڵبژێرە.`
            : language === 'ar'
            ? `الرصيد المتاح في «${wName}» هو (${formatMoney(Math.max(0, availableBal), activeCur)}) فقط، ولا يمكنك صرف (${formatMoney(parsedAmount, activeCur)}).\n\nلا يمكن أن يصبح الرصيد سالباً.`
            : `Available balance in "${wName}" is only ${formatMoney(Math.max(0, availableBal), activeCur)}, which cannot cover ${formatMoney(parsedAmount, activeCur)}. Balance cannot go negative.`
        );
        return;
      }
    }

    if (type === 'transfer') {
      const totalNeeded = parsedAmount + parsedFee;
      const refundedIfSameEdit =
        editTransaction &&
        editTransaction.type === 'transfer' &&
        editTransaction.walletId === walletId &&
        editTransaction.currency === activeCur
          ? editTransaction.amount + Math.max(0, editTransaction.feeAmount || 0)
          : 0;
      const availableBal = rawWalletBal + refundedIfSameEdit;
      if (totalNeeded > availableBal) {
        const wName = t(walletId);
        Alert.alert(
          language === 'ku' ? 'باڵانس بەش ناکات' : language === 'ar' ? 'الرصيد غير كافٍ' : 'Insufficient Balance',
          language === 'ku'
            ? `بڕی پارەی ناو «${wName}» تەنها (${formatMoney(Math.max(0, availableBal), activeCur)})ـە، بەڵام کۆی گواستنەوەکە${parsedFee > 0 ? ' (لەگەڵ عمولە)' : ''} دەکاتە (${formatMoney(totalNeeded, activeCur)}).\n\nنابێت هیچ جزدان یان پەیمێنتێک بچێتە ناقس! بڕەکە کەم بکەرەوە یان سەرەتا پارە بخەرە سەر «${wName}».`
            : language === 'ar'
            ? `الرصيد المتاح في «${wName}» هو (${formatMoney(Math.max(0, availableBal), activeCur)}) فقط، والمبلغ المطلوب هو (${formatMoney(totalNeeded, activeCur)}).\n\nلا يمكن أن يصبح الرصيد سالباً.`
            : `Available balance in "${wName}" is only ${formatMoney(Math.max(0, availableBal), activeCur)}, which cannot cover ${formatMoney(totalNeeded, activeCur)}. Balance cannot go negative.`
        );
        return;
      }
    }

    const fallbackTitle =
      title.trim() ||
      (type === 'debt_given' || type === 'debt_taken'
        ? personName.trim() || t(type === 'debt_given' ? 'typeDebtGiven' : 'typeDebtTaken')
        : getCategoryLabel(category));

    setSaving(true);
    try {
      const payload = {
        type,
        amount: parsedAmount,
        feeAmount: parsedFee,
        currency: editTransaction ? editTransaction.currency : currency,
        walletId,
        toWalletId: type === 'transfer' ? toWalletId : null,
        category,
        title: fallbackTitle,
        note: note.trim(),
        personName: personName.trim(),
        photoUri,
      };
      if (editTransaction) {
        await editRecord(editTransaction.id, payload);
      } else {
        await createRecord(payload);
      }
      resetAndClose();
    } finally {
      setSaving(false);
    }
  };

  const handleAddCustomCategory = async () => {
    const clean = newCatName.trim();
    if (!clean) return;
    const created = await addCategory(clean);
    if (created) {
      const nextMap: Record<string, TransactionType> = { ...catTypeMap, [created.name]: type };
      setCatTypeMap(nextMap);
      AsyncStorage.setItem(CAT_TYPE_MAP_KEY, JSON.stringify(nextMap)).catch(() => {});
      setCategory(created.name);
      setTitle(created.name);
      setNewCatName('');
      setCatPickerOpen(false);
    }
  };

  const handleDeleteCategory = async (catId: string, catName: string) => {
    try {
      await removeCategory(catId);
      if (category === catName) {
        setCategory('catShopping');
      }
    } catch {
      Alert.alert(t('category'), t('categoryInUse'));
    }
  };

  const topTypes: { id: TransactionType; label: string; color: string }[] = [
    { id: 'expense', label: t('typeExpense'), color: theme.danger },
    { id: 'income', label: t('typeIncome'), color: theme.success },
    ...(showWalletSelector
      ? [{ id: 'transfer' as TransactionType, label: t('typeTransfer'), color: theme.primary }]
      : []),
  ];

  const debtTypes: { id: TransactionType; label: string; color: string }[] = [
    { id: 'debt_given', label: t('typeDebtGiven'), color: theme.warning },
    { id: 'debt_taken', label: t('typeDebtTaken'), color: theme.info },
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={resetAndClose}>
      <LiquidBackground>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={{ marginHorizontal: -16 }}>
              <ModalHeaderBar
                title={
                  editTransaction
                    ? language === 'ar'
                      ? 'تعديل السجل'
                      : language === 'en'
                      ? 'Edit Record'
                      : 'دەستکاریکردنی تۆمار'
                    : t('addRecord')
                }
                onClose={resetAndClose}
              />
            </View>
            {/* Transaction Type Chips: Expense/Income/Transfer for New Record; automatic badge when opened from Debts */}
            {type === 'debt_given' || type === 'debt_taken' ? (
              (() => {
                const activeDebt = debtTypes.find((d) => d.id === type);
                if (!activeDebt) return null;
                return (
                  <View style={[styles.chipRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    <View
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: activeDebt.color,
                          borderColor: activeDebt.color,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}
                        style={{
                          color: '#FFFFFF',
                          fontFamily: FONTS.bold,
                          fontSize: 13,
                          lineHeight: 19,
                          textAlign: 'center',
                        }}
                      >
                        {activeDebt.label}
                      </Text>
                    </View>
                  </View>
                );
              })()
            ) : (
              <View style={[styles.chipRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {topTypes.map((item) => {
                  const active = type === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        setType(item.id);
                        if (item.id === 'income') setCategory('catSalary');
                        else if (item.id === 'transfer') setCategory('catOther');
                        else if (item.id === 'expense') setCategory('catShopping');
                        if (item.id === 'transfer' && walletId === toWalletId) {
                          const alt = walletList.find((x) => x !== walletId);
                          if (alt) setToWalletId(alt);
                        }
                      }}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: active ? item.color : theme.glassBg,
                          borderColor: active ? item.color : theme.glassBorder,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}
                        style={{
                          color: active ? '#FFFFFF' : theme.text,
                          fontFamily: FONTS.bold,
                          fontSize: 13,
                          lineHeight: 19,
                          textAlign: 'center',
                        }}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Amount (IQD only) + Inline Custom Touch Numpad */}
            <GlassCard strong style={styles.sectionCard}>
              <View
                style={{
                  flexDirection: rtl ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                }}
              >
                <Text style={[styles.label, { color: theme.textSecondary, marginBottom: 0 }]}>
                  {t('amount')}
                </Text>
                {(type === 'transfer' || (type === 'income' && walletId !== 'cash')) && (
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setFeeOpen((prev) => {
                        if (prev) setFeeText('');
                        return !prev;
                      });
                    }}
                    style={{
                      flexDirection: rtl ? 'row-reverse' : 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 11,
                      borderWidth: 1,
                      borderColor: feeOpen ? theme.warning : theme.glassBorder,
                      backgroundColor: feeOpen ? theme.warningSoft : theme.inputBg,
                    }}
                  >
                    <Percent size={13} color={feeOpen ? theme.warning : theme.textSecondary} />
                    <Text
                      style={{
                        fontFamily: FONTS.bold,
                        fontSize: 12,
                        color: feeOpen ? theme.warning : theme.textSecondary,
                      }}
                    >
                      {language === 'ku' ? 'عمولە' : language === 'ar' ? 'عمولة' : 'Fee'}
                      {Number(feeText || 0) > 0 ? `: ${feeText}` : ''}
                    </Text>
                  </Pressable>
                )}
              </View>
              <View style={[styles.amountRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setKeypadOpen((v) => !v);
                  }}
                  style={[
                    styles.amountDisplayBtn,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: keypadOpen ? theme.primary : theme.glassBorder,
                      flexDirection: rtl ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.amountInput,
                      {
                        color: amountText ? theme.text : theme.textMuted,
                        textAlign: rtl ? 'right' : 'left',
                      },
                    ]}
                  >
                    {amountText
                      ? Number(amountText).toLocaleString('en-US', { maximumFractionDigits: 2 })
                      : '0'}
                  </Text>
                  <View style={[styles.iqdBadge, { backgroundColor: theme.primarySoft }]}>
                    <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 13 }}>
                      {systemCurrency}
                    </Text>
                  </View>
                </Pressable>
              </View>

              {keypadOpen && (
                <View style={styles.inlineKeypadWrap}>
                  {/* Quick Preset Chips */}
                  <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    {[1000, 5000, 10000, 25000, 50000].map((preset) => (
                      <Pressable
                        key={preset}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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

                  {/* 3x4 Touch Numpad */}
                  <View style={styles.numpadGrid}>
                    {[
                      ['1', '2', '3'],
                      ['4', '5', '6'],
                      ['7', '8', '9'],
                      ['000', '0', 'BACK'],
                    ].map((row, rIdx) => (
                      <View key={rIdx} style={styles.numpadRow}>
                        {row.map((key) => (
                          <Pressable
                            key={key}
                            onPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                              if (key === 'BACK') {
                                setAmountText((prev) => prev.slice(0, -1));
                              } else if (key === '000') {
                                setAmountText((prev) => (prev && prev !== '0' ? `${prev}000` : ''));
                              } else {
                                setAmountText((prev) => (prev === '0' ? key : `${prev}${key}`));
                              }
                            }}
                            onLongPress={() => {
                              if (key === 'BACK') setAmountText('');
                            }}
                            style={({ pressed }) => [
                              styles.numKey,
                              {
                                backgroundColor: pressed ? theme.primarySoft : theme.inputBg,
                                borderColor: theme.glassBorder,
                              },
                            ]}
                          >
                            {key === 'BACK' ? (
                              <Delete size={20} color={theme.danger} />
                            ) : (
                              <Text style={[styles.numKeyText, { color: theme.text }]}>{key}</Text>
                            )}
                          </Pressable>
                        ))}
                      </View>
                    ))}
                  </View>

                  <View style={styles.keypadActions}>
                    <Pressable
                      onPress={() => setAmountText('')}
                      style={[styles.clearKeyBtn, { backgroundColor: theme.dangerSoft }]}
                    >
                      <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 14 }}>C</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setKeypadOpen(false)}
                      style={[styles.doneKeyBtn, { backgroundColor: theme.primary }]}
                    >
                      <Check size={18} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 15 }}>
                        {t('saveRecord')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {feeOpen && (type === 'transfer' || (type === 'income' && walletId !== 'cash')) && (
                <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: theme.glassBorder }}>
                  <View
                    style={{
                      flexDirection: rtl ? 'row-reverse' : 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 6,
                    }}
                  >
                    <Text style={[styles.label, { color: theme.warning, marginBottom: 0 }]}>
                      {language === 'ku'
                        ? 'بڕی عمولە'
                        : language === 'ar'
                        ? 'مبلغ العمولة'
                        : 'Commission Amount'}
                    </Text>
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 11, color: theme.textMuted }}>
                      {currency}
                    </Text>
                  </View>
                  <TextInput
                    value={feeText}
                    onChangeText={(txt) => setFeeText(txt.replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={theme.textMuted}
                    style={{
                      borderRadius: 14,
                      borderWidth: 1,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      fontFamily: FONTS.bold,
                      fontSize: 16,
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                      borderColor: `${theme.warning}66`,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  />
                  <Text
                    style={{
                      fontFamily: FONTS.regular,
                      fontSize: 11,
                      color: theme.textMuted,
                      marginTop: 5,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  >
                    {type === 'transfer'
                      ? language === 'ku'
                        ? `لە باڵانسی ${t(walletId)} لەگەڵ بڕەکە دەردەکرێت.`
                        : language === 'ar'
                        ? `سيتم خصمها مع المبلغ من ${t(walletId)}.`
                        : `Deducted along with the amount from ${t(walletId)}.`
                      : language === 'ku'
                      ? `لە بڕی گەیشتوو بۆ ${t(walletId)} دەردەکرێت.`
                      : language === 'ar'
                      ? `سيتم خصمها من المبلغ الواصل إلى ${t(walletId)}.`
                      : `Deducted from the net amount added to ${t(walletId)}.`}
                  </Text>
                </View>
              )}
            </GlassCard>

            {/* Wallet Selector (Shown when multiple wallets available; otherwise show Available Cash Now) */}
            {showWalletSelector ? (
              <GlassCard style={styles.sectionCard}>
                <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                  {type === 'transfer'
                    ? t('fromWallet')
                    : type === 'expense'
                    ? language === 'ku'
                      ? 'لە کام پەیمێنت یان جزدان خەرج بکرێت؟'
                      : language === 'ar'
                      ? 'الصرف من أي محفظة أو طريقة دفع؟'
                      : 'Deduct expense from'
                    : t('wallet')}
                </Text>
                <View style={{ gap: 8, width: '100%' }}>
                  {[walletList.slice(0, 3), walletList.slice(3)].map((rowWallets, rowIdx) => (
                    <View
                      key={rowIdx}
                      style={[styles.walletRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
                    >
                      {rowWallets.map((wid) => {
                        const meta = WALLET_META[wid];
                        const logoSource = WALLET_LOGOS[wid];
                        const wObj = wallets.find((x) => x.walletId === wid);
                        const wBal = wObj ? (currency === 'USD' ? wObj.balanceUSD : wObj.balanceIQD) : 0;
                        const active = walletId === wid;
                        return (
                          <Pressable
                            key={wid}
                            onPress={() => {
                              setWalletId(wid);
                              if (type === 'transfer' && wid === toWalletId) {
                                const alt = walletList.find((x) => x !== wid);
                                if (alt) setToWalletId(alt);
                              }
                            }}
                            style={[
                              styles.walletLogoBtn,
                              {
                                borderColor: active ? meta.accent : 'transparent',
                                borderWidth: active ? 2 : 0,
                                backgroundColor: active ? `${meta.accent}1C` : 'transparent',
                                transform: [{ scale: active ? 1.04 : 1 }],
                              },
                            ]}
                          >
                            {logoSource ? (
                              <Image
                                source={logoSource}
                                style={active ? styles.walletLogoImgActive : styles.walletLogoImg}
                                resizeMode="cover"
                              />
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
                            <Text
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.65}
                              style={{
                                fontFamily: FONTS.bold,
                                fontSize: active ? 15.5 : 13.5,
                                color: active ? meta.accent : theme.textSecondary,
                                marginTop: 5,
                                textAlign: 'center',
                                width: '100%',
                              }}
                            >
                              {formatMoney(wBal, currency)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
                </View>

                {type === 'transfer' && (
                  <>
                    <View
                      style={{
                        flexDirection: rtl ? 'row-reverse' : 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 14,
                        marginBottom: 8,
                      }}
                    >
                      <Text style={[styles.label, { color: theme.textSecondary, marginBottom: 0 }]}>
                        {t('toWallet')}
                      </Text>
                      <Pressable
                        onPress={() => {
                          const prevFrom = walletId;
                          const prevTo = toWalletId;
                          if (prevFrom !== prevTo) {
                            setWalletId(prevTo);
                            setToWalletId(prevFrom);
                          }
                        }}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 10,
                          backgroundColor: theme.primarySoft,
                          borderWidth: 1,
                          borderColor: `${theme.primary}44`,
                        }}
                      >
                        <Text style={{ fontFamily: FONTS.bold, fontSize: 11.5, color: theme.primary }}>
                          ⇄ {language === 'ku' ? 'ئاڵوگۆڕکردن' : language === 'ar' ? 'تبديل' : 'Swap'}
                        </Text>
                      </Pressable>
                    </View>
                    <View style={{ gap: 8, width: '100%' }}>
                      {[walletList.slice(0, 3), walletList.slice(3)].map((rowWallets, rowIdx) => (
                        <View
                          key={rowIdx}
                          style={[styles.walletRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
                        >
                          {rowWallets.map((wid) => {
                            const meta = WALLET_META[wid];
                            const logoSource = WALLET_LOGOS[wid];
                            const wObj = wallets.find((x) => x.walletId === wid);
                            const wBal = wObj ? (currency === 'USD' ? wObj.balanceUSD : wObj.balanceIQD) : 0;
                            const active = toWalletId === wid;
                            const sameAsSource = wid === walletId;
                            return (
                              <Pressable
                                key={wid}
                                disabled={sameAsSource}
                                onPress={() => !sameAsSource && setToWalletId(wid)}
                                style={[
                                  styles.walletLogoBtn,
                                  {
                                    borderColor: active ? meta.accent : 'transparent',
                                    borderWidth: active ? 2 : 0,
                                    backgroundColor: active ? `${meta.accent}1C` : 'transparent',
                                    opacity: sameAsSource ? 0.28 : 1,
                                    transform: [{ scale: active ? 1.04 : 1 }],
                                  },
                                ]}
                              >
                                {logoSource ? (
                                  <Image
                                    source={logoSource}
                                    style={active ? styles.walletLogoImgActive : styles.walletLogoImg}
                                    resizeMode="cover"
                                  />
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
                                <Text
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.65}
                                  style={{
                                    fontFamily: FONTS.bold,
                                    fontSize: active ? 15.5 : 13.5,
                                    color: active ? meta.accent : theme.textSecondary,
                                    marginTop: 5,
                                    textAlign: 'center',
                                    width: '100%',
                                  }}
                                >
                                  {formatMoney(wBal, currency)}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </GlassCard>
            ) : (
              <GlassCard style={styles.sectionCard}>
                <View style={[styles.availableCashRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <View style={[styles.availableCashLeft, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    <Banknote size={20} color={theme.primary} />
                    <Text style={{ color: theme.textSecondary, fontFamily: FONTS.bold, fontSize: 13 }}>
                      {t('availableCashNow')}
                    </Text>
                  </View>
                  <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 16 }}>
                    {formatMoney(availableCashIQD, systemCurrency)}
                  </Text>
                </View>
              </GlassCard>
            )}

            {/* Title, Person, Category, & Long Notes */}
            <GlassCard style={styles.sectionCard}>
              {(type === 'debt_given' || type === 'debt_taken') && (
                <>
                  <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                    {t('personName')}
                  </Text>
                  <TextInput
                    value={personName}
                    onChangeText={setPersonName}
                    placeholder={t('personName')}
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.textField,
                      {
                        color: theme.text,
                        backgroundColor: theme.inputBg,
                        borderColor: theme.glassBorder,
                        textAlign: rtl ? 'right' : 'left',
                      },
                    ]}
                  />
                </>
              )}

              {type !== 'debt_given' && type !== 'debt_taken' && (
                <>
                  <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                    {`${t('titleLabel')} / ${t('category')}`}
                  </Text>
                  <View
                    style={[
                      styles.comboBox,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: theme.glassBorder,
                        flexDirection: rtl ? 'row-reverse' : 'row',
                      },
                    ]}
                  >
                    <TextInput
                      value={title}
                      onChangeText={setTitle}
                      placeholder={
                        type === 'transfer'
                          ? language === 'ku'
                            ? 'هۆکاری گواستنەوە...'
                            : language === 'ar'
                            ? 'سبب التحويل...'
                            : 'Transfer reason...'
                          : getCategoryLabel(category)
                      }
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.comboInput,
                        {
                          color: theme.text,
                          textAlign: rtl ? 'right' : 'left',
                        },
                      ]}
                    />
                    <Pressable
                      onPress={() => setCatPickerOpen(true)}
                      style={[
                        styles.comboArrowBtn,
                        {
                          borderColor: theme.glassBorder,
                          borderLeftWidth: rtl ? 0 : 1,
                          borderRightWidth: rtl ? 1 : 0,
                        },
                      ]}
                    >
                      <ChevronDown size={19} color={theme.primary} />
                    </Pressable>
                  </View>
                </>
              )}

              <Text
                style={[
                  styles.label,
                  { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 12 },
                ]}
              >
                {t('noteLabel')}
              </Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                multiline
                numberOfLines={4}
                placeholder={t('notePlaceholder')}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.noteField,
                  {
                    color: theme.text,
                    backgroundColor: theme.inputBg,
                    borderColor: theme.glassBorder,
                    textAlign: rtl ? 'right' : 'left',
                  },
                ]}
              />
            </GlassCard>

            {/* Photo / Receipt Attachment */}
            <GlassCard style={styles.sectionCard}>
              <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {t('attachPhoto')}
              </Text>

              {photoUri ? (
                <View style={styles.previewWrap}>
                  <Image source={{ uri: photoUri }} style={styles.previewImg} resizeMode="cover" />
                  <Pressable
                    onPress={() => setPhotoUri(null)}
                    style={[styles.removePhotoBtn, { backgroundColor: theme.danger }]}
                  >
                    <Trash2 size={16} color="#FFFFFF" />
                    <Text style={styles.removePhotoText}>{t('removePhoto')}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={[styles.photoBtnRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <Pressable
                    onPress={() => pickImage(true)}
                    style={[
                      styles.photoBtn,
                      { backgroundColor: theme.inputBg, borderColor: theme.glassBorder },
                    ]}
                  >
                    <Camera size={20} color={theme.primary} />
                    <Text style={[styles.photoBtnText, { color: theme.text }]}>{t('takePhoto')}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => pickImage(false)}
                    style={[
                      styles.photoBtn,
                      { backgroundColor: theme.inputBg, borderColor: theme.glassBorder },
                    ]}
                  >
                    <ImageIcon size={20} color={theme.success} />
                    <Text style={[styles.photoBtnText, { color: theme.text }]}>{t('chooseGallery')}</Text>
                  </Pressable>
                </View>
              )}
            </GlassCard>

            {/* Clear Expense Source Banner */}
            {type === 'expense' && (() => {
              const selMeta = WALLET_META[walletId];
              const selWallet = wallets.find((x) => x.walletId === walletId);
              const selBal = selWallet ? (currency === 'USD' ? selWallet.balanceUSD : selWallet.balanceIQD) : 0;
              return (
                <View
                  style={{
                    flexDirection: rtl ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: `${selMeta.accent}55`,
                    backgroundColor: `${selMeta.accent}18`,
                    marginBottom: 10,
                  }}
                >
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 12.5, color: selMeta.accent }}>
                    {language === 'ku'
                      ? `💸 خەرجکردن لە: ${t(walletId)}`
                      : language === 'ar'
                      ? `💸 الصرف من: ${t(walletId)}`
                      : `💸 Deducting from: ${t(walletId)}`}
                  </Text>
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 12.5, color: theme.text }}>
                    {formatMoney(selBal, currency)}
                  </Text>
                </View>
              );
            })()}

            {/* Clear Transfer Banner */}
            {type === 'transfer' && (
              <View
                style={{
                  flexDirection: rtl ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: `${theme.primary}55`,
                  backgroundColor: theme.primarySoft,
                  marginBottom: 10,
                }}
              >
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12.5, color: theme.primary }}>
                  {language === 'ku'
                    ? `🔄 گواستنەوە: ${t(walletId)} ← ${t(toWalletId)}`
                    : language === 'ar'
                    ? `🔄 تحويل: ${t(walletId)} ← ${t(toWalletId)}`
                    : `🔄 Transfer: ${t(walletId)} → ${t(toWalletId)}`}
                </Text>
                <Text style={{ fontFamily: FONTS.bold, fontSize: 12.5, color: theme.text }}>
                  {amountText ? `${amountText} ${currency}` : currency}
                  {Number(feeText || 0) > 0
                    ? ` (+ ${feeText} ${language === 'ku' ? 'عمولە' : language === 'ar' ? 'عمولة' : 'fee'})`
                    : ''}
                </Text>
              </View>
            )}

            {/* Save Button */}
            <Pressable onPress={handleSave} disabled={saving} style={styles.saveWrap}>
              <LinearGradient
                colors={themeMode === 'dark' ? ['#38BDF8', '#2563EB'] : ['#007AFF', '#2563EB']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveBtn}
              >
                <Text style={styles.saveText}>{t('saveRecord')}</Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Category Select Picker Modal */}
        <Modal
          visible={catPickerOpen}
          animationType="fade"
          transparent
          onRequestClose={() => setCatPickerOpen(false)}
        >
          <View style={styles.pickerOverlay}>
            <GlassCard strong style={styles.pickerCard}>
              <View style={[styles.pickerHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Text style={[styles.pickerTitle, { color: theme.text }]}>
                  {t('selectCategory')}
                </Text>
                <Pressable
                  onPress={() => setCatPickerOpen(false)}
                  style={[styles.closeBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                >
                  <X size={18} color={theme.text} />
                </Pressable>
              </View>

              {/* Inline Add New Custom Category */}
              <View style={[styles.addCatRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <TextInput
                  value={newCatName}
                  onChangeText={setNewCatName}
                  placeholder={t('newCategoryPlaceholder')}
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.addCatInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                      borderColor: theme.glassBorder,
                      textAlign: rtl ? 'right' : 'left',
                    },
                  ]}
                />
                <Pressable
                  onPress={handleAddCustomCategory}
                  style={[styles.addCatBtn, { backgroundColor: theme.primary }]}
                >
                  <Plus size={16} color="#FFFFFF" />
                  <Text style={styles.addCatBtnText}>{t('addCategory')}</Text>
                </Pressable>
              </View>

              <ScrollView style={styles.pickerList} showsVerticalScrollIndicator={false}>
                {filteredCategories.map((item) => {
                  const selected = category === item.name;
                  const canDelete = item.usageCount === 0;
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.pickerItemRow,
                        {
                          flexDirection: rtl ? 'row-reverse' : 'row',
                          backgroundColor: selected ? theme.primarySoft : theme.inputBg,
                          borderColor: selected ? theme.primary : theme.glassBorder,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => {
                          setCategory(item.name);
                          setTitle(getCategoryLabel(item.name));
                          setCatPickerOpen(false);
                        }}
                        style={[
                          styles.pickerItemMain,
                          { flexDirection: rtl ? 'row-reverse' : 'row' },
                        ]}
                      >
                        <Text
                          style={{
                            color: selected ? theme.primary : theme.text,
                            fontFamily: FONTS.bold,
                            fontSize: 14,
                            lineHeight: 22,
                          }}
                        >
                          {getCategoryLabel(item.name)}
                        </Text>
                        {selected && <Check size={16} color={theme.primary} />}
                      </Pressable>

                      {canDelete ? (
                        <Pressable
                          onPress={() => handleDeleteCategory(item.id, item.name)}
                          style={[styles.delCatBtn, { backgroundColor: theme.dangerSoft }]}
                        >
                          <Trash2 size={15} color={theme.danger} />
                        </Pressable>
                      ) : (
                        <Text style={{ color: theme.textMuted, fontFamily: FONTS.regular, fontSize: 11 }}>
                          ({item.usageCount})
                        </Text>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            </GlassCard>
          </View>
        </Modal>
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 20,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 14,
  },
  chipRow: {
    gap: 6,
    paddingVertical: 4,
    width: '100%',
    alignItems: 'center',
  },
  typeChip: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCard: {},
  label: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    marginBottom: 8,
  },
  amountRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  amountDisplayBtn: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  amountInput: {
    fontFamily: FONTS.bold,
    fontSize: 28,
    lineHeight: 36,
  },
  iqdBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  inlineKeypadWrap: {
    marginTop: 12,
  },
  keypadOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  keypadSheet: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 26,
  },
  keypadDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  keypadBigNum: {
    fontFamily: FONTS.bold,
    fontSize: 32,
    lineHeight: 40,
  },
  keypadCurBadge: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  presetRow: {
    flexWrap: 'nowrap',
    gap: 5,
    marginBottom: 12,
  },
  presetChip: {
    flex: 1,
    paddingHorizontal: 4,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numpadGrid: {
    gap: 8,
    marginBottom: 12,
  },
  numpadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  numKey: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numKeyText: {
    fontFamily: FONTS.bold,
    fontSize: 22,
  },
  keypadActions: {
    flexDirection: 'row',
    gap: 10,
  },
  clearKeyBtn: {
    width: 64,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneKeyBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  currencyGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  currencyPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  walletRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  walletLogoBtn: {
    width: '31%',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  walletLogoImg: {
    width: 34,
    height: 34,
    borderRadius: 10,
  },
  walletLogoImgActive: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  availableCashRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  availableCashLeft: {
    alignItems: 'center',
    gap: 8,
  },
  textField: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 15,
    marginBottom: 10,
  },
  comboBox: {
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: 6,
  },
  comboInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  comboArrowBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  pickerCard: {
    maxHeight: '78%',
    borderRadius: 24,
  },
  pickerHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
  },
  addCatRow: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  addCatInput: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  addCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
  },
  addCatBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  pickerList: {
    maxHeight: 320,
  },
  pickerItemRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    gap: 8,
  },
  pickerItemMain: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  delCatBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteField: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
    minHeight: 96,
    textAlignVertical: 'top',
  },
  photoBtnRow: {
    gap: 10,
  },
  photoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  photoBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  previewWrap: {
    gap: 10,
  },
  previewImg: {
    width: '100%',
    height: 200,
    borderRadius: 16,
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
  removePhotoText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  saveWrap: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 4,
  },
  saveBtn: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
});
