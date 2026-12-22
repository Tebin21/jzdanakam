import React, { useState } from 'react';
import {
  Alert,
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import {
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Sun,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { CircularFlag } from '../components/FlagIcons';
import { LiquidBackground } from '../components/LiquidGlass';
import { TABLET_LOGIN_SVG } from '../constants/tabletLoginSvg';
import {
  findUserByRecoveryEmail,
  hashPassword,
  listUsers,
  resetUserPasswordById,
  setUserRecoveryEmail,
  upsertRemoteUserIntoLocal,
} from '../db/database';
import {
  findUserIdByRecoveryEmailInFirebase,
  syncPasswordHashToFirebase,
} from '../services/firebaseAdmin';
import { FONTS } from '../theme/theme';
import { Language, User } from '../types';

export const AuthScreen: React.FC = () => {
  const {
    theme,
    themeMode,
    toggleTheme,
    language,
    setLanguage,
    rtl,
    t,
    signIn,
    signUp,
  } = useApp();

  const isDark = themeMode === 'dark';
  const [isSignup, setIsSignup] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Forgot Password (via Google Drive linked email + 6-digit verification code)
  const [forgotVisible, setForgotVisible] = useState(false);
  const [fpStep, setFpStep] = useState<'email' | 'verify'>('email');
  const [fpEmail, setFpEmail] = useState('');
  const [fpCodeInput, setFpCodeInput] = useState('');
  const [fpGeneratedCode, setFpGeneratedCode] = useState('');
  const [fpExpiresAt, setFpExpiresAt] = useState(0);
  const [fpNewPass, setFpNewPass] = useState('');
  const [fpConfirmPass, setFpConfirmPass] = useState('');
  const [fpError, setFpError] = useState('');
  const [fpTargetUser, setFpTargetUser] = useState<User | null>(null);

  const openForgotModal = () => {
    setFpStep('email');
    setFpEmail('');
    setFpCodeInput('');
    setFpNewPass('');
    setFpConfirmPass('');
    setFpError('');
    setFpTargetUser(null);
    setForgotVisible(true);
  };

  const handleSendRecoveryCode = async () => {
    setFpError('');
    const cleanEmail = fpEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setFpError(
        language === 'ku'
          ? 'تکایە ئیمەیڵێکی دروست بنووسە'
          : language === 'ar'
          ? 'يرجى إدخال بريد إلكتروني صحيح'
          : 'Please enter a valid email address'
      );
      return;
    }

    let matched = await findUserByRecoveryEmail(cleanEmail);
    if (!matched) {
      // Fallback 1: check if Google Drive email was stored in AsyncStorage for an existing local user
      const savedDriveEmail = (await AsyncStorage.getItem('@jzdanakam_drive_email'))?.trim().toLowerCase();
      if (savedDriveEmail && savedDriveEmail === cleanEmail) {
        const all = await listUsers();
        if (all.length > 0) matched = all[0];
      }
    }
    if (!matched) {
      // Fallback 2: check Firebase users for recoveryEmail (works across Android & iOS!)
      const remoteMatch = await findUserIdByRecoveryEmailInFirebase(cleanEmail);
      if (remoteMatch) {
        const all = await listUsers();
        matched =
          all.find((u) => u.id === remoteMatch.id) ||
          all.find((u) => u.username.toLowerCase() === remoteMatch.username) ||
          (await upsertRemoteUserIntoLocal({
            id: remoteMatch.id,
            fullName: remoteMatch.fullName,
            username: remoteMatch.username,
            passwordHash: remoteMatch.adminPasswordHash || '',
            recoveryEmail: cleanEmail,
          }));
      }
    }

    if (!matched) {
      setFpError(
        language === 'ku'
          ? 'هیچ هەژمارێک بەم ئیمەیڵەی گووگڵ درایڤ نەبەستراوەتەوە'
          : language === 'ar'
          ? 'لا يوجد حساب مرتبط بهذا البريد الإلكتروني'
          : 'No account is linked to this Google Drive email'
      );
      return;
    }

    await setUserRecoveryEmail(matched.id, cleanEmail).catch(() => {});
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setFpTargetUser(matched);
    setFpGeneratedCode(code);
    setFpExpiresAt(Date.now() + 10 * 60 * 1000);
    setFpStep('verify');

    let notified = false;
    try {
      const { getNotificationsSafe } = require('../services/nativeModules') as typeof import('../services/nativeModules');
      const Notifications = getNotificationsSafe();
      if (!Notifications) throw new Error('Notifications unavailable');
      await Notifications.scheduleNotificationAsync({
        content: {
          title:
            language === 'ku'
              ? 'کۆدی گەڕاندنەوەی وشەی نهێنی'
              : language === 'ar'
              ? 'رمز استعادة كلمة المرور'
              : 'Password Reset Code',
          body:
            language === 'ku'
              ? `کۆدەکەت بۆ ئیمەیڵی ${cleanEmail}: ${code}`
              : language === 'ar'
              ? `رمزك للبريد ${cleanEmail}: ${code}`
              : `Your code for ${cleanEmail}: ${code}`,
        },
        trigger: null,
      });
      notified = true;
    } catch {
      notified = false;
    }

    if (!notified) {
      Alert.alert(
        language === 'ku'
          ? 'کۆدی دڵنیاکردنەوە'
          : language === 'ar'
          ? 'رمز التحقق'
          : 'Verification Code',
        language === 'ku'
          ? `کۆدەکەت بۆ ئیمەیڵی ${cleanEmail}: ${code}`
          : language === 'ar'
          ? `رمزك للبريد ${cleanEmail}: ${code}`
          : `Your code for ${cleanEmail}: ${code}`
      );
    }
  };

  const handleConfirmReset = async () => {
    setFpError('');
    if (!fpTargetUser) return;
    if (Date.now() > fpExpiresAt) {
      setFpError(
        language === 'ku'
          ? 'کۆدەکە بەسەرچووە، تکایە دووبارە داوای بکە'
          : language === 'ar'
          ? 'انتهت صلاحية الرمز، يرجى المحاولة مجدداً'
          : 'Code expired, please request a new one'
      );
      return;
    }
    if (fpCodeInput.trim() !== fpGeneratedCode) {
      setFpError(
        language === 'ku'
          ? 'کۆدی دڵنیاکردنەوە هەڵەیە'
          : language === 'ar'
          ? 'رمز التحقق غير صحيح'
          : 'Invalid verification code'
      );
      return;
    }
    if (fpNewPass.trim().length < 4) {
      setFpError(
        language === 'ku'
          ? 'وشەی نهێنی نوێ دەبێ لانیکەم ٤ پیت بێت'
          : language === 'ar'
          ? 'يجب أن تكون كلمة المرور 4 أحرف على الأقل'
          : 'New password must be at least 4 characters'
      );
      return;
    }
    if (fpNewPass.trim() !== fpConfirmPass.trim()) {
      setFpError(
        language === 'ku'
          ? 'وشە نهێنییەکان یەک ناگرنەوە'
          : language === 'ar'
          ? 'كلمتا المرور غير متطابقتين'
          : 'Passwords do not match'
      );
      return;
    }

    await resetUserPasswordById(fpTargetUser.id, fpNewPass.trim());
    const newHash = await hashPassword(fpNewPass.trim());
    void syncPasswordHashToFirebase(fpTargetUser.id, newHash).catch(() => {});
    setUsername(fpEmail.trim().toLowerCase() || fpTargetUser.username);
    setPassword('');
    setForgotVisible(false);
    Alert.alert(
      language === 'ku' ? 'سەرکەوتوو بوو' : language === 'ar' ? 'تم بنجاح' : 'Success',
      language === 'ku'
        ? `وشەی نهێنی هەژماری @${fpTargetUser.username} گۆڕدرا. ئێستا دەتوانیت بچیتە ژوورەوە.`
        : language === 'ar'
        ? `تم تغيير كلمة مرور @${fpTargetUser.username} بنجاح.`
        : `Password updated for @${fpTargetUser.username}. You can sign in now.`
    );
  };

  // Match app's exact dark mode tokens in dark mode, clean KurdCut light in light mode
  const heroCardBg = isDark ? theme.glassBg : '#F1F7F4';
  const heroCardBorder = isDark ? theme.glassBorder : '#E2E8F0';
  const inputBg = isDark ? theme.inputBg : '#F8FAFC';
  const inputBorder = isDark ? theme.glassBorder : '#E2E8F0';
  const titleColor = isDark ? theme.text : '#1E293B';
  const subtitleColor = isDark ? theme.textSecondary : '#64748B';
  const btnBg = isDark ? theme.primary : '#263238';

  const handleSubmit = async () => {
    setError('');
    if (!username.trim() || !password.trim() || (isSignup && !fullName.trim())) {
      setError(t('fillAllFields'));
      return;
    }
    setBusy(true);
    try {
      if (isSignup) {
        await signUp(fullName, username, password);
      } else {
        await signIn(username, password);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'USER_EXISTS') setError(t('userExists'));
      else if (msg === 'INVALID_CREDS') setError(t('invalidCreds'));
      else setError(t('syncError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <LiquidBackground>
      <SafeAreaView style={styles.safe}>
        {/* Top Bar: Theme Circle (Left) & 3-Language Circular Flag Pill (Right) */}
        <View style={styles.topBar}>
          <Pressable
            onPress={toggleTheme}
            style={[
              styles.themeCircle,
              {
                backgroundColor: isDark ? theme.glassBg : '#FFFFFF',
                borderColor: inputBorder,
              },
            ]}
          >
            {isDark ? (
              <Sun size={20} color="#FFB81C" />
            ) : (
              <Moon size={20} color="#334155" />
            )}
          </Pressable>

          <View
            style={[
              styles.flagPill,
              {
                backgroundColor: isDark ? theme.glassBg : '#FFFFFF',
                borderColor: inputBorder,
              },
            ]}
          >
            {(['en', 'ar', 'ku'] as Language[]).map((code) => {
              const active = language === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => setLanguage(code)}
                  style={[
                    styles.flagItem,
                    active && {
                      borderColor: isDark ? 'rgba(255,255,255,0.45)' : '#CBD5E1',
                      borderWidth: 1.5,
                    },
                    { opacity: active ? 1 : 0.55 },
                  ]}
                >
                  <CircularFlag lang={code} size={active ? 27 : 21} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.centerBox}>
              {/* 1. KurdCut-Style Hero Illustration Card */}
              <View
                style={[
                  styles.heroCard,
                  { backgroundColor: heroCardBg, borderColor: heroCardBorder },
                ]}
              >
                <View style={styles.svgBox}>
                  <SvgXml xml={TABLET_LOGIN_SVG} width="100%" height={195} />
                </View>
                <Text style={[styles.heroTitle, { color: titleColor }]}>
                  {t('appName')}
                </Text>
                <Text style={[styles.heroSub, { color: subtitleColor }]}>
                  {t('appTagline')}
                </Text>
              </View>

              {/* 2. Welcome Title & Subtitle */}
              <Text
                style={[
                  styles.welcomeTitle,
                  { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                ]}
              >
                {isSignup ? t('createAccountTitle') : t('welcomeBack')}
              </Text>
              <Text
                style={[
                  styles.welcomeSub,
                  { color: subtitleColor, textAlign: rtl ? 'right' : 'left' },
                ]}
              >
                {isSignup ? t('signupSubtitle') : t('loginSubtitle')}
              </Text>

              {/* 3. Rounded Pill Form Input Fields */}
              {isSignup && (
                <View
                  style={[
                    styles.pillInputWrap,
                    {
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                      flexDirection: rtl ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <UserPlus size={19} color={subtitleColor} />
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder={t('fullName')}
                    placeholderTextColor={subtitleColor}
                    style={[
                      styles.pillInput,
                      { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  />
                </View>
              )}

              <View
                style={[
                  styles.pillInputWrap,
                  {
                    backgroundColor: inputBg,
                    borderColor: inputBorder,
                    flexDirection: rtl ? 'row-reverse' : 'row',
                  },
                ]}
              >
                <UserIcon size={19} color={subtitleColor} />
                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  placeholder={
                    isSignup
                      ? t('username')
                      : language === 'ku'
                      ? 'ناوی بەکارهێنەر یان ئیمەیڵ'
                      : language === 'ar'
                      ? 'اسم المستخدم أو البريد الإلكتروني'
                      : 'Username or Email'
                  }
                  placeholderTextColor={subtitleColor}
                  style={[
                    styles.pillInput,
                    { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                  ]}
                />
              </View>

              <View
                style={[
                  styles.pillInputWrap,
                  {
                    backgroundColor: inputBg,
                    borderColor: inputBorder,
                    flexDirection: rtl ? 'row-reverse' : 'row',
                  },
                ]}
              >
                <Lock size={19} color={subtitleColor} />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholder={t('password')}
                  placeholderTextColor={subtitleColor}
                  style={[
                    styles.pillInput,
                    { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                  ]}
                />
                <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  {showPassword ? (
                    <EyeOff size={18} color={subtitleColor} />
                  ) : (
                    <Eye size={18} color={subtitleColor} />
                  )}
                </Pressable>
              </View>

              {!isSignup && (
                <Pressable
                  onPress={openForgotModal}
                  style={[styles.forgotBtn, { alignSelf: rtl ? 'flex-start' : 'flex-end' }]}
                >
                  <Text style={[styles.forgotText, { color: theme.primary }]}>
                    {language === 'ku'
                      ? 'وشەی نهێنیت لەبیرکردووە؟'
                      : language === 'ar'
                      ? 'هل نسيت كلمة المرور؟'
                      : 'Forgot password?'}
                  </Text>
                </Pressable>
              )}

              {!!error && (
                <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
              )}

              {/* Pill Submit Button */}
              <Pressable
                onPress={handleSubmit}
                disabled={busy}
                style={({ pressed }) => [
                  styles.submitBtn,
                  {
                    backgroundColor: btnBg,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text style={styles.submitText}>
                  {isSignup ? t('createAndEnter') : t('loginBtn')}
                </Text>
              </Pressable>

              {/* Toggle Login / Create Account */}
              <Pressable
                onPress={() => {
                  setError('');
                  setIsSignup((v) => !v);
                }}
                style={styles.switchModeBtn}
              >
                <Text style={[styles.switchModeText, { color: theme.primary }]}>
                  {isSignup ? t('haveAccount') : t('noAccount')}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Forgot Password Modal */}
      <Modal
        visible={forgotVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setForgotVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: isDark ? theme.bgSecondary : '#FFFFFF',
                borderColor: inputBorder,
              },
            ]}
          >
            <View style={[styles.modalHeader, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.modalTitle, { color: titleColor }]}>
                {language === 'ku'
                  ? 'گەڕاندنەوەی وشەی نهێنی'
                  : language === 'ar'
                  ? 'استعادة كلمة المرور'
                  : 'Reset Password'}
              </Text>
              <Pressable onPress={() => setForgotVisible(false)} hitSlop={8}>
                <X size={20} color={subtitleColor} />
              </Pressable>
            </View>

            {fpStep === 'email' ? (
              <>
                <Text
                  style={[
                    styles.modalSub,
                    { color: subtitleColor, textAlign: rtl ? 'right' : 'left' },
                  ]}
                >
                  {language === 'ku'
                    ? 'ئەو ئیمەیڵە بنووسە کە بەستووتەتەوە بە گووگڵ درایڤەوە تا کۆدی دڵنیاکردنەوەت بۆ بێت:'
                    : language === 'ar'
                    ? 'أدخل البريد الإلكتروني المرتبط بجوجل درايف لاستلام رمز التحقق:'
                    : 'Enter the Google Drive email linked to your account to receive a verification code:'}
                </Text>

                <View
                  style={[
                    styles.pillInputWrap,
                    {
                      flexDirection: rtl ? 'row-reverse' : 'row',
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                      marginBottom: 12,
                    },
                  ]}
                >
                  <Mail size={18} color={subtitleColor} />
                  <TextInput
                    value={fpEmail}
                    onChangeText={setFpEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="example@gmail.com"
                    placeholderTextColor={subtitleColor}
                    style={[
                      styles.pillInput,
                      { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  />
                </View>

                {!!fpError && (
                  <Text style={[styles.errorText, { color: theme.danger }]}>{fpError}</Text>
                )}

                <Pressable
                  onPress={handleSendRecoveryCode}
                  style={[styles.submitBtn, { backgroundColor: btnBg, marginTop: 4 }]}
                >
                  <Text style={styles.submitText}>
                    {language === 'ku'
                      ? 'ناردنی کۆدی دڵنیاکردنەوە'
                      : language === 'ar'
                      ? 'إرسال رمز التحقق'
                      : 'Send Verification Code'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text
                  style={[
                    styles.modalSub,
                    { color: subtitleColor, textAlign: rtl ? 'right' : 'left' },
                  ]}
                >
                  {language === 'ku'
                    ? `کۆدێکی ٦ ژمارەیی نێردرا بۆ ئیمەیڵی ${fpEmail.trim().toLowerCase()}.`
                    : language === 'ar'
                    ? `تم إرسال رمز من 6 أرقام إلى البريد ${fpEmail.trim().toLowerCase()}.`
                    : `A 6-digit code was sent to ${fpEmail.trim().toLowerCase()}.`}
                </Text>

                <View
                  style={[
                    styles.pillInputWrap,
                    {
                      flexDirection: rtl ? 'row-reverse' : 'row',
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                    },
                  ]}
                >
                  <KeyRound size={18} color={subtitleColor} />
                  <TextInput
                    value={fpCodeInput}
                    onChangeText={setFpCodeInput}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder={
                      language === 'ku'
                        ? 'کۆدی ٦ ژمارەیی'
                        : language === 'ar'
                        ? 'رمز التحقق (6 أرقام)'
                        : '6-digit code'
                    }
                    placeholderTextColor={subtitleColor}
                    style={[
                      styles.pillInput,
                      { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  />
                </View>

                <View
                  style={[
                    styles.pillInputWrap,
                    {
                      flexDirection: rtl ? 'row-reverse' : 'row',
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                    },
                  ]}
                >
                  <Lock size={18} color={subtitleColor} />
                  <TextInput
                    value={fpNewPass}
                    onChangeText={setFpNewPass}
                    secureTextEntry
                    placeholder={
                      language === 'ku'
                        ? 'وشەی نهێنی نوێ'
                        : language === 'ar'
                        ? 'كلمة المرور الجديدة'
                        : 'New password'
                    }
                    placeholderTextColor={subtitleColor}
                    style={[
                      styles.pillInput,
                      { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  />
                </View>

                <View
                  style={[
                    styles.pillInputWrap,
                    {
                      flexDirection: rtl ? 'row-reverse' : 'row',
                      backgroundColor: inputBg,
                      borderColor: inputBorder,
                    },
                  ]}
                >
                  <Lock size={18} color={subtitleColor} />
                  <TextInput
                    value={fpConfirmPass}
                    onChangeText={setFpConfirmPass}
                    secureTextEntry
                    placeholder={
                      language === 'ku'
                        ? 'دووبارەکردنەوەی وشەی نهێنی'
                        : language === 'ar'
                        ? 'تأكيد كلمة المرور'
                        : 'Confirm password'
                    }
                    placeholderTextColor={subtitleColor}
                    style={[
                      styles.pillInput,
                      { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  />
                </View>

                {!!fpError && (
                  <Text style={[styles.errorText, { color: theme.danger }]}>{fpError}</Text>
                )}

                <Pressable
                  onPress={handleConfirmReset}
                  style={[styles.submitBtn, { backgroundColor: btnBg, marginTop: 4 }]}
                >
                  <Text style={styles.submitText}>
                    {language === 'ku'
                      ? 'گۆڕینی وشەی نهێنی'
                      : language === 'ar'
                      ? 'تغيير كلمة المرور'
                      : 'Update Password'}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </LiquidBackground>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  themeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 26,
    borderWidth: 1,
  },
  flagItem: {
    borderRadius: 99,
    padding: 2,
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 34,
  },
  centerBox: {
    maxWidth: 440,
    alignSelf: 'center',
    width: '100%',
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    marginBottom: 20,
    alignItems: 'center',
  },
  svgBox: {
    width: '100%',
    height: 195,
    marginBottom: 6,
  },
  heroTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
    textAlign: 'center',
    lineHeight: 26,
  },
  heroSub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 2,
    lineHeight: 20,
  },
  welcomeTitle: {
    fontFamily: FONTS.bold,
    fontSize: 24,
    marginBottom: 4,
    lineHeight: 34,
  },
  welcomeSub: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    marginBottom: 16,
    lineHeight: 20,
  },
  pillInputWrap: {
    alignItems: 'center',
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 4,
    marginBottom: 12,
    gap: 10,
  },
  pillInput: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    paddingVertical: 11,
  },
  errorText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 10,
  },
  submitBtn: {
    borderRadius: 28,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  submitText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  switchModeBtn: {
    marginTop: 14,
    alignItems: 'center',
  },
  switchModeText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  savedSection: {
    marginTop: 22,
    gap: 10,
  },
  savedTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    paddingHorizontal: 4,
  },
  savedList: { gap: 8 },
  savedCard: {
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  savedName: { fontFamily: FONTS.bold, fontSize: 15 },
  savedUser: { fontFamily: FONTS.regular, fontSize: 12 },
  forgotBtn: {
    marginTop: -4,
    marginBottom: 8,
    paddingHorizontal: 6,
  },
  forgotText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    borderRadius: 26,
    borderWidth: 1,
    padding: 20,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: {
    fontFamily: FONTS.bold,
    fontSize: 18,
  },
  modalSub: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 21,
    marginBottom: 14,
  },
});
