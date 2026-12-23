import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  ImagePlus,
  Play,
  Send,
  Upload,
  X,
} from 'lucide-react-native';
import {
  MxCurrency,
  MxFaq,
  MxFeedback,
  MxGlobe,
  MxJsonFile,
  MxLogout,
  MxMobile,
  MxMoon,
  MxPalette,
  MxSun,
  MxSupport,
  MxTerms,
  MxTrash,
  MxVideoPlay,
  MxWallet,
} from '../components/MxIcons';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground, ModalHeaderBar, ResponsiveContainer } from '../components/LiquidGlass';
import {
  ABOUT_APP,
  ABOUT_BEXDERY,
  CUSTOM_SEVEN_COLORS,
  FAQ_LIST,
  PRESET_THEME_COLORS,
  TERMS_TEXT,
} from '../data/settingsContent';
import { deriveShortId, exportUserBackup, importUserBackup } from '../db/database';
import { fetchTutorialVideos, submitUserFeedback, TutorialVideo } from '../services/firebaseAdmin';
import {
  exportLocalBackupFile,
  fetchGoogleUserEmail,
  getDefaultGoogleClientId,
  GOOGLE_DISCOVERY,
  GOOGLE_DRIVE_SCOPES,
  importLocalBackupFile,
  isBackupPayloadNonEmpty,
  uploadBackupToDrive,
} from '../services/googleDrive';
import { FONTS, WALLET_LOGOS, WALLET_META } from '../theme/theme';
import { Language, WalletBalance, WalletId } from '../types';

WebBrowser.maybeCompleteAuthSession();

const GoogleDriveIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 87.3 78">
    <Path d="M6.6 66.85l3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8H0c0 1.55.4 3.1 1.2 4.5l5.4 9.35z" fill="#0066DA" />
    <Path d="M43.65 25L29.9 1.2C28.55 2 27.4 3.1 26.6 4.5L1.2 48.5C.4 49.9 0 51.45 0 53h27.5l16.15-28z" fill="#00AC47" />
    <Path d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5 7.9 12.3z" fill="#EA4335" />
    <Path d="M43.65 25L57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2L43.65 25z" fill="#00832D" />
    <Path d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2L59.8 53z" fill="#2684FC" />
    <Path d="M73.4 26.5l-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5L73.4 26.5z" fill="#FFBA00" />
  </Svg>
);

