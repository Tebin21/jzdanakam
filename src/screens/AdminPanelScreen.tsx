import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Check,
  Cloud,
  Crown,
  Lock,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Shield,
  Sliders,
  Users,
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground, ResponsiveContainer } from '../components/LiquidGlass';
import {
  applyLimitsToAllUsers,
  getAllAdminUserRecords,
  updateUserAdminSettings,
} from '../db/database';
import {
  DEFAULT_ADMIN_EMAIL,
  fetchFirebaseUsers,
  getFirebaseConfig,
  getGlobalAdminPolicy,
  saveFirebaseConfig,
  saveGlobalAdminPolicy,
  syncUserSnapshotToFirebase,
  verifyAdminCredentials,
} from '../services/firebaseAdmin';
import { FONTS, WALLET_META } from '../theme/theme';
import { AdminUserRecord } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  initialAuthed?: boolean;
}

export const AdminPanelScreen: React.FC<Props> = ({ visible, onClose, initialAuthed = false }) => {
  const { theme, rtl, t, formatMoney } = useApp();

  const [authed, setAuthed] = useState(initialAuthed);

  useEffect(() => {
    if (initialAuthed) setAuthed(true);
  }, [initialAuthed]);
  const [adminEmail, setAdminEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [adminPass, setAdminPass] = useState('');
  const [authError, setAuthError] = useState('');

  const [projectId, setProjectId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showFbCfg, setShowFbCfg] = useState(false);

  const [records, setRecords] = useState<AdminUserRecord[]>([]);
  const [search, setSearch] = useState('');
  const [globalDaily, setGlobalDaily] = useState('4');
  const [globalTotal, setGlobalTotal] = useState('-1');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userDailyDraft, setUserDailyDraft] = useState('4');
  const [userTotalDraft, setUserTotalDraft] = useState('-1');

  const loadAdminData = useCallback(async () => {
    const [localRecs, fbCfg, policy, fbUsers] = await Promise.all([
      getAllAdminUserRecords(),
      getFirebaseConfig(),
      getGlobalAdminPolicy(),
      fetchFirebaseUsers(),
    ]);

    setProjectId(fbCfg.projectId);
    setApiKey(fbCfg.apiKey);
    setGlobalDaily(String(policy.defaultDailyLimit));
    setGlobalTotal(String(policy.defaultTotalLimit));

    // Merge local records with any remote Firebase users not present locally
    const localIds = new Set(localRecs.map((r) => r.id));
    const merged: AdminUserRecord[] = [...localRecs];
    for (const fu of fbUsers) {
      if (fu.id && !localIds.has(fu.id)) {
        merged.push({
          id: fu.id,
          fullName: fu.fullName ?? 'User',
          username: fu.username ?? '',
          createdAt: fu.createdAt ?? '',
          lastLoginAt: fu.lastLoginAt ?? null,
          isSuspended: fu.isSuspended ?? false,
          dailyLimit: fu.dailyLimit ?? -1,
          totalLimit: fu.totalLimit ?? -1,
          planExpiresAt: fu.planExpiresAt ?? null,
          todayCount: fu.todayCount ?? 0,
          totalCount: fu.totalCount ?? 0,
          totalBalanceIQD: fu.totalBalanceIQD ?? 0,
          incomeIQD: fu.incomeIQD ?? 0,
          expenseIQD: fu.expenseIQD ?? 0,
          wallets: fu.wallets ?? [],
        });
      }
    }
    setRecords(merged);

    // Sync local snapshots up to Firebase if configured
    for (const r of localRecs) {
      syncUserSnapshotToFirebase(r).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (visible && authed) {
      loadAdminData();
    }
  }, [visible, authed, loadAdminData]);

  const handleAdminLogin = async () => {
    setAuthError('');
    const ok = await verifyAdminCredentials(adminEmail, adminPass);
    if (!ok) {
      setAuthError(t('invalidCreds'));
      return;
    }
    setAuthed(true);
    setAdminPass('');
  };

  const handleSaveFirebase = async () => {
    await saveFirebaseConfig({ projectId: projectId.trim(), apiKey: apiKey.trim() });
    await loadAdminData();
    Alert.alert(t('firebaseConfigTitle'), t('syncSuccess'));
  };

  const handleApplyGlobal = async () => {
    const d = parseInt(globalDaily, 10);
    const tot = parseInt(globalTotal, 10);
    const cleanD = Number.isNaN(d) ? -1 : d;
    const cleanTot = Number.isNaN(tot) ? -1 : tot;
    await saveGlobalAdminPolicy({ defaultDailyLimit: cleanD, defaultTotalLimit: cleanTot });
    await applyLimitsToAllUsers(cleanD, cleanTot);
    await loadAdminData();
    Alert.alert(t('adminPanelBtn'), t('syncSuccess'));
  };

  const handleUpgrade30Days = async (rec: AdminUserRecord) => {
    const exp = new Date();
    exp.setDate(exp.getDate() + 30);
    await updateUserAdminSettings(rec.id, {
      planExpiresAt: exp.toISOString(),
      isSuspended: false,
      dailyLimit: -1,
      totalLimit: -1,
    });
    await loadAdminData();
  };

  const handleToggleSuspend = async (rec: AdminUserRecord) => {
    await updateUserAdminSettings(rec.id, { isSuspended: !rec.isSuspended });
    await loadAdminData();
  };

  const handleSaveUserLimits = async (userId: string) => {
    const d = parseInt(userDailyDraft, 10);
    const tot = parseInt(userTotalDraft, 10);
    await updateUserAdminSettings(userId, {
      dailyLimit: Number.isNaN(d) ? -1 : d,
      totalLimit: Number.isNaN(tot) ? -1 : tot,
    });
    setEditingUserId(null);
    await loadAdminData();
  };

  const overview = useMemo(() => {
    const now = Date.now();
    let active = 0;
    let pro = 0;
    let paused = 0;
    for (const r of records) {
      if (r.isSuspended) paused++;
      else active++;
      if (r.planExpiresAt && new Date(r.planExpiresAt).getTime() > now) pro++;
    }
    return { total: records.length, active, pro, paused };
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) => r.fullName.toLowerCase().includes(q) || r.username.toLowerCase().includes(q)
    );
  }, [records, search]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <LiquidBackground>
        <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={[styles.titleRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Shield size={20} color={theme.primary} />
            <Text style={[styles.headerTitle, { color: theme.text }]}>{t('adminPanelBtn')}</Text>
          </View>
          <View style={[styles.headerActions, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {authed && (
              <Pressable
                onPress={loadAdminData}
                style={[styles.iconBtn, { backgroundColor: theme.glassBg, borderColor: theme.glassBorder }]}
              >
                <RefreshCw size={17} color={theme.primary} />
              </Pressable>
            )}
            <Pressable
              onPress={onClose}
              style={[styles.iconBtn, { backgroundColor: theme.glassBg, borderColor: theme.glassBorder }]}
            >
              <X size={19} color={theme.text} />
            </Pressable>
          </View>
        </View>

        {!authed ? (
          <ScrollView contentContainerStyle={styles.loginScroll} keyboardShouldPersistTaps="handled">
            <ResponsiveContainer>
              <GlassCard strong style={styles.loginCard}>
                <View style={[styles.lockCircle, { backgroundColor: theme.primarySoft }]}>
                  <Lock size={28} color={theme.primary} />
                </View>
                <Text style={[styles.loginTitle, { color: theme.text }]}>{t('adminLoginTitle')}</Text>
                <Text style={[styles.loginSub, { color: theme.textSecondary }]}>
                  {t('adminLoginSub')}
                </Text>

                <TextInput
                  value={adminEmail}
                  onChangeText={setAdminEmail}
                  autoCapitalize="none"
                  placeholder={t('adminEmailLabel')}
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                  ]}
                />
                <TextInput
                  value={adminPass}
                  onChangeText={setAdminPass}
                  secureTextEntry
                  placeholder={t('password')}
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                  ]}
                />

                {!!authError && (
                  <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 13, textAlign: 'center', marginBottom: 10 }}>
                    {authError}
                  </Text>
                )}

                <Pressable onPress={handleAdminLogin} style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
                  <Text style={styles.primaryBtnText}>{t('loginBtn')}</Text>
                </Pressable>
              </GlassCard>
            </ResponsiveContainer>
          </ScrollView>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <ResponsiveContainer>
              {/* 2x2 Stats Overview */}
              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { backgroundColor: theme.primarySoft }]}>
                  <Users size={16} color={theme.primary} />
                  <Text style={[styles.statVal, { color: theme.text }]}>{overview.total}</Text>
                  <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('totalUsersStat')}</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: theme.successSoft }]}>
                  <PlayCircle size={16} color={theme.success} />
                  <Text style={[styles.statVal, { color: theme.text }]}>{overview.active}</Text>
                  <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('activeUsersStat')}</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: theme.warningSoft }]}>
                  <Crown size={16} color={theme.warning} />
                  <Text style={[styles.statVal, { color: theme.text }]}>{overview.pro}</Text>
                  <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('proUsersStat')}</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: theme.dangerSoft }]}>
                  <PauseCircle size={16} color={theme.danger} />
                  <Text style={[styles.statVal, { color: theme.text }]}>{overview.paused}</Text>
                  <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('pausedUsersStat')}</Text>
                </View>
              </View>

              {/* Firebase Server Config */}
              <GlassCard style={styles.card}>
                <Pressable
                  onPress={() => setShowFbCfg((v) => !v)}
                  style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
                >
                  <View style={[styles.titleRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    <Cloud size={17} color={theme.primary} />
                    <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 14 }}>
                      {t('firebaseConfigTitle')}
                    </Text>
                  </View>
                  <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12 }}>
                    {projectId ? 'Connected' : 'Setup'}
                  </Text>
                </Pressable>

                {showFbCfg && (
                  <View style={{ marginTop: 12, gap: 8 }}>
                    <TextInput
                      value={projectId}
                      onChangeText={setProjectId}
                      placeholder="Firebase Project ID"
                      placeholderTextColor={theme.textMuted}
                      style={[styles.input, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, marginBottom: 0 }]}
                    />
                    <TextInput
                      value={apiKey}
                      onChangeText={setApiKey}
                      placeholder="Firebase Web API Key"
                      placeholderTextColor={theme.textMuted}
                      style={[styles.input, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, marginBottom: 0 }]}
                    />
                    <Pressable onPress={handleSaveFirebase} style={[styles.smallBtn, { backgroundColor: theme.primary }]}>
                      <Text style={styles.smallBtnText}>{t('saveRecord')}</Text>
                    </Pressable>
                  </View>
                )}
              </GlassCard>

              {/* Global Default Limits */}
              <GlassCard style={styles.card}>
                <View style={[styles.titleRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 10 }]}>
                  <Sliders size={17} color={theme.warning} />
                  <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 14 }}>
                    {t('applyAllUsers')}
                  </Text>
                </View>
                <View style={[styles.limitRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.miniLbl, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                      {t('dailyLimitLabel')}
                    </Text>
                    <TextInput
                      value={globalDaily}
                      onChangeText={setGlobalDaily}
                      keyboardType="numbers-and-punctuation"
                      style={[styles.limitInput, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.miniLbl, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                      {t('totalLimitLabel')}
                    </Text>
                    <TextInput
                      value={globalTotal}
                      onChangeText={setGlobalTotal}
                      keyboardType="numbers-and-punctuation"
                      style={[styles.limitInput, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                    />
                  </View>
                </View>
                <Pressable onPress={handleApplyGlobal} style={[styles.smallBtn, { backgroundColor: theme.warning, marginTop: 10 }]}>
                  <Text style={styles.smallBtnText}>{t('applyAllUsers')}</Text>
                </Pressable>
              </GlassCard>

              {/* Search Users */}
              <GlassCard style={styles.card}>
                <View style={[styles.searchRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <Search size={17} color={theme.textMuted} />
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder={t('searchPlaceholder')}
                    placeholderTextColor={theme.textMuted}
                    style={{ flex: 1, color: theme.text, fontFamily: FONTS.regular, fontSize: 14, textAlign: rtl ? 'right' : 'left' }}
                  />
                </View>
              </GlassCard>

              {/* User Cards with Finances, Payment Wallets & Controls */}
              {filtered.map((rec) => {
                const isPro = rec.planExpiresAt ? new Date(rec.planExpiresAt).getTime() > Date.now() : false;
                const isEditing = editingUserId === rec.id;

                return (
                  <GlassCard key={rec.id} strong style={styles.userCard}>
                    <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.uName, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                          {rec.fullName}
                        </Text>
                        <Text style={[styles.uUser, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                          @{rec.username} • {rec.todayCount}/{rec.dailyLimit > 0 ? rec.dailyLimit : '∞'}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: rec.isSuspended
                              ? theme.dangerSoft
                              : isPro
                              ? theme.warningSoft
                              : theme.successSoft,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: rec.isSuspended ? theme.danger : isPro ? theme.warning : theme.success,
                            fontFamily: FONTS.bold,
                            fontSize: 11,
                          }}
                        >
                          {rec.isSuspended ? 'Suspended' : isPro ? 'Pro 30d' : 'Active'}
                        </Text>
                      </View>
                    </View>

                    {/* User Finances Summary */}
                    <View style={[styles.finRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 13 }}>
                        {formatMoney(rec.totalBalanceIQD, 'IQD')}
                      </Text>
                      <Text style={{ color: theme.success, fontFamily: FONTS.bold, fontSize: 12 }}>
                        +{formatMoney(rec.incomeIQD, 'IQD')}
                      </Text>
                      <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 12 }}>
                        -{formatMoney(rec.expenseIQD, 'IQD')}
                      </Text>
                    </View>

                    {/* Payment Wallets Breakdown */}
                    <View style={[styles.walletTagRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      {rec.wallets.map((w) => (
                        <View
                          key={w.walletId}
                          style={[styles.wTag, { backgroundColor: `${WALLET_META[w.walletId].accent}22` }]}
                        >
                          <Text style={{ color: WALLET_META[w.walletId].accent, fontFamily: FONTS.bold, fontSize: 11 }}>
                            {t(w.walletId)}: {formatMoney(w.balanceIQD, 'IQD')}
                          </Text>
                        </View>
                      ))}
                    </View>

                    {/* Per-User Limit Editor */}
                    {isEditing && (
                      <View style={{ marginTop: 10, gap: 8 }}>
                        <View style={[styles.limitRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                          <TextInput
                            value={userDailyDraft}
                            onChangeText={setUserDailyDraft}
                            keyboardType="numbers-and-punctuation"
                            placeholder="Daily (e.g. 4)"
                            placeholderTextColor={theme.textMuted}
                            style={[styles.limitInput, { flex: 1, color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                          />
                          <TextInput
                            value={userTotalDraft}
                            onChangeText={setUserTotalDraft}
                            keyboardType="numbers-and-punctuation"
                            placeholder="Total (-1)"
                            placeholderTextColor={theme.textMuted}
                            style={[styles.limitInput, { flex: 1, color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                          />
                          <Pressable
                            onPress={() => handleSaveUserLimits(rec.id)}
                            style={[styles.saveLimBtn, { backgroundColor: theme.primary }]}
                          >
                            <Check size={16} color="#FFFFFF" />
                          </Pressable>
                        </View>
                      </View>
                    )}

                    {/* Admin Controls */}
                    <View style={[styles.ctrlRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <Pressable
                        onPress={() => handleUpgrade30Days(rec)}
                        style={[styles.ctrlBtn, { backgroundColor: theme.warningSoft }]}
                      >
                        <Crown size={14} color={theme.warning} />
                        <Text style={{ color: theme.warning, fontFamily: FONTS.bold, fontSize: 11 }}>
                          {t('upgradeMonthly')}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleToggleSuspend(rec)}
                        style={[styles.ctrlBtn, { backgroundColor: rec.isSuspended ? theme.successSoft : theme.dangerSoft }]}
                      >
                        <Text style={{ color: rec.isSuspended ? theme.success : theme.danger, fontFamily: FONTS.bold, fontSize: 11 }}>
                          {rec.isSuspended ? t('activateAccount') : t('suspendAccount')}
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          if (isEditing) {
                            setEditingUserId(null);
                          } else {
                            setEditingUserId(rec.id);
                            setUserDailyDraft(String(rec.dailyLimit));
                            setUserTotalDraft(String(rec.totalLimit));
                          }
                        }}
                        style={[styles.ctrlBtn, { backgroundColor: theme.primarySoft }]}
                      >
                        <Sliders size={14} color={theme.primary} />
                      </Pressable>
                    </View>
                  </GlassCard>
                );
              })}
            </ResponsiveContainer>
          </ScrollView>
        )}
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: { alignItems: 'center', gap: 8 },
  headerTitle: { fontFamily: FONTS.bold, fontSize: 20 },
  headerActions: { alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginScroll: { padding: 18, flexGrow: 1, justifyContent: 'center' },
  loginCard: { paddingVertical: 24 },
  lockCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 12,
  },
  loginTitle: { fontFamily: FONTS.bold, fontSize: 20, textAlign: 'center', marginBottom: 4 },
  loginSub: { fontFamily: FONTS.regular, fontSize: 13, textAlign: 'center', marginBottom: 16 },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
    marginBottom: 10,
  },
  primaryBtn: { paddingVertical: 14, borderRadius: 16, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 15 },
  scroll: { padding: 16, paddingBottom: 40 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  statBox: { width: '48.6%', borderRadius: 16, padding: 12, gap: 4 },
  statVal: { fontFamily: FONTS.bold, fontSize: 22 },
  statLbl: { fontFamily: FONTS.bold, fontSize: 11 },
  card: { marginBottom: 12 },
  rowBetween: { alignItems: 'center', justifyContent: 'space-between' },
  smallBtn: { paddingVertical: 11, borderRadius: 14, alignItems: 'center' },
  smallBtnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 13 },
  limitRow: { gap: 8, alignItems: 'center' },
  miniLbl: { fontFamily: FONTS.bold, fontSize: 11, marginBottom: 4 },
  limitInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: 'center',
  },
  searchRow: { alignItems: 'center', gap: 8 },
  userCard: { marginBottom: 12 },
  uName: { fontFamily: FONTS.bold, fontSize: 16 },
  uUser: { fontFamily: FONTS.regular, fontSize: 12 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  finRow: { justifyContent: 'space-between', marginTop: 10 },
  walletTagRow: { flexWrap: 'wrap', gap: 6, marginTop: 8 },
  wTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  saveLimBtn: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  ctrlRow: { gap: 8, marginTop: 12 },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
  },
});
