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
import { LinearGradient } from 'expo-linear-gradient';
import { Lock, Moon, Shield, Sun, User as UserIcon, UserPlus, Wallet } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground, ResponsiveContainer } from '../components/LiquidGlass';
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

  const [isSignup, setIsSignup] = useState(savedUsers.length === 0);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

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
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ResponsiveContainer>
              {/* Top Controls */}
              <View style={[styles.topControls, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <View style={styles.langRow}>
                  {(['ku', 'ar', 'en'] as Language[]).map((lng) => {
                    const active = language === lng;
                    return (
                      <Pressable
                        key={lng}
                        onPress={() => setLanguage(lng)}
                        style={[
                          styles.langPill,
                          {
                            backgroundColor: active ? theme.primary : theme.glassBg,
                            borderColor: theme.glassBorder,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? '#FFFFFF' : theme.text,
                            fontFamily: FONTS.bold,
                            fontSize: 12,
                          }}
                        >
                          {lng === 'ku' ? 'کوردی' : lng === 'ar' ? 'عربي' : 'EN'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable
                    onPress={() => setAdminOpen(true)}
                    style={[
                      styles.themeBtn,
                      { backgroundColor: theme.glassBg, borderColor: theme.glassBorder },
                    ]}
                  >
                    <Shield size={17} color={theme.primary} />
                  </Pressable>
                  <Pressable
                    onPress={toggleTheme}
                    style={[
                      styles.themeBtn,
                      { backgroundColor: theme.glassBg, borderColor: theme.glassBorder },
                    ]}
                  >
                    {themeMode === 'dark' ? (
                      <Sun size={18} color={theme.warning} />
                    ) : (
                      <Moon size={18} color={theme.primary} />
                    )}
                  </Pressable>
                </View>
              </View>

              {/* Brand Header */}
              <View style={styles.brandWrap}>
                <LinearGradient
                  colors={['#007AFF', '#10B981']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.logoBox}
                >
                  <Wallet size={36} color="#FFFFFF" />
                </LinearGradient>
                <Text style={[styles.appName, { color: theme.text }]}>{t('appName')}</Text>
                <Text style={[styles.tagline, { color: theme.textSecondary }]}>
                  {t('appTagline')}
                </Text>
              </View>

              {/* Main Auth Glass Card */}
              <GlassCard strong style={styles.authCard}>
                <Text style={[styles.cardTitle, { color: theme.text }]}>
                  {isSignup ? t('createAccountTitle') : t('welcomeBack')}
                </Text>
                <Text style={[styles.cardSub, { color: theme.textSecondary }]}>
                  {isSignup ? t('signupSubtitle') : t('loginSubtitle')}
                </Text>

                {isSignup && (
                  <View
                    style={[
                      styles.inputWrap,
                      {
                        backgroundColor: theme.inputBg,
                        borderColor: theme.glassBorder,
                        flexDirection: rtl ? 'row-reverse' : 'row',
                      },
                    ]}
                  >
                    <UserPlus size={18} color={theme.textMuted} />
                    <TextInput
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder={t('fullName')}
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.input,
                        { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                      ]}
                    />
                  </View>
                )}

                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.glassBorder,
                      flexDirection: rtl ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <UserIcon size={18} color={theme.textMuted} />
                  <TextInput
                    value={username}
                    onChangeText={setUsername}
                    autoCapitalize="none"
                    placeholder={t('username')}
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.input,
                      { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  />
                </View>

                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: theme.inputBg,
                      borderColor: theme.glassBorder,
                      flexDirection: rtl ? 'row-reverse' : 'row',
                    },
                  ]}
                >
                  <Lock size={18} color={theme.textMuted} />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    placeholder={t('password')}
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.input,
                      { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  />
                </View>

                {!!error && (
                  <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
                )}

                <Pressable onPress={handleSubmit} disabled={busy} style={styles.submitWrap}>
                  <LinearGradient
                    colors={themeMode === 'dark' ? ['#38BDF8', '#2563EB'] : ['#007AFF', '#2563EB']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.submitBtn}
                  >
                    <Text style={styles.submitText}>
                      {isSignup ? t('createAndEnter') : t('loginBtn')}
                    </Text>
                  </LinearGradient>
                </Pressable>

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
              </GlassCard>

              {/* Saved Local Accounts for Instant Tap Entry */}
              {savedUsers.length > 0 && (
                <View style={styles.savedSection}>
                  <Text
                    style={[
                      styles.savedTitle,
                      { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  >
                    {t('savedAccounts')}
                  </Text>
                  <View style={styles.savedList}>
                    {savedUsers.map((u) => (
                      <GlassCard
                        key={u.id}
                        onPress={() => quickSelectUser(u)}
                        style={styles.savedCard}
                      >
                        <View
                          style={[
                            styles.savedRow,
                            { flexDirection: rtl ? 'row-reverse' : 'row' },
                          ]}
                        >
                          <View
                            style={[styles.avatar, { backgroundColor: u.avatarColor }]}
                          >
                            <Text style={styles.avatarLetter}>
                              {u.fullName.charAt(0).toUpperCase()}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                styles.savedName,
                                { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                              ]}
                            >
                              {u.fullName}
                            </Text>
                            <Text
                              style={[
                                styles.savedUser,
                                { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' },
                              ]}
                            >
                              @{u.username} • {t('tapToSwitch')}
                            </Text>
                          </View>
                        </View>
                      </GlassCard>
                    ))}
                  </View>
                </View>
              )}
            </ResponsiveContainer>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <AdminPanelScreen visible={adminOpen} onClose={() => setAdminOpen(false)} />
    </LiquidBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 40 },
  topControls: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  langRow: { flexDirection: 'row', gap: 6 },
  langPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  themeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandWrap: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  appName: {
    fontFamily: FONTS.bold,
    fontSize: 26,
  },
  tagline: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    marginTop: 2,
  },
  authCard: {
    marginBottom: 20,
  },
  cardTitle: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    textAlign: 'center',
    marginBottom: 4,
  },
  cardSub: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 18,
  },
  inputWrap: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 12,
    gap: 10,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 15,
    paddingVertical: 10,
  },
  errorText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 10,
  },
  submitWrap: {
    borderRadius: 18,
    overflow: 'hidden',
    marginTop: 4,
  },
  submitBtn: {
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: 10,
  },
  savedTitle: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    paddingHorizontal: 4,
  },
  savedList: {
    gap: 10,
  },
  savedCard: {},
  savedRow: {
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 18,
  },
  savedName: {
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  savedUser: {
    fontFamily: FONTS.regular,
    fontSize: 12,
  },
});
