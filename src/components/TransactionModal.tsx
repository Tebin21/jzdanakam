import React, { useState } from 'react';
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
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Banknote, Camera, Image as ImageIcon, Trash2, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground } from './LiquidGlass';
import { FONTS, WALLET_LOGOS, WALLET_META } from '../theme/theme';
import { Currency, TransactionType, WalletId } from '../types';

interface TransactionModalProps {
  visible: boolean;
  initialType?: TransactionType;
  initialWallet?: WalletId;
  onClose: () => void;
}

const CATEGORIES = [
  'catShopping',
  'catFood',
  'catBills',
  'catTransport',
  'catHealth',
  'catSalary',
  'catBusiness',
  'catGift',
  'catOther',
] as const;

export const TransactionModal: React.FC<TransactionModalProps> = ({
  visible,
  initialType = 'expense',
  initialWallet = 'fib',
  onClose,
}) => {
  const { theme, themeMode, rtl, t, createRecord } = useApp();

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountText, setAmountText] = useState('');
  const [currency, setCurrency] = useState<Currency>('IQD');
  const [walletId, setWalletId] = useState<WalletId>(initialWallet);
  const [toWalletId, setToWalletId] = useState<WalletId>('fastpay');
  const [category, setCategory] = useState<string>('catShopping');
  const [title, setTitle] = useState('');
  const [personName, setPersonName] = useState('');
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const resetAndClose = () => {
    setAmountText('');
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

    const fallbackTitle =
      title.trim() ||
      (type === 'debt_given' || type === 'debt_taken'
        ? personName.trim() || t(type === 'debt_given' ? 'typeDebtGiven' : 'typeDebtTaken')
        : t(category as (typeof CATEGORIES)[number]));

    setSaving(true);
    try {
      await createRecord({
        type,
        amount: parsedAmount,
        currency,
        walletId,
        toWalletId: type === 'transfer' ? toWalletId : null,
        category,
        title: fallbackTitle,
        note: note.trim(),
        personName: personName.trim(),
        photoUri,
      });
      resetAndClose();
    } finally {
      setSaving(false);
    }
  };

  const types: { id: TransactionType; label: string; color: string }[] = [
    { id: 'expense', label: t('typeExpense'), color: theme.danger },
    { id: 'income', label: t('typeIncome'), color: theme.success },
    { id: 'debt_given', label: t('typeDebtGiven'), color: theme.warning },
    { id: 'debt_taken', label: t('typeDebtTaken'), color: theme.info },
    { id: 'transfer', label: t('typeTransfer'), color: theme.primary },
  ];

  const walletList: WalletId[] = ['fib', 'fastpay', 'qi', 'asiapay', 'cash'];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={resetAndClose}>
      <LiquidBackground>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={[styles.headerTitle, { color: theme.text }]}>{t('addRecord')}</Text>
            <Pressable
              onPress={resetAndClose}
              style={[styles.closeBtn, { backgroundColor: theme.glassBg, borderColor: theme.glassBorder }]}
            >
              <X size={20} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Transaction Type Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {types.map((item) => {
                const active = type === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setType(item.id)}
                    style={[
                      styles.typeChip,
                      {
                        backgroundColor: active ? item.color : theme.glassBg,
                        borderColor: active ? item.color : theme.glassBorder,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? '#FFFFFF' : theme.text,
                        fontFamily: FONTS.bold,
                        fontSize: 13,
                      }}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Amount & Currency */}
            <GlassCard strong style={styles.sectionCard}>
              <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {t('amount')}
              </Text>
              <View style={[styles.amountRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <TextInput
                  value={amountText}
                  onChangeText={setAmountText}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.amountInput, { color: theme.text }]}
                />
                <View style={styles.currencyGroup}>
                  {(['IQD', 'USD'] as Currency[]).map((cur) => {
                    const active = currency === cur;
                    return (
                      <Pressable
                        key={cur}
                        onPress={() => setCurrency(cur)}
                        style={[
                          styles.currencyPill,
                          {
                            backgroundColor: active ? theme.primary : theme.inputBg,
                            borderColor: theme.glassBorder,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? '#FFFFFF' : theme.text,
                            fontFamily: FONTS.bold,
                            fontSize: 13,
                          }}
                        >
                          {cur}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </GlassCard>

            {/* Wallet Selector (FIB, FastPay, Qi, AsiaPay, Cash) - Single Row Logos Only */}
            <GlassCard style={styles.sectionCard}>
              <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {type === 'transfer' ? t('fromWallet') : t('wallet')}
              </Text>
              <View style={[styles.walletRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {walletList.map((wid) => {
                  const meta = WALLET_META[wid];
                  const logoSource = WALLET_LOGOS[wid];
                  const active = walletId === wid;
                  return (
                    <Pressable
                      key={wid}
                      onPress={() => setWalletId(wid)}
                      style={[
                        styles.walletLogoBtn,
                        {
                          borderColor: active ? meta.accent : theme.glassBorder,
                          borderWidth: active ? 2.5 : 1,
                          backgroundColor: active ? `${meta.accent}24` : theme.inputBg,
                          transform: [{ scale: active ? 1.04 : 1 }],
                        },
                      ]}
                    >
                      {logoSource ? (
                        <Image
                          source={logoSource}
                          style={styles.walletLogoImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <Banknote size={24} color={active ? meta.accent : theme.textSecondary} />
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {type === 'transfer' && (
                <>
                  <Text
                    style={[
                      styles.label,
                      { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 14 },
                    ]}
                  >
                    {t('toWallet')}
                  </Text>
                  <View style={[styles.walletRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    {walletList.map((wid) => {
                      const meta = WALLET_META[wid];
                      const logoSource = WALLET_LOGOS[wid];
                      const active = toWalletId === wid;
                      return (
                        <Pressable
                          key={wid}
                          onPress={() => setToWalletId(wid)}
                          style={[
                            styles.walletLogoBtn,
                            {
                              borderColor: active ? meta.accent : theme.glassBorder,
                              borderWidth: active ? 2.5 : 1,
                              backgroundColor: active ? `${meta.accent}24` : theme.inputBg,
                              transform: [{ scale: active ? 1.04 : 1 }],
                            },
                          ]}
                        >
                          {logoSource ? (
                            <Image
                              source={logoSource}
                              style={styles.walletLogoImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <Banknote size={24} color={active ? meta.accent : theme.textSecondary} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
            </GlassCard>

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

              <Text style={[styles.label, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {t('titleLabel')}
              </Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={t('titleLabel')}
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

              {type !== 'transfer' && (
                <>
                  <Text
                    style={[
                      styles.label,
                      { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 10 },
                    ]}
                  >
                    {t('category')}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.catRow}
                  >
                    {CATEGORIES.map((cat) => {
                      const active = category === cat;
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => setCategory(cat)}
                          style={[
                            styles.catChip,
                            {
                              backgroundColor: active ? theme.primarySoft : theme.inputBg,
                              borderColor: active ? theme.primary : theme.glassBorder,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: active ? theme.primary : theme.text,
                              fontFamily: FONTS.bold,
                              fontSize: 12,
                            }}
                          >
                            {t(cat)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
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
    gap: 8,
    paddingVertical: 4,
  },
  typeChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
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
  amountInput: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 32,
    paddingVertical: 6,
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  walletLogoBtn: {
    flex: 1,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 4,
  },
  walletLogoImg: {
    width: 40,
    height: 40,
    borderRadius: 11,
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
  catRow: {
    gap: 8,
    paddingVertical: 4,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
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
