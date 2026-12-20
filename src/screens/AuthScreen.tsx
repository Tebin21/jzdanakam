import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { Eye, EyeOff, Lock, Moon, Sun, User as UserIcon, UserPlus } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { CircularFlag } from '../components/FlagIcons';
import { TABLET_LOGIN_SVG } from '../constants/tabletLoginSvg';
import { verifyAdminCredentials } from '../services/firebaseAdmin';
import { AdminPanelScreen } from './AdminPanelScreen';
import { FONTS } from '../theme/theme';
import { Language } from '../types';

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
    savedUsers,
    quickSelectUser,
  } = useApp();

  const isDark = themeMode === 'dark';
  const [isSignup, setIsSignup] = useState(savedUsers.length === 0);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminAuthed, setAdminAuthed] = useState(false);

  // KurdCut-inspired clean palette
  const bgColor = isDark ? '#0E0E12' : '#FAFBFC';
  const heroCardBg = isDark ? '#18181E' : '#F1F7F4';
  const heroCardBorder = isDark ? '#2A2A33' : '#E2E8F0';
  const inputBg = isDark ? '#18181E' : '#F8FAFC';
  const inputBorder = isDark ? '#2A2A33' : '#E2E8F0';
  const titleColor = isDark ? '#F4F4F5' : '#1E293B';
  const subtitleColor = isDark ? '#9CA3AF' : '#64748B';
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
        const isAdmin = await verifyAdminCredentials(username, password);
        if (isAdmin) {
          setAdminAuthed(true);
          setAdminOpen(true);
          setPassword('');
          return;
        }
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
    <View style={[styles.root, { backgroundColor: bgColor }]}>
      <SafeAreaView style={styles.safe}>
        {/* Top Bar: Theme Circle (Left) & 3-Language Circular Flag Pill (Right) */}
        <View style={styles.topBar}>
          <Pressable
            onPress={toggleTheme}
            style={[
              styles.themeCircle,
              {
                backgroundColor: isDark ? '#18181E' : '#FFFFFF',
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
                backgroundColor: isDark ? '#18181E' : '#FFFFFF',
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
                  placeholder={t('username')}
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

              {/* Saved Local Accounts for Quick Tap Entry */}
              {savedUsers.length > 0 && (
                <View style={styles.savedSection}>
                  <Text
                    style={[
                      styles.savedTitle,
                      { color: subtitleColor, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  >
                    {t('savedAccounts')}
                  </Text>
                  <View style={styles.savedList}>
                    {savedUsers.map((u) => (
                      <Pressable
                        key={u.id}
                        onPress={() => quickSelectUser(u)}
                        style={[
                          styles.savedCard,
                          {
                            backgroundColor: inputBg,
                            borderColor: inputBorder,
                            flexDirection: rtl ? 'row-reverse' : 'row',
                          },
                        ]}
                      >
                        <View style={[styles.avatar, { backgroundColor: u.avatarColor }]}>
                          <Text style={styles.avatarLetter}>
                            {u.fullName.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.savedName,
                              { color: titleColor, textAlign: rtl ? 'right' : 'left' },
                            ]}
                          >
                            {u.fullName}
                          </Text>
                          <Text
                            style={[
                              styles.savedUser,
                              { color: subtitleColor, textAlign: rtl ? 'right' : 'left' },
                            ]}
                          >
                            @{u.username} • {t('tapToSwitch')}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <AdminPanelScreen
        visible={adminOpen}
        initialAuthed={adminAuthed}
        onClose={() => {
          setAdminOpen(false);
          setAdminAuthed(false);
        }}
      />
    </View>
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
});
