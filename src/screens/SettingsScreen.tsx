import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Globe,
  LogOut,
  Moon,
  Sun,
  Upload,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, ResponsiveContainer } from '../components/LiquidGlass';
import { exportUserBackup, importUserBackup } from '../db/database';
import {
  exportLocalBackupFile,
  fetchGoogleUserEmail,
  GOOGLE_DISCOVERY,
  GOOGLE_DRIVE_SCOPES,
  importLocalBackupFile,
  restoreBackupFromDrive,
  uploadBackupToDrive,
} from '../services/googleDrive';
import { FONTS } from '../theme/theme';
import { Language } from '../types';

WebBrowser.maybeCompleteAuthSession();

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
    refreshData,
    driveToken,
    driveEmail,
    googleClientId,
    setGoogleClientId,
    setDriveAuth,
  } = useApp();

  const [busy, setBusy] = useState(false);

  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'jzdanakam' });
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: googleClientId || 'YOUR_GOOGLE_OAUTH_CLIENT_ID',
      scopes: GOOGLE_DRIVE_SCOPES,
      redirectUri,
      responseType: AuthSession.ResponseType.Token,
    },
    GOOGLE_DISCOVERY
  );

  useEffect(() => {
    if (response?.type === 'success' && response.authentication?.accessToken) {
      const token = response.authentication.accessToken;
      fetchGoogleUserEmail(token)
        .then((email) => setDriveAuth(token, email))
        .catch(() => setDriveAuth(token, 'Google Drive'));
    }
  }, [response, setDriveAuth]);

  const handleConnectDrive = async () => {
    if (!googleClientId.trim()) {
      Alert.alert(t('googleDriveSync'), t('driveNeedsClientId'));
      return;
    }
    if (request) {
      await promptAsync();
    }
  };

  const handleDriveBackup = async () => {
    if (!user || !driveToken) return;
    setBusy(true);
    try {
      const payload = await exportUserBackup(user.id);
      await uploadBackupToDrive(driveToken, payload);
      Alert.alert(t('googleDriveSync'), t('syncSuccess'));
    } catch {
      Alert.alert(t('googleDriveSync'), t('syncError'));
    } finally {
      setBusy(false);
    }
  };

  const handleDriveRestore = async () => {
    if (!user || !driveToken) return;
    setBusy(true);
    try {
      const payload = await restoreBackupFromDrive(driveToken);
      await importUserBackup(user.id, payload);
      await refreshData();
      Alert.alert(t('googleDriveSync'), t('syncSuccess'));
    } catch {
      Alert.alert(t('googleDriveSync'), t('syncError'));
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
          <View style={[styles.profileRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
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
                @{user?.username}
              </Text>
            </View>
          </View>
        </GlassCard>

        {/* Theme Mode */}
        <GlassCard style={styles.card}>
          <Text style={[styles.sectionLabel, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
            {t('appearance')}
          </Text>
          <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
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
              <Sun size={16} color={themeMode === 'light' ? '#FFFFFF' : theme.text} />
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
              <Moon size={16} color={themeMode === 'dark' ? '#FFFFFF' : theme.text} />
              <Text
                style={{
                  color: themeMode === 'dark' ? '#FFFFFF' : theme.text,
                  fontFamily: FONTS.bold,
                  fontSize: 13,
                }}
              >
                {t('darkMode')}
              </Text>
            </Pressable>
          </View>
        </GlassCard>

        {/* 3 Languages */}
        <GlassCard style={styles.card}>
          <View style={[styles.labelIconRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Globe size={16} color={theme.primary} />
            <Text style={[styles.sectionLabel, { color: theme.text, marginBottom: 0 }]}>
              {t('language')}
            </Text>
          </View>
          <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 10 }]}>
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
        </GlassCard>

        {/* Google Drive Sync */}
        <GlassCard style={styles.card}>
          <View style={[styles.labelIconRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Cloud size={18} color={theme.primary} />
            <Text style={[styles.sectionLabel, { color: theme.text, marginBottom: 0 }]}>
              {t('googleDriveSync')}
            </Text>
          </View>
          <Text style={[styles.desc, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
            {t('googleDriveDesc')}
          </Text>

          {driveToken ? (
            <View style={{ gap: 10, marginTop: 10 }}>
              <Text style={{ color: theme.success, fontFamily: FONTS.bold, fontSize: 13 }}>
                {t('connectedAs')} {driveEmail}
              </Text>
              <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Pressable
                  onPress={handleDriveBackup}
                  disabled={busy}
                  style={[styles.actionBtn, { backgroundColor: theme.primary }]}
                >
                  <CloudUpload size={16} color="#FFFFFF" />
                  <Text style={styles.actionText}>{t('backupNow')}</Text>
                </Pressable>
                <Pressable
                  onPress={handleDriveRestore}
                  disabled={busy}
                  style={[styles.actionBtn, { backgroundColor: theme.success }]}
                >
                  <CloudDownload size={16} color="#FFFFFF" />
                  <Text style={styles.actionText}>{t('restoreDrive')}</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => setDriveAuth(null, null)}
                style={[styles.outlineBtn, { borderColor: theme.danger }]}
              >
                <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 13 }}>
                  {t('disconnectDrive')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              <TextInput
                value={googleClientId}
                onChangeText={setGoogleClientId}
                placeholder={t('googleClientIdLabel')}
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
                onPress={handleConnectDrive}
                style={[styles.actionBtn, { backgroundColor: theme.primary }]}
              >
                <Cloud size={17} color="#FFFFFF" />
                <Text style={styles.actionText}>{t('connectDrive')}</Text>
              </Pressable>
            </View>
          )}
        </GlassCard>

        {/* Local JSON Export / Import */}
        <GlassCard style={styles.card}>
          <Text style={[styles.sectionLabel, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
            {t('localBackup')}
          </Text>
          <View style={[styles.rowGap, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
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
        </GlassCard>

        {/* Logout */}
        <Pressable
          onPress={signOut}
          style={[styles.logoutBtn, { backgroundColor: theme.dangerSoft, borderColor: theme.danger }]}
        >
          <LogOut size={18} color={theme.danger} />
          <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 15 }}>
            {t('logout')}
          </Text>
        </Pressable>
      </ResponsiveContainer>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 24, marginBottom: 14 },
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
});