export const SettingsScreen: React.FC = () => {
  const {
    user,
    theme,
    themeMode,
    setThemeMode,
    language,
    setLanguage,
    rtl,
    t,
    signOut,
    deleteAccount,
    refreshData,
    updateProfile,
    driveToken,
    driveEmail,
    driveLastSync,
    transactions,
    wallets,
    reminders,
    plans,
    setDriveAuth,
    syncDriveNow,
    restoreDriveNow,
    accentColor,
    setAccentColor,
    enabledWallets,
    toggleWalletEnabled,
    setOnlyCashWallets,
    systemCurrency,
    setSystemCurrency,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const handledAuthCodeRef = useRef<string | null>(null);
  const [openSection, setOpenSection] = useState<
    'profile' | 'appearance' | 'colors' | 'language' | 'currency' | 'payments' | 'drive' | 'local' | 'tutorials' | 'help' | 'feedback' | 'terms' | 'faq' | 'about' | 'aboutApp' | null
  >(null);
  const [profileName, setProfileName] = useState(() => user?.fullName ?? '');
  const [profilePass, setProfilePass] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [tutorials, setTutorials] = useState<TutorialVideo[]>([]);
  const [loadingTutorials, setLoadingTutorials] = useState(false);
  const [helpName, setHelpName] = useState('');
  const [helpMsg, setHelpMsg] = useState('');
  const [helpImage, setHelpImage] = useState<{ uri: string; dataUrl: string } | null>(null);
  const [fbName, setFbName] = useState('');
  const [fbMsg, setFbMsg] = useState('');
  const [fbImage, setFbImage] = useState<{ uri: string; dataUrl: string } | null>(null);
  const [sendingFb, setSendingFb] = useState(false);

  const pickFeedbackImage = async (target: 'help' | 'feedback') => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          language === 'ku' ? 'ڕێگەپێدان' : language === 'ar' ? 'الإذن' : 'Permission',
          language === 'ku'
            ? 'تکایە ڕێگە بە ئەپەکە بدە بۆ هەڵبژاردنی وێنە.'
            : language === 'ar'
            ? 'يرجى السماح للتطبيق بالوصول إلى الصور.'
            : 'Please allow photo library access.'
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.35,
        base64: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (!asset.base64) return;
      if (asset.base64.length > 750000) {
        Alert.alert(
          language === 'ku' ? 'وێنەکە زۆر گەورەیە' : language === 'ar' ? 'الصورة كبيرة جداً' : 'Image too large',
          language === 'ku'
            ? 'تکایە وێنەیەکی قەبارە بچووکتر هەڵبژێرە.'
            : language === 'ar'
            ? 'يرجى اختيار صورة أصغر حجماً.'
            : 'Please pick a smaller image.'
        );
        return;
      }
      const mime = asset.mimeType && asset.mimeType.startsWith('image/') ? asset.mimeType : 'image/jpeg';
      const picked = { uri: asset.uri, dataUrl: `data:${mime};base64,${asset.base64}` };
      if (target === 'help') setHelpImage(picked);
      else setFbImage(picked);
    } catch {
      Alert.alert(t('syncError'));
    }
  };
  const [showCustomPalette, setShowCustomPalette] = useState(false);
  const [hexInput, setHexInput] = useState(() => accentColor ?? '#007AFF');
  const [spectrumWidth, setSpectrumWidth] = useState(260);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const toggleSection = (
    key: 'profile' | 'appearance' | 'colors' | 'language' | 'currency' | 'payments' | 'drive' | 'local' | 'tutorials' | 'help' | 'feedback' | 'terms' | 'faq' | 'about' | 'aboutApp'
  ) => {
    setOpenSection((prev) => {
      const next = prev === key ? null : key;
      if (next === 'profile') {
        setProfileName(user?.fullName ?? '');
        setProfilePass('');
      }
      if (next === 'tutorials') {
        setLoadingTutorials(true);
        fetchTutorialVideos()
          .then((list) => setTutorials(list))
          .finally(() => setLoadingTutorials(false));
      }
      return next;
    });
  };

  const openTutorialVideo = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        enableBarCollapsing: true,
        showTitle: true,
      });
    } catch {
      Alert.alert(language === 'ku' ? 'هەڵە' : language === 'ar' ? 'خطأ' : 'Error', url);
    }
  };

  const hslToHex = (h: number, s = 88, l = 52) => {
    const lNorm = l / 100;
    const a = (s * Math.min(lNorm, 1 - lNorm)) / 100;
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color)
        .toString(16)
        .padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
  };

  const handleSpectrumTouch = (locationX: number) => {
    if (spectrumWidth <= 0) return;
    const ratio = Math.max(0, Math.min(1, locationX / spectrumWidth));
    const hue = Math.round(ratio * 360);
    const hex = hslToHex(hue);
    setHexInput(hex);
    setAccentColor(hex);
  };

  const handleApplyHex = () => {
    const normalized = hexInput.trim().startsWith('#') ? hexInput.trim() : `#${hexInput.trim()}`;
    if (/^#[0-9A-Fa-f]{6}$/.test(normalized)) {
      setHexInput(normalized.toUpperCase());
      setAccentColor(normalized.toUpperCase());
    } else {
      Alert.alert(t('themeColorsTitle'), '#RRGGBB (e.g. #10B981)');
    }
  };

  const cleanClientId = getDefaultGoogleClientId(Platform.OS);
  const reversedScheme = `com.googleusercontent.apps.${cleanClientId.replace('.apps.googleusercontent.com', '')}`;
  const redirectUri = `${reversedScheme}:/oauthredirect`;

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: cleanClientId,
      scopes: GOOGLE_DRIVE_SCOPES,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
      extraParams: {
        access_type: 'offline',
        prompt: 'consent',
      },
    },
    GOOGLE_DISCOVERY
  );

  useEffect(() => {
    if (response?.type === 'success' && response.params?.code && cleanClientId) {
      const authCode = response.params.code;
      if (handledAuthCodeRef.current === authCode) return;
      handledAuthCodeRef.current = authCode;
      AuthSession.exchangeCodeAsync(
        {
          clientId: cleanClientId,
          code: authCode,
          redirectUri,
          extraParams: request?.codeVerifier ? { code_verifier: request.codeVerifier } : undefined,
        },
        GOOGLE_DISCOVERY
      )
        .then(async (tokenRes) => {
          const token = tokenRes.accessToken;
          if (!token) throw new Error('No access token');
          const email = await fetchGoogleUserEmail(token).catch(() => 'Google Drive');
          setDriveAuth(token, email, tokenRes.refreshToken ?? null);
          Alert.alert(t('googleDriveSync'), t('syncSuccess'));
        })
        .catch(() => {
          Alert.alert(t('googleDriveSync'), t('syncError'));
        });
    } else if (response?.type === 'error') {
      Alert.alert(t('googleDriveSync'), response.error?.message || t('syncError'));
    }
  }, [response, cleanClientId, redirectUri, request?.codeVerifier, setDriveAuth, t]);

  const handleConnectDrive = async () => {
    if (request) {
      await promptAsync();
    } else {
      Alert.alert(t('googleDriveSync'), t('syncError'));
    }
  };

  const handleDriveBackup = async () => {
    if (!user || !driveToken) return;
    setBusy(true);
    try {
      const payload = await exportUserBackup(user.id);
      if (!isBackupPayloadNonEmpty(payload)) {
        Alert.alert(
          t('googleDriveSync'),
          language === 'ku'
            ? 'هیچ داتایەک نییە بۆ پاشەکەوتکردن (ئەکاونتەکە بەتاڵە).'
            : language === 'ar'
            ? 'لا توجد بيانات للنسخ الاحتياطي (الحساب فارغ).'
            : 'No data to back up yet (account is empty).'
        );
        return;
      }
      const ok = await syncDriveNow();
      if (!ok) {
        await uploadBackupToDrive(driveToken, payload, user.username);
      }
      const txCount = payload.transactions?.length ?? 0;
      const nonZeroWallets = (payload.wallets ?? []).filter(
        (w: WalletBalance) => Number(w.balanceIQD || 0) !== 0 || Number(w.balanceUSD || 0) !== 0
      ).length;
      Alert.alert(
        t('googleDriveSync'),
        language === 'ku'
          ? `پاشەکەوتکردن سەرکەوتوو بوو ✅\n• مامەڵەکان: ${txCount}\n• جزدانە چالاکەکان: ${nonZeroWallets}`
          : `${t('syncSuccess')}\nTransactions: ${txCount} • Wallets: ${nonZeroWallets}`
      );
    } catch (err) {
      const msg = String(err);
      Alert.alert(
        t('googleDriveSync'),
        msg.includes('TOKEN_EXPIRED')
          ? language === 'ku'
            ? 'ماوەی پەیوەندی گووگڵ درایڤ تەواو بووە، تکایە پچڕاندن بکە و دووبارە پەیوەندی بکەرەوە.'
            : 'Google Drive session expired, please disconnect and reconnect.'
          : `${t('syncError')}\n(${msg.replace('Error: ', '')})`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDriveRestore = async () => {
    if (!user || !driveToken) return;
    setBusy(true);
    try {
      const payload = await restoreDriveNow();
      if (!isBackupPayloadNonEmpty(payload)) {
        Alert.alert(
          t('googleDriveSync'),
          language === 'ku'
            ? 'پاشەکەوتەکەی ناو گووگڵ درایڤ بەتاڵە (٠ مامەڵە و ٠ باڵانس).'
            : language === 'ar'
            ? 'النسخة الاحتياطية في جوجل درايف فارغة (0 معاملات).'
            : 'The Google Drive backup is empty (0 records).'
        );
        return;
      }
      const txCount = payload.transactions?.length ?? 0;
      const nonZeroWallets = (payload.wallets ?? []).filter(
        (w: WalletBalance) => Number(w.balanceIQD || 0) !== 0 || Number(w.balanceUSD || 0) !== 0
      ).length;
      const remCount = payload.reminders?.length ?? 0;
      const planCount = payload.plans?.length ?? 0;
      Alert.alert(
        t('googleDriveSync'),
        language === 'ku'
          ? `گەڕاندنەوە سەرکەوتوو بوو ✅\n• مامەڵەکان: ${txCount}\n• جزدانەکان: ${nonZeroWallets}\n• بیرخەرەوەکان: ${remCount}\n• پلانەکان: ${planCount}`
          : `${t('syncSuccess')}\nTransactions: ${txCount} • Wallets: ${nonZeroWallets} • Reminders: ${remCount} • Plans: ${planCount}`
      );
    } catch (err) {
      const msg = String(err);
      Alert.alert(
        t('googleDriveSync'),
        msg.includes('NO_BACKUP_FOUND')
          ? language === 'ku'
            ? 'هێشتا هیچ پاشەکەوتێک لەسەر گووگڵ درایڤت نییە، سەرەتا پاشەکەوت بکە.'
            : 'No backup found on this Google Drive yet.'
          : msg.includes('TOKEN_EXPIRED')
          ? language === 'ku'
            ? 'ماوەی پەیوەندی گووگڵ درایڤ تەواو بووە، تکایە پچڕاندن بکە و دووبارە پەیوەندی بکەرەوە.'
            : 'Google Drive session expired, please disconnect and reconnect.'
          : `${t('syncError')}\n(${msg.replace('Error: ', '')})`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportLocal = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const payload = await exportUserBackup(user.id);
      await exportLocalBackupFile(payload);
    } catch {
      Alert.alert(t('localBackup'), t('syncError'));
    } finally {
      setBusy(false);
    }
  };

  const handleImportLocal = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const payload = await importLocalBackupFile();
      if (!payload) return;
      await importUserBackup(user.id, payload);
      await refreshData();
      Alert.alert(t('localBackup'), t('syncSuccess'));
    } catch {
      Alert.alert(t('localBackup'), t('syncError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ResponsiveContainer>
        <Text style={[styles.pageTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
          {t('tabSettings')}
        </Text>

        {/* User Profile */}
        <GlassCard strong style={styles.card}>
          <Pressable
            onPress={() => toggleSection('profile')}
            style={[styles.profileRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={[styles.avatar, { backgroundColor: user?.avatarColor ?? theme.primary }]}>
              <Text style={styles.avatarLetter}>
                {(user?.fullName ?? 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                {user?.fullName}
              </Text>
              <Text style={[styles.username, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                @{user?.username} • ID: #{user?.shortId || (user?.id ? deriveShortId(user.id) : '')}
              </Text>
            </View>
            {openSection === 'profile' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'profile' && (
            <View style={{ marginTop: 14, gap: 10 }}>
              <TextInput
                value={profileName}
                onChangeText={setProfileName}
                placeholder={
                  language === 'ar'
                    ? 'الاسم الكامل'
                    : language === 'en'
                    ? 'Full name'
                    : 'ناوی تەواو'
                }
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.clientInput,
                  {
                    color: theme.text,
                    backgroundColor: theme.inputBg,
                    borderColor: theme.glassBorder,
                    textAlign: rtl ? 'right' : 'left',
                  },
                ]}
              />
              <TextInput
                value={profilePass}
                onChangeText={setProfilePass}
                secureTextEntry
                placeholder={
                  language === 'ar'
                    ? 'كلمة مرور جديدة (اختياري)'
                    : language === 'en'
                    ? 'New password (optional)'
                    : 'وشەی نهێنی نوێ (ئیختیاری)'
                }
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.clientInput,
                  {
                    color: theme.text,
                    backgroundColor: theme.inputBg,
                    borderColor: theme.glassBorder,
                    textAlign: rtl ? 'right' : 'left',
                  },
                ]}
              />
              <Pressable
                disabled={savingProfile}
                onPress={async () => {
                  const cleanName = profileName.trim();
                  if (!cleanName) {
                    Alert.alert(t('fillAllFields'));
                    return;
                  }
                  if (profilePass.trim().length > 0 && profilePass.trim().length < 4) {
                    Alert.alert(
                      language === 'ku'
                        ? 'وشەی نهێنی دەبێت لانیکەم ٤ پیت بێت'
                        : language === 'ar'
                        ? 'يجب أن تكون كلمة المرور 4 أحرف على الأقل'
                        : 'Password must be at least 4 characters'
                    );
                    return;
                  }
                  setSavingProfile(true);
                  try {
                    await updateProfile(cleanName, profilePass.trim() || undefined);
                    setProfilePass('');
                    setOpenSection(null);
                    Alert.alert(
                      language === 'ku'
                        ? 'سەرکەوتوو بوو'
                        : language === 'ar'
                        ? 'تم الحفظ'
                        : 'Saved',
                      language === 'ku'
                        ? 'پرۆفایلەکەت بە سەرکەوتوویی نوێ کرایەوە'
                        : language === 'ar'
                        ? 'تم تحديث ملفك الشخصي بنجاح'
                        : 'Profile updated successfully'
                    );
                  } finally {
                    setSavingProfile(false);
                  }
                }}
                style={[styles.actionBtn, { backgroundColor: theme.primary }]}
              >
                <Check size={16} color="#FFFFFF" />
                <Text style={styles.actionText}>
                  {savingProfile
                    ? '...'
                    : language === 'ar'
                    ? 'حفظ التغييرات'
                    : language === 'en'
                    ? 'Save Changes'
                    : 'پاشەکەوتکردنی گۆڕانکارییەکان'}
                </Text>
              </Pressable>
            </View>
          )}
        </GlassCard>

        {/* Section 1: Appearance & Language */}
        <View style={[styles.groupHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.groupBar, { backgroundColor: theme.primary }]} />
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
            {t('secAppearanceLang')}
          </Text>
        </View>

        {/* Theme Mode (Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('appearance')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              {themeMode === 'dark' ? (
                <MxMoon size={25} color={theme.warning} />
              ) : (
                <MxSun size={25} color={theme.warning} />
              )}
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('appearance')}
            </Text>
            {openSection === 'appearance' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'appearance' && (
            <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 14 }]}>
              <Pressable
                onPress={() => setThemeMode('light')}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor: themeMode === 'light' ? theme.primary : theme.inputBg,
                    borderColor: theme.glassBorder,
                  },
                ]}
              >
                <MxSun size={16} color={themeMode === 'light' ? '#FFFFFF' : theme.text} />
                <Text
                  style={{
                    color: themeMode === 'light' ? '#FFFFFF' : theme.text,
                    fontFamily: FONTS.bold,
                    fontSize: 13,
                  }}
                >
                  {t('lightMode')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setThemeMode('dark')}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor: themeMode === 'dark' ? theme.primary : theme.inputBg,
                    borderColor: theme.glassBorder,
                  },
                ]}
              >
                <MxMoon size={16} color={themeMode === 'dark' ? '#FFFFFF' : theme.text} />
                <Text style={{ color: themeMode === 'dark' ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 13 }}>
                  {t('darkMode')}
                </Text>
              </Pressable>
            </View>
          )}
        </GlassCard>

        {/* Theme Accent Color (Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('colors')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxPalette size={25} color={theme.primary} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('themeColorsTitle')}
            </Text>
            {openSection === 'colors' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'colors' && (
            <>
              <View style={[styles.colorRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {PRESET_THEME_COLORS.map((c) => {
                  const active = theme.primary.toLowerCase() === c.hex.toLowerCase() && !showCustomPalette;
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => {
                        setShowCustomPalette(false);
                        setHexInput(c.hex);
                        setAccentColor(c.hex);
                      }}
                      style={[
                        styles.colorCircle,
                        {
                          backgroundColor: c.hex,
                          borderWidth: active ? 3 : 1,
                          borderColor: active ? theme.text : theme.glassBorder,
                        },
                      ]}
                    >
                      {active && <Check size={16} color="#FFFFFF" />}
                    </Pressable>
                  );
                })}

                <Pressable
                  onPress={() => setShowCustomPalette((v) => !v)}
                  style={[
                    styles.customColorPill,
                    {
                      backgroundColor: showCustomPalette ? theme.primary : theme.inputBg,
                      borderColor: showCustomPalette ? theme.primary : theme.glassBorder,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: showCustomPalette ? '#FFFFFF' : theme.text,
                      fontFamily: FONTS.bold,
                      fontSize: 12,
                    }}
                  >
                    {t('customColorBtn')}
                  </Text>
                </Pressable>
              </View>

              {showCustomPalette && (
                <View style={[styles.customPaletteWrap, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}>
                  <View
                    onLayout={(e) => setSpectrumWidth(e.nativeEvent.layout.width)}
                    onStartShouldSetResponder={() => true}
                    onMoveShouldSetResponder={() => true}
                    onResponderGrant={(e) => handleSpectrumTouch(e.nativeEvent.locationX)}
                    onResponderMove={(e) => handleSpectrumTouch(e.nativeEvent.locationX)}
                    style={styles.spectrumTouchWrap}
                  >
                    <LinearGradient
                      colors={['#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF', '#FF0000']}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={styles.spectrumBar}
                    />
                  </View>

                  <View style={[styles.colorRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 10 }]}>
                    {CUSTOM_SEVEN_COLORS.map((hex) => {
                      const active = accentColor?.toLowerCase() === hex.toLowerCase();
                      return (
                        <Pressable
                          key={hex}
                          onPress={() => {
                            setHexInput(hex);
                            setAccentColor(hex);
                          }}
                          style={[
                            styles.colorCircleSmall,
                            {
                              backgroundColor: hex,
                              borderWidth: active ? 3 : 1,
                              borderColor: active ? theme.text : theme.glassBorder,
                            },
                          ]}
                        >
                          {active && <Check size={14} color="#FFFFFF" />}
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={[styles.hexRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    <View style={[styles.hexPreview, { backgroundColor: theme.primary, borderColor: theme.glassBorder }]} />
                    <TextInput
                      value={hexInput}
                      onChangeText={setHexInput}
                      placeholder="#007AFF"
                      placeholderTextColor={theme.textMuted}
                      autoCapitalize="characters"
                      maxLength={7}
                      style={[
                        styles.hexInput,
                        { color: theme.text, backgroundColor: theme.glassBg, borderColor: theme.glassBorder },
                      ]}
                    />
                    <Pressable
                      onPress={handleApplyHex}
                      style={[styles.hexApplyBtn, { backgroundColor: theme.primary }]}
                    >
                      <Check size={16} color="#FFFFFF" />
                    </Pressable>
                  </View>
                </View>
              )}
            </>
          )}
        </GlassCard>

        {/* 3 Languages (Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('language')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxGlobe size={25} color={theme.info} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('language')}
            </Text>
            {openSection === 'language' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'language' && (
            <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 14 }]}>
              {(
                [
                  { code: 'ku', label: 'کوردی' },
                  { code: 'ar', label: 'العربية' },
                  { code: 'en', label: 'English' },
                ] as { code: Language; label: string }[]
              ).map((item) => {
                const active = language === item.code;
                return (
                  <Pressable
                    key={item.code}
                    onPress={() => setLanguage(item.code)}
                    style={[
                      styles.optionBtn,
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
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </GlassCard>

        {/* System Currency (IQD vs USD, fixed across whole app) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('currency')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxCurrency size={25} color={theme.success} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {language === 'ar' ? 'عملة النظام' : language === 'en' ? 'System Currency' : 'دراوی سیستەم'}
            </Text>
            {openSection === 'currency' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'currency' && (
            <View style={{ marginTop: 14, gap: 8 }}>
              <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {(
                  [
                    {
                      code: 'IQD' as const,
                      label: language === 'ar' ? 'دينار (IQD)' : language === 'en' ? 'Dinar (IQD)' : 'دینار (IQD)',
                    },
                    {
                      code: 'USD' as const,
                      label: language === 'ar' ? 'دولار ($ USD)' : language === 'en' ? 'Dollar ($ USD)' : 'دۆلار ($ USD)',
                    },
                  ]
                ).map((item) => {
                  const active = systemCurrency === item.code;
                  return (
                    <Pressable
                      key={item.code}
                      onPress={() => setSystemCurrency(item.code)}
                      style={[
                        styles.optionBtn,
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
                          fontSize: 13.5,
                        }}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={{ color: theme.textMuted, fontFamily: FONTS.regular, fontSize: 12, textAlign: rtl ? 'right' : 'left' }}>
                {language === 'ar'
                  ? 'سيتم تثبيت العملة المختارة في جميع شاشات التطبيق دون خلط.'
                  : language === 'en'
                  ? 'Selected currency is fixed across the entire app with no mixing.'
                  : 'دراوی هەڵبژێردراو لە هەموو بەشەکانی ئەپەکەدا جێگیر دەبێت بێ تێکەڵبوون.'}
              </Text>
            </View>
          )}
        </GlassCard>

        {/* Section 2: Data & Backup */}
        <View style={[styles.groupHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.groupBar, { backgroundColor: theme.primary }]} />
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
            {t('secDataBackup')}
          </Text>
        </View>

        {/* Manage Payment Methods (Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('payments')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxWallet size={25} color="#818CF8" />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('managePayments')}
            </Text>
            {openSection === 'payments' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'payments' && (
            <View style={{ marginTop: 14, gap: 10 }}>
              <Pressable
                onPress={setOnlyCashWallets}
                style={[
                  styles.onlyCashPill,
                  { backgroundColor: theme.primarySoft, borderColor: theme.primary },
                ]}
              >
                <MxCurrency size={16} color={theme.primary} />
                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 13 }}>
                  {t('onlyCashBtn')}
                </Text>
              </Pressable>

              {(['cash', 'fastpay', 'qi', 'asiapay', 'fib'] as WalletId[]).map((wid) => {
                const enabled = enabledWallets.includes(wid);
                const meta = WALLET_META[wid];
                const logoSource = WALLET_LOGOS[wid];
                return (
                  <View
                    key={wid}
                    style={[
                      styles.paymentToggleRow,
                      {
                        flexDirection: rtl ? 'row-reverse' : 'row',
                        backgroundColor: theme.inputBg,
                        borderColor: theme.glassBorder,
                      },
                    ]}
                  >
                    {logoSource ? (
                      <Image source={logoSource} style={styles.settingPayLogo} resizeMode="cover" />
                    ) : (
                      <View style={[styles.settingCashBadge, { backgroundColor: `${meta.accent}24` }]}>
                        <MxCurrency size={18} color={meta.accent} />
                      </View>
                    )}
                    <Text
                      style={{
                        flex: 1,
                        color: theme.text,
                        fontFamily: FONTS.bold,
                        fontSize: 14,
                        textAlign: rtl ? 'right' : 'left',
                      }}
                    >
                      {t(wid)}
                    </Text>
                    <Switch
                      value={enabled}
                      onValueChange={() => toggleWalletEnabled(wid)}
                      trackColor={{ false: theme.glassBorder, true: theme.primary }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                );
              })}
            </View>
          )}
        </GlassCard>

        {/* Google Drive Sync (Opens Full Screen Modal) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => setDriveModalOpen(true)}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <GoogleDriveIcon size={26} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                {t('googleDriveSync')}
              </Text>
              {driveToken && driveEmail ? (
                <Text
                  numberOfLines={1}
                  style={{
                    color: theme.success,
                    fontFamily: FONTS.regular,
                    fontSize: 11.5,
                    textAlign: rtl ? 'right' : 'left',
                  }}
                >
                  ● {driveEmail}
                </Text>
              ) : null}
            </View>
            <ChevronDown size={18} color={theme.textMuted} />
          </Pressable>
        </GlassCard>

        {/* Full-Screen Google Drive Status, Safety & Guide Modal */}
        <Modal
          visible={driveModalOpen}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setDriveModalOpen(false)}
        >
          <LiquidBackground>
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              <ResponsiveContainer>
                <View style={{ marginHorizontal: -16, marginBottom: 14 }}>
                  <ModalHeaderBar
                    title={t('googleDriveSync')}
                    onClose={() => setDriveModalOpen(false)}
                  />
                </View>

                {/* Status Card */}
                <GlassCard strong style={styles.card}>
                  <View style={{ alignItems: 'center', gap: 10, paddingVertical: 8 }}>
                    <GoogleDriveIcon size={46} />
                    <View
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 5,
                        borderRadius: 16,
                        backgroundColor: driveToken ? theme.successSoft : theme.dangerSoft,
                      }}
                    >
                      <Text
                        style={{
                          color: driveToken ? theme.success : theme.danger,
                          fontFamily: FONTS.bold,
                          fontSize: 13,
                        }}
                      >
                        {driveToken
                          ? `${t('connectedAs')} ${driveEmail}`
                          : language === 'ku'
                          ? 'پەیوەست نەکراوە بە گووگڵ درایڤ'
                          : language === 'ar'
                          ? 'غير متصل بجوجل درايف'
                          : 'Not connected to Google Drive'}
                      </Text>
                    </View>
                    {!!driveToken && !!driveLastSync && (
                      <Text style={{ color: theme.textMuted, fontFamily: FONTS.regular, fontSize: 12 }}>
                        {language === 'ku' ? 'دواین پاشەکەوت: ' : 'Last sync: '}
                        {new Date(driveLastSync).toLocaleString()}
                      </Text>
                    )}
                  </View>
                </GlassCard>

                {/* Local Data Status Summary */}
                <GlassCard style={styles.card}>
                  <Text
                    style={{
                      color: theme.text,
                      fontFamily: FONTS.bold,
                      fontSize: 15,
                      marginBottom: 10,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  >
                    {language === 'ku'
                      ? '📊 دۆخی داتاکانی ئێستات'
                      : language === 'ar'
                      ? '📊 حالة بياناتك الحالية'
                      : '📊 Current Data Status'}
                  </Text>
                  <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 8 }}>
                    {[
                      {
                        label: language === 'ku' ? 'مامەڵەکان' : language === 'ar' ? 'المعاملات' : 'Transactions',
                        val: transactions.length,
                        color: theme.primary,
                      },
                      {
                        label: language === 'ku' ? 'جزدانە چالاکەکان' : language === 'ar' ? 'المحافظ النشطة' : 'Active Wallets',
                        val: wallets.filter((w) => w.balanceIQD !== 0 || w.balanceUSD !== 0).length,
                        color: theme.success,
                      },
                      {
                        label: language === 'ku' ? 'بیرخەرەوەکان' : language === 'ar' ? 'التذكيرات' : 'Reminders',
                        val: reminders.length,
                        color: theme.warning,
                      },
                      {
                        label: language === 'ku' ? 'پلانەکان' : language === 'ar' ? 'الخطط' : 'Plans',
                        val: plans.length,
                        color: theme.info,
                      },
                    ].map((stat) => (
                      <View
                        key={stat.label}
                        style={{
                          width: '48%',
                          padding: 12,
                          borderRadius: 14,
                          backgroundColor: theme.inputBg,
                          borderWidth: 1,
                          borderColor: theme.glassBorder,
                          alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: stat.color, fontFamily: FONTS.bold, fontSize: 20 }}>
                          {stat.val}
                        </Text>
                        <Text style={{ color: theme.textSecondary, fontFamily: FONTS.regular, fontSize: 12 }}>
                          {stat.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                </GlassCard>

                {/* Safety & Privacy Card */}
                <GlassCard style={styles.card}>
                  <Text
                    style={{
                      color: theme.success,
                      fontFamily: FONTS.bold,
                      fontSize: 15,
                      marginBottom: 6,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  >
                    {language === 'ku'
                      ? '🛡️ سەلامەتی و پاراستنی نهێنی داتا'
                      : language === 'ar'
                      ? '🛡️ أمان وخصوصية البيانات'
                      : '🛡️ Data Safety & Privacy'}
                  </Text>
                  <Text
                    style={{
                      color: theme.textSecondary,
                      fontFamily: FONTS.regular,
                      fontSize: 13,
                      lineHeight: 21,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  >
                    {language === 'ku'
                      ? '• هەموو داتاکانت تەنها لە بەشی نهێنی و پارێزراوی گووگڵ درایڤی خۆت (appDataFolder) هەڵدەگیرێن.\n• هیچ کەسێک تەنانەت ئەدمینیش ناتوانێت فایلی باکئەپەکانت ببینێت.\n• هەر گۆڕانکارییەک، زیادکردنێک یان سڕینەوەیەک لەسەر مۆبایلەکەت دەیکەیت خۆکارانە لە گووگڵ درایڤیشدا نوێ دەکرێتەوە.'
                      : language === 'ar'
                      ? '• يتم حفظ بياناتك في المجلد المخفي الخاص بك داخل جوجل درايف (appDataFolder).\n• لا يمكن لأي شخص آخر الاطلاع على نسخة بياناتك.\n• أي تعديل أو حذف تقوم به ينعكس تلقائياً على جوجل درايف.'
                      : '• Your backups are stored strictly inside your private Google Drive appDataFolder.\n• Nobody else can access or read your backup file.\n• Additions, edits, and deletions sync automatically.'}
                  </Text>
                </GlassCard>

                {/* Guide Card */}
                <GlassCard style={styles.card}>
                  <Text
                    style={{
                      color: theme.primary,
                      fontFamily: FONTS.bold,
                      fontSize: 15,
                      marginBottom: 6,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  >
                    {language === 'ku'
                      ? '📘 ڕێنمایی بەکارهێنان'
                      : language === 'ar'
                      ? '📘 دليل الاستخدام'
                      : '📘 How It Works'}
                  </Text>
                  <Text
                    style={{
                      color: theme.textSecondary,
                      fontFamily: FONTS.regular,
                      fontSize: 13,
                      lineHeight: 21,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  >
                    {language === 'ku'
                      ? '١. یەک جار هەژماری گووگڵ درایڤەکەت ببەستەرەوە.\n٢. لە کاتی زیادکردن یان سڕینەوەی هەر تۆمارێکدا، هاوکاتکردنی خۆکار داتاکە نوێ دەکاتەوە.\n٣. لەسەر هەر مۆبایلێکی نوێ، هەمان ئیمەیڵ ببەستەرەوە و دوگمەی گەڕاندنەوە دابگرە تا هەموو داتاکانت بێنەوە.'
                      : language === 'ar'
                      ? '١. اربط حساب جوجل درايف مرة واحدة.\n٢. عند إضافة أو حذف أي سجل، يتم التحديث تلقائياً.\n٣. على أي هاتف جديد، اربط نفس البريد واضغط استعادة.'
                      : '1. Connect your Google Drive once.\n2. Every addition or deletion syncs automatically.\n3. On any new device, connect the same Gmail and tap Restore.'}
                  </Text>
                </GlassCard>

                {/* Action Buttons */}
                <GlassCard style={styles.card}>
                  {driveToken ? (
                    <View style={{ gap: 10 }}>
                      <Pressable
                        onPress={handleDriveBackup}
                        disabled={busy}
                        style={[styles.actionBtn, { backgroundColor: theme.primary }]}
                      >
                        {busy ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <CloudUpload size={17} color="#FFFFFF" />
                        )}
                        <Text style={styles.actionText}>{t('backupNow')}</Text>
                      </Pressable>
                      <Pressable
                        onPress={handleDriveRestore}
                        disabled={busy}
                        style={[styles.actionBtn, { backgroundColor: theme.success }]}
                      >
                        <CloudDownload size={17} color="#FFFFFF" />
                        <Text style={styles.actionText}>{t('restoreDrive')}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setDriveAuth(null, null, null)}
                        style={[styles.outlineBtn, { borderColor: theme.danger }]}
                      >
                        <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 13 }}>
                          {t('disconnectDrive')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable
                      onPress={handleConnectDrive}
                      style={[styles.actionBtn, { backgroundColor: theme.primary }]}
                    >
                      <Cloud size={17} color="#FFFFFF" />
                      <Text style={styles.actionText}>{t('connectDrive')}</Text>
                    </Pressable>
                  )}
                </GlassCard>
              </ResponsiveContainer>
            </ScrollView>
          </LiquidBackground>
        </Modal>

        {/* Local JSON Export / Import (Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('local')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxJsonFile size={25} color="#34D399" />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('localBackup')}
            </Text>
            {openSection === 'local' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'local' && (
            <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 14 }]}>
              <Pressable
                onPress={handleExportLocal}
                disabled={busy}
                style={[styles.optionBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
              >
                <Upload size={16} color={theme.primary} />
                <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                  {t('exportLocal')}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleImportLocal}
                disabled={busy}
                style={[styles.optionBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
              >
                <Download size={16} color={theme.success} />
                <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                  {t('importLocal')}
                </Text>
              </Pressable>
            </View>
          )}
        </GlassCard>

        {/* Section 3: Legal & Info */}
        <View style={[styles.groupHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.groupBar, { backgroundColor: theme.primary }]} />
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
            {t('secLegalInfo')}
          </Text>
        </View>

        {/* Tutorial Videos (Inline Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('tutorials')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxVideoPlay size={25} color={theme.primary} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {language === 'ku' ? 'ڤیدیۆی فێرکاری' : language === 'ar' ? 'فيديوهات تعليمية' : 'Tutorial Videos'}
            </Text>
            {openSection === 'tutorials' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'tutorials' && (
            <View style={{ marginTop: 14, gap: 12 }}>
              {loadingTutorials ? (
                <ActivityIndicator color={theme.primary} style={{ marginVertical: 16 }} />
              ) : tutorials.length === 0 ? (
                <Text style={{ color: theme.textMuted, fontFamily: FONTS.regular, fontSize: 13, textAlign: 'center', paddingVertical: 12 }}>
                  {language === 'ku'
                    ? 'هێشتا هیچ ڤیدیۆیەکی فێرکاری دانەنراوە'
                    : language === 'ar'
                    ? 'لا توجد فيديوهات تعليمية حالياً'
                    : 'No tutorial videos available yet'}
                </Text>
              ) : (
                tutorials.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => openTutorialVideo(v.youtubeUrl)}
                    style={[
                      styles.tutFrame,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: theme.primary + '55',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.tutTitle,
                        { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                      ]}
                    >
                      {v.title}
                    </Text>

                    {!!v.caption && (
                      <View
                        style={[
                          styles.tutCaptionBox,
                          {
                            backgroundColor: theme.primarySoft,
                            borderRightColor: rtl ? theme.primary : 'transparent',
                            borderLeftColor: rtl ? 'transparent' : theme.primary,
                            borderRightWidth: rtl ? 3 : 0,
                            borderLeftWidth: rtl ? 0 : 3,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.tutCaptionText,
                            { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                          ]}
                        >
                          {v.caption}
                        </Text>
                      </View>
                    )}

                    {!!v.youtubeId && (
                      <View style={styles.tutThumbWrap}>
                        <Image
                          source={{ uri: `https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg` }}
                          style={styles.tutThumbImg}
                          resizeMode="cover"
                        />
                        <View style={styles.tutPlayOverlay}>
                          <View style={[styles.tutPlayBtn, { backgroundColor: theme.primary }]}>
                            <Play size={22} color="#FFF" fill="#FFF" />
                          </View>
                        </View>
                      </View>
                    )}
                  </Pressable>
                ))
              )}
            </View>
          )}
        </GlassCard>

        {/* Help / Support (Inline Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('help')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxSupport size={25} color={theme.success} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {language === 'ku' ? 'یارمەتی و پشتگیری' : language === 'ar' ? 'المساعدة والدعم' : 'Help & Support'}
            </Text>
            {openSection === 'help' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'help' && (
            <View style={{ marginTop: 14, gap: 10 }}>
              <Text style={[styles.desc, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 0 }]}>
                {language === 'ku'
                  ? 'هەر پرسیار یان کێشەیەکت هەیە بینووسە تا تیمەکەمان یارمەتیت بدەن (پەیوەندی خێرا: 07508229696).'
                  : language === 'ar'
                  ? 'اكتب استفسارك أو مشكلتك وسيساعدك فريقنا فوراً.'
                  : 'Describe your question or issue and our team will assist you.'}
              </Text>
              <TextInput
                value={helpName}
                onChangeText={setHelpName}
                placeholder={language === 'ku' ? 'ناوت (ئارەزوومەندانە / ئیختیاری)' : language === 'ar' ? 'الاسم (اختياري)' : 'Your name (optional)'}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' }]}
              />
              <TextInput
                value={helpMsg}
                onChangeText={setHelpMsg}
                multiline
                placeholder={language === 'ku' ? 'تێبینی یان کێشەکەت بنووسە (پێویستە)...' : language === 'ar' ? 'اكتب ملاحظتك أو مشكلتك...' : 'Write your message (required)...'}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { minHeight: 84, textAlignVertical: 'top', color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' }]}
              />
              {helpImage ? (
                <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                  <Image
                    source={{ uri: helpImage.uri }}
                    style={{ width: 64, height: 64, borderRadius: 12, borderWidth: 1, borderColor: theme.glassBorder }}
                  />
                  <Pressable
                    onPress={() => setHelpImage(null)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: theme.dangerSoft }}
                  >
                    <X size={15} color={theme.danger} />
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: theme.danger }}>
                      {language === 'ku' ? 'لابردنی وێنە' : language === 'ar' ? 'إزالة الصورة' : 'Remove photo'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => void pickFeedbackImage('help')}
                  style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.glassBorder, backgroundColor: theme.inputBg }}
                >
                  <ImagePlus size={17} color={theme.primary} />
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: theme.textSecondary }}>
                    {language === 'ku'
                      ? 'هاوپێچکردنی وێنە (ئیختیاری • تەنها ١ وێنە)'
                      : language === 'ar'
                      ? 'إرفاق صورة (اختياري • صورة واحدة)'
                      : 'Attach a photo (optional • 1 image)'}
                  </Text>
                </Pressable>
              )}
              <Pressable
                disabled={sendingFb}
                onPress={async () => {
                  if (!helpMsg.trim()) {
                    Alert.alert(t('fillAllFields'));
                    return;
                  }
                  setSendingFb(true);
                  const ok = await submitUserFeedback({
                    type: 'help',
                    optionalName: helpName,
                    message: helpMsg,
                    userId: user?.id,
                    username: user?.username,
                    imageDataUrl: helpImage?.dataUrl,
                  });
                  setSendingFb(false);
                  if (ok) {
                    setHelpName('');
                    setHelpMsg('');
                    setHelpImage(null);
                    Alert.alert(
                      language === 'ku' ? 'نێردرا' : language === 'ar' ? 'تم الإرسال' : 'Sent',
                      language === 'ku' ? 'داواکاری یارمەتییەکەت گەیشتە بەڕێوەبەر.' : 'Your help request has been sent.'
                    );
                  } else {
                    Alert.alert(t('syncError'));
                  }
                }}
                style={[styles.actionBtn, { backgroundColor: theme.success }]}
              >
                <Send size={16} color="#FFFFFF" />
                <Text style={styles.actionText}>
                  {language === 'ku' ? 'ناردنی داواکاری یارمەتی' : language === 'ar' ? 'إرسال طلب المساعدة' : 'Send Help Request'}
                </Text>
              </Pressable>
            </View>
          )}
        </GlassCard>

        {/* Feedback & Suggestions (Inline Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('feedback')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxFeedback size={25} color={theme.info} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {language === 'ku' ? 'پێشنیار و فیدباک' : language === 'ar' ? 'الاقتراحات والملاحظات' : 'Feedback & Suggestions'}
            </Text>
            {openSection === 'feedback' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'feedback' && (
            <View style={{ marginTop: 14, gap: 10 }}>
              <Text style={[styles.desc, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 0 }]}>
                {language === 'ku'
                  ? 'بۆچوون و پێشنیارەکانت بۆ باشترکردنی ئەپەکە بنووسە؛ ڕاستەوخۆ دەگاتە ئەدمین پانێڵ.'
                  : language === 'ar'
                  ? 'شاركنا اقتراحاتك لتطوير التطبيق؛ ستصل مباشرة إلى لوحة الإدارة.'
                  : 'Share your suggestions to improve the app; sent directly to the admin panel.'}
              </Text>
              <TextInput
                value={fbName}
                onChangeText={setFbName}
                placeholder={language === 'ku' ? 'ناوت (ئارەزوومەندانە / ئیختیاری)' : language === 'ar' ? 'الاسم (اختياري)' : 'Your name (optional)'}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' }]}
              />
              <TextInput
                value={fbMsg}
                onChangeText={setFbMsg}
                multiline
                placeholder={language === 'ku' ? 'پێشنیار یان تێبینییەکەت بنووسە (پێویستە)...' : language === 'ar' ? 'اكتب اقتراحك أو ملاحظتك...' : 'Write your suggestion (required)...'}
                placeholderTextColor={theme.textMuted}
                style={[styles.input, { minHeight: 84, textAlignVertical: 'top', color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' }]}
              />
              {fbImage ? (
                <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
                  <Image
                    source={{ uri: fbImage.uri }}
                    style={{ width: 64, height: 64, borderRadius: 12, borderWidth: 1, borderColor: theme.glassBorder }}
                  />
                  <Pressable
                    onPress={() => setFbImage(null)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: theme.dangerSoft }}
                  >
                    <X size={15} color={theme.danger} />
                    <Text style={{ fontFamily: FONTS.bold, fontSize: 12, color: theme.danger }}>
                      {language === 'ku' ? 'لابردنی وێنە' : language === 'ar' ? 'إزالة الصورة' : 'Remove photo'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() => void pickFeedbackImage('feedback')}
                  style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.glassBorder, backgroundColor: theme.inputBg }}
                >
                  <ImagePlus size={17} color={theme.info} />
                  <Text style={{ fontFamily: FONTS.bold, fontSize: 13, color: theme.textSecondary }}>
                    {language === 'ku'
                      ? 'هاوپێچکردنی وێنە (ئیختیاری • تەنها ١ وێنە)'
                      : language === 'ar'
                      ? 'إرفاق صورة (اختياري • صورة واحدة)'
                      : 'Attach a photo (optional • 1 image)'}
                  </Text>
                </Pressable>
              )}
              <Pressable
                disabled={sendingFb}
                onPress={async () => {
                  if (!fbMsg.trim()) {
                    Alert.alert(t('fillAllFields'));
                    return;
                  }
                  setSendingFb(true);
                  const ok = await submitUserFeedback({
                    type: 'feedback',
                    optionalName: fbName,
                    message: fbMsg,
                    userId: user?.id,
                    username: user?.username,
                    imageDataUrl: fbImage?.dataUrl,
                  });
                  setSendingFb(false);
                  if (ok) {
                    setFbName('');
                    setFbMsg('');
                    setFbImage(null);
                    Alert.alert(
                      language === 'ku' ? 'سوپاس!' : language === 'ar' ? 'شكراً لك!' : 'Thank You!',
                      language === 'ku' ? 'پێشنیارەکەت بە سەرکەوتوویی نێردرا.' : 'Your feedback was sent successfully.'
                    );
                  } else {
                    Alert.alert(t('syncError'));
                  }
                }}
                style={[styles.actionBtn, { backgroundColor: theme.info }]}
              >
                <Send size={16} color="#FFFFFF" />
                <Text style={styles.actionText}>
                  {language === 'ku' ? 'ناردنی فیدباک و پێشنیار' : language === 'ar' ? 'إرسال الملاحظة' : 'Send Feedback'}
                </Text>
              </Pressable>
            </View>
          )}
        </GlassCard>

        {/* Terms (Inline Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('terms')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxTerms size={25} color={theme.primary} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('termsBtn')}
            </Text>
            {openSection === 'terms' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'terms' && (
            <View style={{ marginTop: 14 }}>
              <Text style={[styles.termsBody, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {TERMS_TEXT[language]}
              </Text>
            </View>
          )}
        </GlassCard>

        {/* 10 FAQs (Inline Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('faq')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxFaq size={25} color={theme.success} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('faqBtn')}
            </Text>
            {openSection === 'faq' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'faq' && (
            <View style={{ marginTop: 14, gap: 8 }}>
              {FAQ_LIST[language].map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => setOpenFaqIdx(isOpen ? null : idx)}
                    style={[
                      styles.inlineFaqBox,
                      { backgroundColor: theme.inputBg, borderColor: theme.glassBorder },
                    ]}
                  >
                    <View style={[styles.faqHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <Text
                        style={[
                          styles.faqQ,
                          { color: theme.text, textAlign: rtl ? 'right' : 'left', flex: 1 },
                        ]}
                      >
                        {item.q}
                      </Text>
                      {isOpen ? (
                        <ChevronUp size={16} color={theme.primary} />
                      ) : (
                        <ChevronDown size={16} color={theme.textMuted} />
                      )}
                    </View>
                    {isOpen && (
                      <Text
                        style={[
                          styles.faqA,
                          { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                        ]}
                      >
                        {item.a}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </GlassCard>

        {/* About Bexdery (Inline Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('about')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <Image
                source={require('../../assets/greenlogo.png')}
                style={{ width: 28, height: 28 }}
                resizeMode="contain"
              />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('aboutBexderyBtn')}
            </Text>
            {openSection === 'about' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'about' && (
            <View style={styles.aboutInlineWrap}>
              <Pressable
                onPress={() => Linking.openURL('https://www.bexdre.com')}
                style={({ pressed }) => ({ opacity: pressed ? 0.72 : 1, alignItems: 'center' })}
              >
                <Image
                  source={
                    themeMode === 'dark'
                      ? require('../../assets/bexdrelogo-light.png')
                      : require('../../assets/bexdrelogo-dark.png')
                  }
                  style={styles.bexdreLogoWide}
                  resizeMode="contain"
                />
              </Pressable>
              <Pressable
                onPress={() => Linking.openURL('https://www.bexdre.com')}
                style={({ pressed }) => [
                  styles.bexderyBadge,
                  { backgroundColor: theme.primarySoft, opacity: pressed ? 0.72 : 1 },
                ]}
              >
                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 13 }}>
                  www.bexdre.com
                </Text>
              </Pressable>
              <Text style={[styles.aboutTitle, { color: theme.text }]}>
                {ABOUT_BEXDERY[language].title}
              </Text>
              <Text style={[styles.aboutSub, { color: theme.primary }]}>
                {ABOUT_BEXDERY[language].subtitle}
              </Text>
              <Text
                style={[
                  styles.aboutBody,
                  { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                ]}
              >
                {ABOUT_BEXDERY[language].body}
              </Text>
            </View>
          )}
        </GlassCard>

        {/* About the App (Version & Features, Inline Collapsible) */}
        <GlassCard style={styles.card}>
          <Pressable
            onPress={() => toggleSection('aboutApp')}
            style={[styles.separateMenuRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
          >
            <View style={styles.menuIconBadge}>
              <MxMobile size={25} color={theme.info} />
            </View>
            <Text style={[styles.menuRowText, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
              {t('aboutAppBtn')}
            </Text>
            {openSection === 'aboutApp' ? (
              <ChevronUp size={18} color={theme.primary} />
            ) : (
              <ChevronDown size={18} color={theme.textMuted} />
            )}
          </Pressable>

          {openSection === 'aboutApp' && (
            <View style={{ marginTop: 14, gap: 8 }}>
              <View style={[styles.versionRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <View style={[styles.bexderyBadge, { backgroundColor: theme.primarySoft, marginBottom: 0 }]}>
                  <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 13 }}>
                    {t('versionLabel')}: {ABOUT_APP[language].version}
                  </Text>
                </View>
              </View>
              {ABOUT_APP[language].features.map((feat, idx) => (
                <View
                  key={idx}
                  style={[styles.featRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
                >
                  <Check size={14} color={theme.success} style={{ marginTop: 3 }} />
                  <Text
                    style={{
                      flex: 1,
                      color: theme.textSecondary,
                      fontFamily: FONTS.regular,
                      fontSize: 13,
                      lineHeight: 20,
                      textAlign: rtl ? 'right' : 'left',
                    }}
                  >
                    {feat}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </GlassCard>

        {/* Logout (Red) & Delete Account (Neutral) */}
        <Pressable
          onPress={signOut}
          style={[styles.logoutBtn, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}
        >
          <MxLogout size={21} color={theme.danger} />
          <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 15 }}>
            {t('logout')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => {
            Alert.alert(t('deleteAccount'), t('confirmDeleteAccount'), [
              { text: t('cancel'), style: 'cancel' },
              {
                text: t('deleteAccount'),
                style: 'destructive',
                onPress: () => {
                  deleteAccount();
                },
              },
            ]);
          }}
          style={[styles.logoutBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder, marginTop: 10 }]}
        >
          <MxTrash size={21} color={theme.textSecondary} />
          <Text style={{ color: theme.textSecondary, fontFamily: FONTS.bold, fontSize: 15 }}>
            {t('deleteAccount')}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => Linking.openURL('https://www.bexdre.com')}
          style={({ pressed }) => [styles.bexdreFooterWrap, { opacity: pressed ? 0.7 : 0.92 }]}
        >
          <Image
            source={
              themeMode === 'dark'
                ? require('../../assets/bexdrelogo-light.png')
                : require('../../assets/bexdrelogo-dark.png')
            }
            style={styles.bexdreFooterLogo}
            resizeMode="contain"
          />
          <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12, marginTop: 6 }}>
            www.bexdre.com
          </Text>
        </Pressable>
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, marginBottom: 14 },
  groupHeader: {
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  groupBar: {
    width: 4,
    height: 18,
    borderRadius: 2,
  },
  groupTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    lineHeight: 20,
  },
  card: { marginBottom: 12 },
  profileRow: { alignItems: 'center', gap: 12 },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 20 },
  name: { fontFamily: FONTS.bold, fontSize: 18 },
  username: { fontFamily: FONTS.regular, fontSize: 13 },
  sectionLabel: { fontFamily: FONTS.bold, fontSize: 15, marginBottom: 10 },
  labelIconRow: { alignItems: 'center', gap: 8 },
  desc: { fontFamily: FONTS.regular, fontSize: 13, marginTop: 6, lineHeight: 20 },
  rowGap: { gap: 8 },
  optionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  clientInput: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
  },
  actionText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 12 },
  outlineBtn: {
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 18,
    borderWidth: 1,
    marginTop: 6,
  },
  colorRow: {
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  colorCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircleSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customColorPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  customPaletteWrap: {
    marginTop: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  spectrumTouchWrap: {
    width: '100%',
    height: 30,
    borderRadius: 15,
    overflow: 'hidden',
  },
  spectrumBar: {
    flex: 1,
  },
  hexRow: {
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  hexPreview: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
  },
  hexInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: 'center',
  },
  hexApplyBtn: {
    width: 38,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separateMenuRow: {
    alignItems: 'center',
    gap: 12,
  },
  menuIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuRowText: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 14,
    lineHeight: 20,
  },
  modalHeader: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 19 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: { padding: 16, paddingBottom: 40 },
  termsBody: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 24 },
  faqHead: { alignItems: 'center', gap: 10 },
  faqQ: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 22 },
  faqA: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 21, marginTop: 8 },
  inlineFaqBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  aboutInlineWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  versionRow: {
    marginBottom: 4,
  },
  featRow: {
    alignItems: 'flex-start',
    gap: 8,
  },
  onlyCashPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  paymentToggleRow: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  settingPayLogo: {
    width: 32,
    height: 32,
    borderRadius: 9,
  },
  settingCashBadge: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutLogo: { width: 84, height: 84, borderRadius: 22, marginBottom: 12 },
  bexdreLogoWide: { width: 240, height: 54, marginBottom: 14 },
  bexdreFooterWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 20, opacity: 0.92 },
  bexdreFooterLogo: { width: 150, height: 34 },
  bexderyBadge: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 14, marginBottom: 10 },
  aboutTitle: { fontFamily: FONTS.bold, fontSize: 20, marginBottom: 4 },
  aboutSub: { fontFamily: FONTS.bold, fontSize: 13, marginBottom: 14, textAlign: 'center' },
  aboutBody: { fontFamily: FONTS.regular, fontSize: 14, lineHeight: 23, width: '100%' },
  tutFrame: {
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 12,
    gap: 10,
  },
  tutTitle: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    lineHeight: 22,
  },
  tutCaptionBox: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  tutCaptionText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 21,
  },
  tutThumbWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  tutThumbImg: {
    width: '100%',
    height: '100%',
  },
  tutPlayOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tutPlayBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
  },
});
