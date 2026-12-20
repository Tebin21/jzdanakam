import React from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Crown, MessageCircle, PhoneCall, ShieldAlert, X } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard } from './LiquidGlass';
import { FONTS } from '../theme/theme';

const CONTACT_PHONE = '0708229696';
const WHATSAPP_URL = 'https://wa.me/964708229696';

export const UpgradeLimitModal: React.FC = () => {
  const { theme, rtl, t, limitBlock, clearLimitBlock } = useApp();

  if (!limitBlock) return null;

  const reasonText =
    limitBlock.reason === 'ACCOUNT_SUSPENDED'
      ? t('accountPausedMsg')
      : limitBlock.reason === 'PLAN_EXPIRED'
      ? t('planExpiredMsg')
      : limitBlock.reason === 'DAILY_LIMIT_REACHED'
      ? `${t('dailyLimitMsg')} (${limitBlock.todayCount}/${limitBlock.dailyLimit})`
      : `${t('totalLimitMsg')} (${limitBlock.totalCount}/${limitBlock.totalLimit})`;

  return (
    <Modal visible={!!limitBlock} transparent animationType="fade" onRequestClose={clearLimitBlock}>
      <View style={styles.overlay}>
        <GlassCard strong style={styles.card}>
          <View style={[styles.topRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={[styles.iconCircle, { backgroundColor: theme.warningSoft }]}>
              {limitBlock.reason === 'ACCOUNT_SUSPENDED' ? (
                <ShieldAlert size={24} color={theme.danger} />
              ) : (
                <Crown size={24} color={theme.warning} />
              )}
            </View>
            <Pressable
              onPress={clearLimitBlock}
              style={[styles.closeBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
            >
              <X size={18} color={theme.text} />
            </Pressable>
          </View>

          <Text style={[styles.title, { color: theme.text }]}>{t('limitReachedTitle')}</Text>
          <Text style={[styles.reason, { color: theme.danger }]}>{reasonText}</Text>

          <Text style={[styles.msg, { color: theme.textSecondary }]}>
            {t('contactUpgradeMsg')}
          </Text>

          <View style={[styles.phoneBox, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.phoneNum, { color: theme.primary }]}>{CONTACT_PHONE}</Text>
          </View>

          <View style={styles.btnCol}>
            <Pressable
              onPress={() => Linking.openURL(WHATSAPP_URL).catch(() => {})}
              style={[styles.actionBtn, { backgroundColor: '#16A34A' }]}
            >
              <MessageCircle size={19} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('contactWhatsapp')}</Text>
            </Pressable>

            <Pressable
              onPress={() => Linking.openURL(`tel:${CONTACT_PHONE}`).catch(() => {})}
              style={[styles.actionBtn, { backgroundColor: theme.primary }]}
            >
              <PhoneCall size={18} color="#FFFFFF" />
              <Text style={styles.actionText}>{t('contactCallSim')}</Text>
            </Pressable>
          </View>
        </GlassCard>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    maxWidth: 440,
    alignSelf: 'center',
    width: '100%',
    borderRadius: 26,
  },
  topRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    textAlign: 'center',
    marginBottom: 6,
  },
  reason: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },
  msg: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 12,
  },
  phoneBox: {
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 16,
  },
  phoneNum: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    letterSpacing: 1,
  },
  btnCol: {
    gap: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  actionText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
});
