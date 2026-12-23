import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { ArrowUpCircle } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground } from './LiquidGlass';
import { AppUpdatePolicy, fetchAppUpdatePolicyFromFirebase } from '../services/firebaseAdmin';
import { FONTS } from '../theme/theme';

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n.replace(/[^\d]/g, ''), 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n.replace(/[^\d]/g, ''), 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export const AppUpdateModal: React.FC = () => {
  const { theme, language, rtl } = useApp();
  const [policy, setPolicy] = useState<AppUpdatePolicy | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const currentVersion = Constants.expoConfig?.version || '1.0.0';

  const checkUpdate = useCallback(async () => {
    const remote = await fetchAppUpdatePolicyFromFirebase();
    if (!remote || !remote.forceUpdateEnabled) {
      setPolicy(null);
      return;
    }
    if (remote.minRequiredVersion && compareVersions(currentVersion, remote.minRequiredVersion) >= 0) {
      setPolicy(null);
      return;
    }
    setPolicy(remote);
  }, [currentVersion]);

  useEffect(() => {
    const t = setTimeout(() => {
      void checkUpdate();
    }, 0);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkUpdate();
    });
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [checkUpdate]);

  const visible = Boolean(policy && policy.forceUpdateEnabled && (!dismissed || policy.forceUpdateMandatory));
  if (!visible || !policy) return null;

  const storeUrl = Platform.OS === 'ios' ? policy.iosStoreUrl : policy.androidStoreUrl;
  const titleText =
    language === 'ar'
      ? 'يتوفر تحديث جديد'
      : language === 'en'
      ? 'New Update Available'
      : 'وەشانێکی نوێ بەردەستە';
  const defaultBody =
    language === 'ar'
      ? 'يرجى تحديث التطبيق للحصول على أحدث المزايا والتحسينات.'
      : language === 'en'
      ? 'Please update Jzdanakam to get the latest features and improvements.'
      : 'تکایە ئەپی جزدانەکەم نوێ بکەرەوە بۆ بەدەستهێنانی تایبەتمەندییە نوێیەکان و خێرایی زیاتر.';
  const btnLabel =
    Platform.OS === 'ios'
      ? language === 'ar'
        ? 'تحديث من App Store'
        : language === 'en'
        ? 'Update on App Store'
        : 'نوێکردنەوە لە App Store'
      : language === 'ar'
      ? 'تحديث من Google Play'
      : language === 'en'
      ? 'Update on Google Play'
      : 'نوێکردنەوە لە Google Play';
  const laterLabel = language === 'ar' ? 'لاحقاً' : language === 'en' ? 'Later' : 'دواتر';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!policy.forceUpdateMandatory) setDismissed(true);
      }}
    >
      <LiquidBackground>
        <View style={styles.container}>
          <GlassCard strong style={styles.card}>
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
              <Text style={[styles.badgeText, { color: theme.primary }]}>
                {policy.minRequiredVersion
                  ? `v${currentVersion} → v${policy.minRequiredVersion}`
                  : `v${currentVersion}`}
              </Text>
            </View>
            <Text style={[styles.title, { color: theme.text }]}>{titleText}</Text>
            <Text style={[styles.body, { color: theme.textSecondary, textAlign: rtl ? 'center' : 'center' }]}>
              {policy.updateMessage || defaultBody}
            </Text>

            <Pressable
              onPress={() => {
                void Linking.openURL(storeUrl);
              }}
              style={[styles.updateBtn, { backgroundColor: theme.primary }]}
            >
              <ArrowUpCircle size={20} color="#FFFFFF" />
              <Text style={styles.updateBtnText}>{btnLabel}</Text>
            </Pressable>

            {!policy.forceUpdateMandatory && (
              <Pressable onPress={() => setDismissed(true)} style={styles.laterBtn}>
                <Text style={[styles.laterText, { color: theme.textMuted }]}>{laterLabel}</Text>
              </Pressable>
            )}
          </GlassCard>
        </View>
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 22,
    marginBottom: 14,
  },
  badge: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
    marginBottom: 10,
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 22,
  },
  updateBtn: {
    width: '100%',
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  updateBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  laterBtn: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  laterText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
});
