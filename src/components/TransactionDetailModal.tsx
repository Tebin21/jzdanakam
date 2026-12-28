import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCircle2, Pencil, Trash2 } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { InlineAmountKeypad } from './InlineAmountKeypad';
import { GlassCard, LiquidBackground, ModalHeaderBar } from './LiquidGlass';
import { FONTS, WALLET_META } from '../theme/theme';
import { Transaction } from '../types';

interface Props {
  transaction: Transaction | null;
  onClose: () => void;
  onEdit?: (tx: Transaction) => void;
}

export const TransactionDetailModal: React.FC<Props> = ({ transaction, onClose, onEdit }) => {
  const { theme, rtl, language, t, formatMoney, payDebt, removeTransaction } = useApp();
  const [partialText, setPartialText] = useState('');

  if (!transaction) return null;

  const isDebt = transaction.type === 'debt_given' || transaction.type === 'debt_taken';
  const remaining = Math.max(0, transaction.amount - transaction.settledAmount);
  const walletMeta = WALLET_META[transaction.walletId];

  const handleSettleFull = async () => {
    await payDebt(transaction.id, remaining);
    onClose();
  };

  const handlePartialPay = async () => {
    const val = parseFloat(partialText.replace(/,/g, ''));
    if (!val || val <= 0) return;
    await payDebt(transaction.id, val);
    setPartialText('');
    onClose();
  };

  const handleDelete = () => {
    Alert.alert(t('delete'), t('confirmDelete'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          await removeTransaction(transaction.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible={!!transaction} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <LiquidBackground>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={{ marginHorizontal: -16 }}>
            <ModalHeaderBar title={t('details')} onClose={onClose} />
          </View>
          <GlassCard strong>
            <Text style={[styles.title, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {transaction.title}
            </Text>
            <Text style={[styles.amount, { color: theme.primary, textAlign: rtl ? 'right' : 'left' }]}>
              {formatMoney(transaction.amount, transaction.currency)}
            </Text>

            <View style={[styles.metaRow, { flexDirection: rtl ? 'row-reverse' : 'row', gap: 8, alignItems: 'center' }]}>
              <View style={[styles.badge, { backgroundColor: `${walletMeta.accent}24` }]}>
                <Text style={{ color: walletMeta.accent, fontFamily: FONTS.bold, fontSize: 12 }}>
                  {t(transaction.walletId)}
                </Text>
              </View>
              {transaction.type === 'transfer' && !!transaction.toWalletId && (
                <>
                  <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, fontSize: 13 }}>
                    {rtl ? '←' : '→'}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: `${WALLET_META[transaction.toWalletId].accent}24` }]}>
                    <Text style={{ color: WALLET_META[transaction.toWalletId].accent, fontFamily: FONTS.bold, fontSize: 12 }}>
                      {t(transaction.toWalletId)}
                    </Text>
                  </View>
                </>
              )}
            </View>

            <View style={styles.timeBox}>
              <Text style={[styles.timeText, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                {language === 'ar'
                  ? 'وقت الإدخال: '
                  : language === 'en'
                  ? 'Created: '
                  : 'کاتی داخڵکردن: '}
                {new Date(transaction.createdAt).toLocaleString()}
              </Text>
              {!!transaction.updatedAt && (
                <Text style={[styles.timeText, { color: theme.primary, textAlign: rtl ? 'right' : 'left' }]}>
                  {language === 'ar'
                    ? 'آخر تعديل: '
                    : language === 'en'
                    ? 'Last edited: '
                    : 'کاتی دەستکاریکردن: '}
                  {new Date(transaction.updatedAt).toLocaleString()}
                </Text>
              )}
            </View>

            {!!transaction.personName && (
              <View style={styles.infoBlock}>
                <Text style={[styles.infoLabel, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                  {t('personName')}
                </Text>
                <Text style={[styles.infoVal, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                  {transaction.personName}
                </Text>
              </View>
            )}

            {!!transaction.note && (
              <View style={styles.infoBlock}>
                <Text style={[styles.infoLabel, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                  {t('noteLabel')}
                </Text>
                <Text style={[styles.noteText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                  {transaction.note}
                </Text>
              </View>
            )}
          </GlassCard>

          {transaction.photoUri && (
            <GlassCard>
              <Text style={[styles.infoLabel, { color: theme.textMuted, marginBottom: 8, textAlign: rtl ? 'right' : 'left' }]}>
                {t('attachPhoto')}
              </Text>
              <Image source={{ uri: transaction.photoUri }} style={styles.photo} resizeMode="contain" />
            </GlassCard>
          )}

          {isDebt && (
            <GlassCard>
              <View style={[styles.debtStats, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <View>
                  <Text style={[styles.infoLabel, { color: theme.textMuted }]}>{t('paid')}</Text>
                  <Text style={[styles.debtVal, { color: theme.success }]}>
                    {formatMoney(transaction.settledAmount, transaction.currency)}
                  </Text>
                </View>
                <View>
                  <Text style={[styles.infoLabel, { color: theme.textMuted }]}>{t('remaining')}</Text>
                  <Text style={[styles.debtVal, { color: theme.warning }]}>
                    {formatMoney(remaining, transaction.currency)}
                  </Text>
                </View>
              </View>

              {!transaction.isSettled && (
                <View style={styles.payBox}>
                  <InlineAmountKeypad
                    value={partialText}
                    onChange={setPartialText}
                    placeholder={t('payAmount')}
                    currencyLabel={transaction.currency}
                  />
                  <Pressable
                    onPress={handlePartialPay}
                    style={[styles.partialBtn, { backgroundColor: theme.primary }]}
                  >
                    <Text style={styles.btnText}>{t('partialPay')}</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleSettleFull}
                    style={[styles.settleBtn, { backgroundColor: theme.success }]}
                  >
                    <CheckCircle2 size={18} color="#FFFFFF" />
                    <Text style={styles.btnText}>{t('markSettled')}</Text>
                  </Pressable>
                </View>
              )}
            </GlassCard>
          )}

          <View style={[styles.actionRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {onEdit && (
              <Pressable
                onPress={() => onEdit(transaction)}
                style={[
                  styles.editBtn,
                  { backgroundColor: theme.primarySoft, borderColor: theme.primary },
                ]}
              >
                <Pencil size={17} color={theme.primary} />
                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 15 }}>
                  {language === 'ar' ? 'تعديل' : language === 'en' ? 'Edit' : 'دەستکاریکردن'}
                </Text>
              </Pressable>
            )}
            <Pressable
              onPress={handleDelete}
              style={[
                styles.deleteBtn,
                { flex: 1, backgroundColor: theme.dangerSoft, borderColor: theme.danger },
              ]}
            >
              <Trash2 size={18} color={theme.danger} />
              <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 15 }}>
                {t('delete')}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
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
  headerTitle: { fontFamily: FONTS.bold, fontSize: 20 },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: 16, paddingBottom: 40, gap: 14 },
  title: { fontFamily: FONTS.bold, fontSize: 20, marginBottom: 4 },
  amount: { fontFamily: FONTS.bold, fontSize: 30, marginBottom: 10 },
  metaRow: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  timeBox: { gap: 3, marginBottom: 6 },
  timeText: { fontFamily: FONTS.regular, fontSize: 12 },
  actionRow: { gap: 10 },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  infoBlock: { marginTop: 12 },
  infoLabel: { fontFamily: FONTS.bold, fontSize: 12, marginBottom: 4 },
  infoVal: { fontFamily: FONTS.bold, fontSize: 16 },
  noteText: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 22 },
  photo: { width: '100%', height: 260, borderRadius: 16 },
  debtStats: { justifyContent: 'space-between', marginBottom: 12 },
  debtVal: { fontFamily: FONTS.bold, fontSize: 18 },
  payBox: { gap: 10 },
  partialRow: { gap: 8, alignItems: 'center' },
  partialInput: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 15,
  },
  partialBtn: { paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14 },
  settleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 16,
  },
  btnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 14 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
});
