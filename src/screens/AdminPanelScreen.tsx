import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BarChart3,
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
import { FONTS } from '../theme/theme';
import { AdminUserRecord } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  initialAuthed?: boolean;
}

type AdminTab = 'overview' | 'global' | 'users' | 'reports';
type UserFilter = 'all' | 'active' | 'pro' | 'expired' | 'suspended';

export const AdminPanelScreen: React.FC<Props> = ({
  visible,
  onClose,
  initialAuthed = false,
}) => {
  const { theme, rtl, language, t, formatMoney } = useApp();

  const [authed, setAuthed] = useState(initialAuthed);
  const [adminEmail, setAdminEmail] = useState(DEFAULT_ADMIN_EMAIL);
  const [adminPass, setAdminPass] = useState('');
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [projectId, setProjectId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [showFbCfg, setShowFbCfg] = useState(false);

  const [records, setRecords] = useState<AdminUserRecord[]>([]);
  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');

  // Global policy state
  const [globalDaily, setGlobalDaily] = useState('4');
  const [globalTotal, setGlobalTotal] = useState('-1');
  const [preserveCustom, setPreserveCustom] = useState(true);

  // Selected user modal state
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const [upgradeDays, setUpgradeDays] = useState('30');
  const [paidAmountDraft, setPaidAmountDraft] = useState('');
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [userDailyDraft, setUserDailyDraft] = useState('-1');
  const [userTotalDraft, setUserTotalDraft] = useState('-1');

  useEffect(() => {
    if (initialAuthed) setAuthed(true);
  }, [initialAuthed]);

  const labels = useMemo(() => {
    if (language === 'ku') {
      return {
        tabOverview: 'سەرەکی',
        tabGlobal: 'گشتی',
        tabUsers: 'بەکارهێنەران',
        tabReports: 'حیسابات',
        preserveLabel: 'پاراستنی ئەکاونتە تایبەت و مانگانەکان',
        filterAll: 'هەمووی',
        filterActive: 'چالاک',
        filterPro: 'مانگانە Pro',
        filterExpired: 'بەسەرچوو',
        filterSuspended: 'ڕاگیراو',
        paidLabel: 'بڕی پارەی وەرگیراو (IQD)',
        daysLabel: 'ماوە بە ڕۆژ (30, 90, 365)',
        noteLabel: 'تێبینی ئەدمین',
        saveUpgrade: 'پاشەکەوت و بەرزکردنەوە',
        removePro: 'لابردنی مانگانە (Free)',
        revenueTitle: 'کۆی داهاتی بەشداربوونەکان',
        subLogTitle: 'مێژووی بەرزکردنەوە و پارەدان',
        noMatches: 'هیچ بەکارهێنەرێک نەدۆزرایەوە',
        editBtn: 'دەستکاری / بەرزکردنەوە',
      };
    }
    if (language === 'ar') {
      return {
        tabOverview: 'الرئيسية',
        tabGlobal: 'الإدارة العامة',
        tabUsers: 'المستخدمون',
        tabReports: 'الحسابات',
        preserveLabel: 'حماية الحسابات الخاصة والشهرية',
        filterAll: 'الكل',
        filterActive: 'نشط',
        filterPro: 'شهري Pro',
        filterExpired: 'منتهي',
        filterSuspended: 'موقوف',
        paidLabel: 'المبلغ المدفوع (IQD)',
        daysLabel: 'المدة بالأيام (30, 90, 365)',
        noteLabel: 'ملاحظة الإدارة',
        saveUpgrade: 'حفظ وترقية الحساب',
        removePro: 'إلغاء الاشتراك (مجاني)',
        revenueTitle: 'إجمالي دخل الاشتراكات',
        subLogTitle: 'سجل الترقيات والمدفوعات',
        noMatches: 'لا يوجد مستخدمون',
        editBtn: 'تعديل / ترقية',
      };
    }
    return {
      tabOverview: 'Overview',
      tabGlobal: 'Global',
      tabUsers: 'Users',
      tabReports: 'Reports',
      preserveLabel: 'Preserve custom & Pro accounts',
      filterAll: 'All',
      filterActive: 'Active',
      filterPro: 'Monthly Pro',
      filterExpired: 'Expired',
      filterSuspended: 'Suspended',
      paidLabel: 'Amount Paid (IQD)',
      daysLabel: 'Duration in Days (30, 90, 365)',
      noteLabel: 'Admin Note',
      saveUpgrade: 'Save & Upgrade',
      removePro: 'Remove Pro (Free)',
      revenueTitle: 'Total Subscription Revenue',
      subLogTitle: 'Upgraded & Paid Accounts',
      noMatches: 'No matching users',
      editBtn: 'Manage / Upgrade',
    };
  }, [language]);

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
          paidAmount: fu.paidAmount ?? 0,
          adminNote: fu.adminNote ?? '',
          isCustomOverride: fu.isCustomOverride ?? false,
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
    await applyLimitsToAllUsers(cleanD, cleanTot, preserveCustom);
    await loadAdminData();
    Alert.alert(t('adminPanelBtn'), t('syncSuccess'));
  };

  const openUserEditor = (rec: AdminUserRecord) => {
    setSelectedUser(rec);
    setUpgradeDays('30');
    setPaidAmountDraft(rec.paidAmount > 0 ? String(rec.paidAmount) : '');
    setAdminNoteDraft(rec.adminNote || '');
    setUserDailyDraft(String(rec.dailyLimit));
    setUserTotalDraft(String(rec.totalLimit));
  };

  const handleSaveUserUpgrade = async () => {
    if (!selectedUser) return;
    const daysNum = parseInt(upgradeDays, 10);
    const paidNum = parseFloat(paidAmountDraft.replace(/,/g, '')) || 0;
    const dLim = parseInt(userDailyDraft, 10);
    const tLim = parseInt(userTotalDraft, 10);

    let nextExpiry = selectedUser.planExpiresAt;
    if (!Number.isNaN(daysNum) && daysNum > 0) {
      const exp = new Date();
      exp.setDate(exp.getDate() + daysNum);
      nextExpiry = exp.toISOString();
    }

    await updateUserAdminSettings(selectedUser.id, {
      planExpiresAt: nextExpiry,
      paidAmount: paidNum,
      adminNote: adminNoteDraft.trim(),
      dailyLimit: Number.isNaN(dLim) ? -1 : dLim,
      totalLimit: Number.isNaN(tLim) ? -1 : tLim,
      isCustomOverride: true,
      isSuspended: false,
    });
    setSelectedUser(null);
    await loadAdminData();
  };

  const handleRemovePro = async () => {
    if (!selectedUser) return;
    await updateUserAdminSettings(selectedUser.id, {
      planExpiresAt: null,
      isCustomOverride: false,
    });
    setSelectedUser(null);
    await loadAdminData();
  };

  const handleToggleSuspend = async (rec: AdminUserRecord) => {
    await updateUserAdminSettings(rec.id, { isSuspended: !rec.isSuspended });
    if (selectedUser?.id === rec.id) setSelectedUser(null);
    await loadAdminData();
  };

  const overview = useMemo(() => {
    const now = Date.now();
    let active = 0;
    let pro = 0;
    let paused = 0;
    let revenueIQD = 0;
    for (const r of records) {
      if (r.isSuspended) paused++;
      else active++;
      if (r.planExpiresAt && new Date(r.planExpiresAt).getTime() > now) pro++;
      revenueIQD += r.paidAmount || 0;
    }
    return { total: records.length, active, pro, paused, revenueIQD };
  }, [records]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return records.filter((r) => {
      if (q && !r.fullName.toLowerCase().includes(q) && !r.username.toLowerCase().includes(q)) {
        return false;
      }
      const isPro = r.planExpiresAt ? new Date(r.planExpiresAt).getTime() > now : false;
      const isExpired = r.planExpiresAt ? new Date(r.planExpiresAt).getTime() <= now : false;
      if (userFilter === 'suspended') return r.isSuspended;
      if (userFilter === 'pro') return isPro && !r.isSuspended;
      if (userFilter === 'expired') return isExpired;
      if (userFilter === 'active') return !r.isSuspended;
      return true;
    });
  }, [records, search, userFilter]);

  const paidUsers = useMemo(
    () => records.filter((r) => r.paidAmount > 0 || r.planExpiresAt),
    [records]
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <LiquidBackground>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          {/* Top Bar */}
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
            <>
              {/* 4 Responsive Admin Tabs */}
              <View style={styles.tabWrap}>
                <GlassCard style={styles.tabCard}>
                  <View style={[styles.tabRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    {(
                      [
                        { id: 'overview', label: labels.tabOverview, icon: <Users size={14} color={activeTab === 'overview' ? '#FFFFFF' : theme.text} /> },
                        { id: 'global', label: labels.tabGlobal, icon: <Sliders size={14} color={activeTab === 'global' ? '#FFFFFF' : theme.text} /> },
                        { id: 'users', label: labels.tabUsers, icon: <Crown size={14} color={activeTab === 'users' ? '#FFFFFF' : theme.text} /> },
                        { id: 'reports', label: labels.tabReports, icon: <BarChart3 size={14} color={activeTab === 'reports' ? '#FFFFFF' : theme.text} /> },
                      ] as { id: AdminTab; label: string; icon: React.ReactNode }[]
                    ).map((tb) => {
                      const active = activeTab === tb.id;
                      return (
                        <Pressable
                          key={tb.id}
                          onPress={() => setActiveTab(tb.id)}
                          style={[
                            styles.tabBtn,
                            active && { backgroundColor: theme.primary },
                          ]}
                        >
                          {tb.icon}
                          <Text
                            numberOfLines={1}
                            style={{
                              color: active ? '#FFFFFF' : theme.text,
                              fontFamily: FONTS.bold,
                              fontSize: 11,
                              lineHeight: 16,
                            }}
                          >
                            {tb.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </GlassCard>
              </View>

              <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                <ResponsiveContainer>
                  {activeTab === 'overview' && (
                    <>
                      {/* 2x2 Stats Overview */}
                      <View style={styles.statsGrid}>
                        <View style={[styles.statRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                          <View style={[styles.statBox, { backgroundColor: theme.primarySoft }]}>
                            <Users size={17} color={theme.primary} />
                            <Text style={[styles.statVal, { color: theme.text }]}>{overview.total}</Text>
                            <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('totalUsersStat')}</Text>
                          </View>
                          <View style={[styles.statBox, { backgroundColor: theme.successSoft }]}>
                            <PlayCircle size={17} color={theme.success} />
                            <Text style={[styles.statVal, { color: theme.text }]}>{overview.active}</Text>
                            <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('activeUsersStat')}</Text>
                          </View>
                        </View>
                        <View style={[styles.statRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                          <View style={[styles.statBox, { backgroundColor: theme.warningSoft }]}>
                            <Crown size={17} color={theme.warning} />
                            <Text style={[styles.statVal, { color: theme.text }]}>{overview.pro}</Text>
                            <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('proUsersStat')}</Text>
                          </View>
                          <View style={[styles.statBox, { backgroundColor: theme.dangerSoft }]}>
                            <PauseCircle size={17} color={theme.danger} />
                            <Text style={[styles.statVal, { color: theme.text }]}>{overview.paused}</Text>
                            <Text style={[styles.statLbl, { color: theme.textSecondary }]}>{t('pausedUsersStat')}</Text>
                          </View>
                        </View>
                      </View>

                      {/* Subscription Revenue Summary */}
                      <GlassCard strong style={styles.card}>
                        <Text style={[styles.miniLbl, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                          {labels.revenueTitle}
                        </Text>
                        <Text style={[styles.revVal, { color: theme.success, textAlign: rtl ? 'right' : 'left' }]}>
                          {formatMoney(overview.revenueIQD, 'IQD')}
                        </Text>
                      </GlassCard>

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
                    </>
                  )}

                  {activeTab === 'global' && (
                    <GlassCard strong style={styles.card}>
                      <View style={[styles.titleRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 12 }]}>
                        <Sliders size={18} color={theme.warning} />
                        <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 15 }}>
                          {t('applyAllUsers')}
                        </Text>
                      </View>

                      {/* Quick Presets */}
                      <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                        {[
                          { label: '4 / Day', d: '4', tot: '-1' },
                          { label: '10 / Day', d: '10', tot: '-1' },
                          { label: 'Unlimited', d: '-1', tot: '-1' },
                        ].map((p) => (
                          <Pressable
                            key={p.label}
                            onPress={() => {
                              setGlobalDaily(p.d);
                              setGlobalTotal(p.tot);
                            }}
                            style={[styles.presetPill, { backgroundColor: theme.primarySoft }]}
                          >
                            <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12 }}>
                              {p.label}
                            </Text>
                          </Pressable>
                        ))}
                      </View>

                      <View style={[styles.limitRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 12 }]}>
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

                      <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 14 }]}>
                        <Text style={{ flex: 1, color: theme.text, fontFamily: FONTS.bold, fontSize: 13, textAlign: rtl ? 'right' : 'left' }}>
                          {labels.preserveLabel}
                        </Text>
                        <Switch
                          value={preserveCustom}
                          onValueChange={setPreserveCustom}
                          trackColor={{ false: theme.glassBorder, true: theme.primary }}
                          thumbColor="#FFFFFF"
                        />
                      </View>

                      <Pressable onPress={handleApplyGlobal} style={[styles.smallBtn, { backgroundColor: theme.warning, marginTop: 14 }]}>
                        <Text style={styles.smallBtnText}>{t('applyAllUsers')}</Text>
                      </Pressable>
                    </GlassCard>
                  )}

                  {activeTab === 'users' && (
                    <>
                      {/* Search */}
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

                      {/* Status Filter Pills */}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={[styles.filterRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
                      >
                        {(
                          [
                            { id: 'all', label: labels.filterAll },
                            { id: 'active', label: labels.filterActive },
                            { id: 'pro', label: labels.filterPro },
                            { id: 'expired', label: labels.filterExpired },
                            { id: 'suspended', label: labels.filterSuspended },
                          ] as { id: UserFilter; label: string }[]
                        ).map((f) => {
                          const active = userFilter === f.id;
                          return (
                            <Pressable
                              key={f.id}
                              onPress={() => setUserFilter(f.id)}
                              style={[
                                styles.filterPill,
                                {
                                  backgroundColor: active ? theme.primary : theme.glassBg,
                                  borderColor: active ? theme.primary : theme.glassBorder,
                                },
                              ]}
                            >
                              <Text style={{ color: active ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                                {f.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>

                      {filteredUsers.length === 0 ? (
                        <GlassCard>
                          <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, textAlign: 'center' }}>
                            {labels.noMatches}
                          </Text>
                        </GlassCard>
                      ) : (
                        filteredUsers.map((rec) => {
                          const isPro = rec.planExpiresAt ? new Date(rec.planExpiresAt).getTime() > Date.now() : false;
                          return (
                            <GlassCard key={rec.id} style={styles.userCard}>
                              <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                                <View style={{ flex: 1 }}>
                                  <Text style={[styles.uName, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                                    {rec.fullName}
                                  </Text>
                                  <Text style={[styles.uUser, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                                    @{rec.username} • {rec.todayCount}/{rec.dailyLimit > 0 ? rec.dailyLimit : '∞'}
                                    {rec.planExpiresAt ? ` • ${rec.planExpiresAt.slice(0, 10)}` : ''}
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
                                    {rec.isSuspended ? labels.filterSuspended : isPro ? 'Pro' : labels.filterActive}
                                  </Text>
                                </View>
                              </View>

                              {!!rec.adminNote && (
                                <Text style={[styles.notePreview, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                                  {rec.adminNote}
                                </Text>
                              )}

                              <View style={[styles.ctrlRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                                <Pressable
                                  onPress={() => openUserEditor(rec)}
                                  style={[styles.ctrlBtn, { flex: 1, backgroundColor: theme.primarySoft }]}
                                >
                                  <Crown size={14} color={theme.primary} />
                                  <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12 }}>
                                    {labels.editBtn}
                                  </Text>
                                </Pressable>

                                <Pressable
                                  onPress={() => handleToggleSuspend(rec)}
                                  style={[styles.ctrlBtn, { backgroundColor: rec.isSuspended ? theme.successSoft : theme.dangerSoft }]}
                                >
                                  <Text style={{ color: rec.isSuspended ? theme.success : theme.danger, fontFamily: FONTS.bold, fontSize: 12 }}>
                                    {rec.isSuspended ? t('activateAccount') : t('suspendAccount')}
                                  </Text>
                                </Pressable>
                              </View>
                            </GlassCard>
                          );
                        })
                      )}
                    </>
                  )}

                  {activeTab === 'reports' && (
                    <>
                      <GlassCard strong style={styles.card}>
                        <Text style={[styles.miniLbl, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                          {labels.revenueTitle}
                        </Text>
                        <Text style={[styles.revVal, { color: theme.success, textAlign: rtl ? 'right' : 'left' }]}>
                          {formatMoney(overview.revenueIQD, 'IQD')}
                        </Text>
                      </GlassCard>

                      <Text style={[styles.subSecTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                        {labels.subLogTitle}
                      </Text>

                      {paidUsers.length === 0 ? (
                        <GlassCard>
                          <Text style={{ color: theme.textMuted, fontFamily: FONTS.bold, textAlign: 'center' }}>
                            {labels.noMatches}
                          </Text>
                        </GlassCard>
                      ) : (
                        paidUsers.map((rec) => (
                          <GlassCard key={rec.id} style={styles.userCard}>
                            <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.uName, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                                  {rec.fullName} (@{rec.username})
                                </Text>
                                <Text style={[styles.uUser, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                                  {rec.planExpiresAt ? rec.planExpiresAt.slice(0, 10) : '-'} • {rec.totalCount} records
                                </Text>
                              </View>
                              <Text style={{ color: theme.success, fontFamily: FONTS.bold, fontSize: 15 }}>
                                {formatMoney(rec.paidAmount, 'IQD')}
                              </Text>
                            </View>
                            {!!rec.adminNote && (
                              <Text style={[styles.notePreview, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                                {rec.adminNote}
                              </Text>
                            )}
                          </GlassCard>
                        ))
                      )}
                    </>
                  )}
                </ResponsiveContainer>
              </ScrollView>
            </>
          )}

          {/* Individual User Upgrade & Limit Editor Modal */}
          <Modal
            visible={!!selectedUser}
            transparent
            animationType="slide"
            onRequestClose={() => setSelectedUser(null)}
          >
            <View style={styles.modalOverlay}>
              <GlassCard strong style={styles.modalCard}>
                <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 12 }]}>
                  <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 17 }}>
                    {selectedUser?.fullName} (@{selectedUser?.username})
                  </Text>
                  <Pressable onPress={() => setSelectedUser(null)}>
                    <X size={20} color={theme.text} />
                  </Pressable>
                </View>

                <Text style={[styles.miniLbl, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                  {labels.daysLabel}
                </Text>
                <TextInput
                  value={upgradeDays}
                  onChangeText={setUpgradeDays}
                  keyboardType="numeric"
                  style={[styles.input, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                />

                <Text style={[styles.miniLbl, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                  {labels.paidLabel}
                </Text>
                <TextInput
                  value={paidAmountDraft}
                  onChangeText={setPaidAmountDraft}
                  keyboardType="numeric"
                  placeholder="10000"
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                />

                <Text style={[styles.miniLbl, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                  {labels.noteLabel}
                </Text>
                <TextInput
                  value={adminNoteDraft}
                  onChangeText={setAdminNoteDraft}
                  placeholder={labels.noteLabel}
                  placeholderTextColor={theme.textMuted}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' }]}
                />

                <View style={[styles.limitRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 12 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.miniLbl, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                      {t('dailyLimitLabel')}
                    </Text>
                    <TextInput
                      value={userDailyDraft}
                      onChangeText={setUserDailyDraft}
                      keyboardType="numbers-and-punctuation"
                      style={[styles.limitInput, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.miniLbl, { color: theme.textMuted, textAlign: rtl ? 'right' : 'left' }]}>
                      {t('totalLimitLabel')}
                    </Text>
                    <TextInput
                      value={userTotalDraft}
                      onChangeText={setUserTotalDraft}
                      keyboardType="numbers-and-punctuation"
                      style={[styles.limitInput, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                    />
                  </View>
                </View>

                <Pressable onPress={handleSaveUserUpgrade} style={[styles.primaryBtn, { backgroundColor: theme.primary }]}>
                  <Text style={styles.primaryBtnText}>{labels.saveUpgrade}</Text>
                </Pressable>

                {selectedUser?.planExpiresAt && (
                  <Pressable onPress={handleRemovePro} style={[styles.smallBtn, { backgroundColor: theme.dangerSoft, marginTop: 8 }]}>
                    <Text style={{ color: theme.danger, fontFamily: FONTS.bold, fontSize: 13 }}>
                      {labels.removePro}
                    </Text>
                  </Pressable>
                )}
              </GlassCard>
            </View>
          </Modal>
        </SafeAreaView>
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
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
  tabWrap: { paddingHorizontal: 16, marginBottom: 8 },
  tabCard: { padding: 0, borderRadius: 18 },
  tabRow: { gap: 4 },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 9,
    borderRadius: 13,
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
  statsGrid: { gap: 10, marginBottom: 12 },
  statRow: { gap: 10 },
  statBox: { flex: 1, borderRadius: 16, padding: 14, gap: 4 },
  statVal: { fontFamily: FONTS.bold, fontSize: 22 },
  statLbl: { fontFamily: FONTS.bold, fontSize: 11 },
  revVal: { fontFamily: FONTS.bold, fontSize: 26, marginTop: 4 },
  card: { marginBottom: 12 },
  rowBetween: { alignItems: 'center', justifyContent: 'space-between' },
  presetRow: { gap: 8 },
  presetPill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 12 },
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
  filterRow: { gap: 8, paddingBottom: 12 },
  filterPill: { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 16, borderWidth: 1 },
  userCard: { marginBottom: 10 },
  uName: { fontFamily: FONTS.bold, fontSize: 16 },
  uUser: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 2 },
  notePreview: { fontFamily: FONTS.regular, fontSize: 12, marginTop: 6 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  ctrlRow: { gap: 8, marginTop: 10 },
  ctrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  subSecTitle: { fontFamily: FONTS.bold, fontSize: 16, marginBottom: 10 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: { borderRadius: 24, maxWidth: 480, alignSelf: 'center', width: '100%' },
});
