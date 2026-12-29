import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  addSavingsEntry,
  addTransaction,
  addUserCategory,
  addUserPlan,
  addUserReminder,
  authenticateUser,
  checkUserCanAddTransaction,
  createUserAccount,
  CreateTransactionInput,
  deleteSavingsEntry,
  deleteTransaction,
  deleteUserAccount,
  deleteUserCategory,
  deleteUserPlan,
  deleteUserReminder,
  exportUserBackup,
  getAdminUserRecord,
  getUserById,
  getUserByUsername,
  getUserCategories,
  getUserPlans,
  getUserReminders,
  getUserSavingsLogs,
  getUserTransactions,
  getUserWallets,
  hashPassword,
  importUserBackup,
  LimitCheckResult,
  listUsers,
  recordDebtPayment,
  resetUserPasswordById,
  setUserRecoveryEmail,
  setWalletBalance,
  toggleUserPlanCompleted,
  toggleUserReminderDone,
  updateTransaction,
  updateUserAdminSettings,
  updateUserProfile,
  upsertRemoteUserIntoLocal,
} from '../db/database';
import {
  findUserByIdentifierInFirebase,
  isUsernameTakenInFirebase,
  pullUserPolicyFromFirebase,
  syncExpoPushTokenToFirebase,
  syncRecoveryEmailToFirebase,
  syncUserSnapshotToFirebase,
  verifyRemoteAdminPasswordReset,
} from '../services/firebaseAdmin';
import {
  getDefaultGoogleClientId,
  isBackupPayloadNonEmpty,
  refreshGoogleAccessToken,
  restoreBackupFromDrive,
  uploadBackupToDrive,
} from '../services/googleDrive';
import { getNotificationsSafe } from '../services/nativeModules';
import { isRTL, TranslationKeys, translations } from '../i18n/translations';
import { AppTheme, DARK_THEME, LIGHT_THEME } from '../theme/theme';
import {
  AlertStyle,
  BackupPayload,
  CategoryItem,
  Currency,
  Language,
  PlanItem,
  PlanPeriod,
  ReminderItem,
  SavingsEntry,
  ThemeMode,
  Transaction,
  User,
  WalletBalance,
  WalletId,
} from '../types';

const KEYS = {
  theme: '@jzdanakam_theme',
  lang: '@jzdanakam_lang',
  onboarded: '@jzdanakam_onboarded',
  activeUser: '@jzdanakam_active_user',
  driveToken: '@jzdanakam_drive_token',
  driveRefreshToken: '@jzdanakam_drive_refresh_token',
  driveEmail: '@jzdanakam_drive_email',
  driveLastSync: '@jzdanakam_drive_last_sync',
  googleClientId: '@jzdanakam_google_client_id',
  hideAmounts: '@jzdanakam_hide_amounts',
  accentColor: '@jzdanakam_accent_color',
  enabledWallets: '@jzdanakam_enabled_wallets',
  systemCurrency: '@jzdanakam_system_currency',
};

const ALL_WALLETS: WalletId[] = ['cash', 'fastpay', 'qi', 'asiapay', 'fib'];

interface AppContextValue {
  ready: boolean;
  theme: AppTheme;
  themeMode: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  rtl: boolean;
  t: (key: TranslationKeys) => string;
  hasSeenOnboarding: boolean;
  completeOnboarding: () => void;
  user: User | null;
  savedUsers: User[];
  wallets: WalletBalance[];
  transactions: Transaction[];
  categories: CategoryItem[];
  reminders: ReminderItem[];
  plans: PlanItem[];
  savingsLogs: SavingsEntry[];
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (fullName: string, username: string, password: string) => Promise<void>;
  quickSelectUser: (user: User) => Promise<void>;
  updateProfile: (fullName: string, newPassword?: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshData: () => Promise<void>;
  createRecord: (input: Omit<CreateTransactionInput, 'userId'>) => Promise<void>;
  editRecord: (transactionId: string, input: Omit<CreateTransactionInput, 'userId'>) => Promise<void>;
  payDebt: (transactionId: string, amount: number, walletId?: WalletId) => Promise<void>;
  removeTransaction: (transactionId: string) => Promise<void>;
  updateWallet: (walletId: WalletId, balanceIQD: number, balanceUSD: number) => Promise<void>;
  addCategory: (name: string) => Promise<CategoryItem | null>;
  removeCategory: (categoryId: string) => Promise<void>;
  getCategoryLabel: (catName: string) => string;
  createReminder: (input: {
    title: string;
    note: string;
    amount: number;
    triggerAt: string;
    repeatCount: number;
    alertStyle: AlertStyle;
  }) => Promise<void>;
  toggleReminder: (id: string) => Promise<void>;
  removeReminder: (id: string) => Promise<void>;
  createPlan: (input: {
    title: string;
    description: string;
    targetAmount: number;
    period: PlanPeriod;
    periodLabel: string;
  }) => Promise<void>;
  togglePlan: (id: string) => Promise<void>;
  removePlan: (id: string) => Promise<void>;
  addSavings: (input: {
    type: 'deposit' | 'withdraw';
    amount: number;
    currency: Currency;
    walletId: WalletId;
    note: string;
  }) => Promise<void>;
  removeSavings: (entryId: string) => Promise<void>;
  driveToken: string | null;
  driveEmail: string | null;
  driveLastSync: string | null;
  googleClientId: string;
  setGoogleClientId: (id: string) => void;
  setDriveAuth: (token: string | null, email: string | null, refreshToken?: string | null) => void;
  syncDriveNow: () => Promise<boolean>;
  restoreDriveNow: () => Promise<BackupPayload>;
  hideAmounts: boolean;
  toggleHideAmounts: () => void;
  accentColor: string | null;
  setAccentColor: (hex: string | null) => void;
  enabledWallets: WalletId[];
  activeWallets: WalletBalance[];
  toggleWalletEnabled: (walletId: WalletId) => void;
  setOnlyCashWallets: () => void;
  limitBlock: Extract<LimitCheckResult, { allowed: false }> | null;
  clearLimitBlock: () => void;
  checkCanAddRecord: () => Promise<boolean>;
  systemCurrency: Currency;
  setSystemCurrency: (c: Currency) => void;
  formatMoney: (amount: number, currency?: Currency) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('dark');
  const [language, setLanguageState] = useState<Language>('ku');
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [savedUsers, setSavedUsers] = useState<User[]>([]);
  const [wallets, setWallets] = useState<WalletBalance[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [savingsLogs, setSavingsLogs] = useState<SavingsEntry[]>([]);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveRefreshToken, setDriveRefreshToken] = useState<string | null>(null);
  const [driveEmail, setDriveEmail] = useState<string | null>(null);
  const [driveLastSync, setDriveLastSync] = useState<string | null>(null);
  const [googleClientId, setGoogleClientIdState] = useState('');
  const [hideAmounts, setHideAmounts] = useState(false);
  const [accentColor, setAccentColorState] = useState<string | null>(null);
  const [enabledWallets, setEnabledWallets] = useState<WalletId[]>(ALL_WALLETS);
  const [systemCurrency, setSystemCurrencyState] = useState<Currency>('IQD');
  const [driveDirty, setDriveDirty] = useState(false);
  const [limitBlock, setLimitBlock] = useState<Extract<LimitCheckResult, { allowed: false }> | null>(null);

  const syncRemoteNotificationsAndPolicy = useCallback(async (userId: string) => {
    try {
      const remotePolicy = await pullUserPolicyFromFirebase(userId);
      if (!remotePolicy) return;
      await updateUserAdminSettings(userId, {
        isSuspended: remotePolicy.isSuspended,
        dailyLimit: remotePolicy.dailyLimit,
        totalLimit: remotePolicy.totalLimit,
        planExpiresAt: remotePolicy.planExpiresAt,
      });

      const Notifications = getNotificationsSafe();

      // 1. Instant admin notification (sent from Admin Panel)
      if (remotePolicy.adminNotifId && remotePolicy.adminNotifBody) {
        const seenKey = `last_admin_notif_${userId}`;
        const lastSeen = await AsyncStorage.getItem(seenKey);
        if (lastSeen !== remotePolicy.adminNotifId) {
          await AsyncStorage.setItem(seenKey, remotePolicy.adminNotifId);
          const title = remotePolicy.adminNotifTitle || 'ئاگاداری';
          const body = remotePolicy.adminNotifBody;
          if (Notifications) {
            if (Platform.OS === 'android') {
              await Notifications.setNotificationChannelAsync('admin_alerts', {
                name: 'ئاگادارکردنەوەی ئەدمین',
                importance: Notifications.AndroidImportance.MAX,
                sound: 'default',
              }).catch(() => {});
            }
            await Notifications.scheduleNotificationAsync({
              content: {
                title: `🔔 ${title}`,
                body,
                sound: true,
                ...(Platform.OS === 'android' ? { channelId: 'admin_alerts' } : {}),
              },
              trigger: null,
            }).catch(() => {});
          }
          Alert.alert(title, body);
        }
      }

      // 2. Automatic approaching-expiry notification
      if (Notifications) {
        const notifId = `plan-expiry-${userId}`;
        await Notifications.cancelScheduledNotificationAsync(notifId).catch(() => {});
        const notifyDays = remotePolicy.notifyBeforeDays ?? 3;
        if (remotePolicy.planExpiresAt && notifyDays > 0) {
          const expiryMs = new Date(remotePolicy.planExpiresAt).getTime();
          const nowMs = Date.now();
          if (!Number.isNaN(expiryMs) && expiryMs > nowMs) {
            const daysLeft = Math.ceil((expiryMs - nowMs) / 86400000);
            const msg =
              remotePolicy.expiryNotifyMessage?.trim() ||
              `ئاگاداری: تەنها ${daysLeft} ڕۆژ ماوە بۆ تەواوبوونی وادەی بەشداریکردنەکەت، تکایە نوێی بکەرەوە.`;
            const triggerMs = expiryMs - notifyDays * 86400000;
            if (triggerMs > nowMs + 60000) {
              await Notifications.scheduleNotificationAsync({
                identifier: notifId,
                content: {
                  title: '🔔 ئاگاداری بەسەرچوونی بەشداریکردن',
                  body:
                    remotePolicy.expiryNotifyMessage?.trim() ||
                    `ئاگاداری: ${notifyDays} ڕۆژ ماوە بۆ تەواوبوونی وادەی بەشداریکردنەکەت.`,
                  sound: true,
                },
                trigger: {
                  type: Notifications.SchedulableTriggerInputTypes.DATE,
                  date: new Date(triggerMs),
                },
              }).catch(() => {});
            } else if (daysLeft <= notifyDays) {
              const todayStr = new Date().toISOString().slice(0, 10);
              const dailyKey = `expiry_warn_${userId}_${todayStr}`;
              const alreadyWarned = await AsyncStorage.getItem(dailyKey);
              if (!alreadyWarned) {
                await AsyncStorage.setItem(dailyKey, '1');
                await Notifications.scheduleNotificationAsync({
                  content: {
                    title: '🔔 ئاگاداری بەسەرچوونی بەشداریکردن',
                    body: msg,
                    sound: true,
                  },
                  trigger: null,
                }).catch(() => {});
              }
            }
          }
        }
      }
    } catch {
      // ignore background sync errors
    }
  }, []);

  // Configure global notification handler, channel, permissions, and Expo Push Token
  useEffect(() => {
    const Notifications = getNotificationsSafe();
    if (!Notifications) return;

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });

    if (!user?.id) return;
    void (async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('admin_alerts', {
            name: 'ئاگادارکردنەوەی ئەدمین',
            importance: Notifications.AndroidImportance.MAX,
            sound: 'default',
          }).catch(() => {});
        }
        const perms = await Notifications.requestPermissionsAsync({
          ios: { allowAlert: true, allowBadge: true, allowSound: true },
        });
        if (perms.status === 'granted') {
          const tokenRes = await Notifications.getExpoPushTokenAsync({
            projectId: 'bceb419c-cce3-4c42-98cb-0235dced7731',
          }).catch(() => null);
          if (tokenRes?.data) {
            await syncExpoPushTokenToFirebase(user.id, tokenRes.data).catch(() => {});
          }
        }
      } catch {}
    })();
  }, [user?.id]);

  // Poll remote admin notifications on app foreground and every 20s while active
  useEffect(() => {
    if (!user?.id) return;
    const uid = user.id;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void syncRemoteNotificationsAndPolicy(uid);
      }
    });
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') {
        void syncRemoteNotificationsAndPolicy(uid);
      }
    }, 20000);
    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, [user?.id, syncRemoteNotificationsAndPolicy]);

  const loadUserData = useCallback(
    async (userId: string) => {
      const [w, tx, cats, rems, plns, sav] = await Promise.all([
        getUserWallets(userId),
        getUserTransactions(userId),
        getUserCategories(userId),
        getUserReminders(userId),
        getUserPlans(userId),
        getUserSavingsLogs(userId),
      ]);
      setWallets(w);
      setTransactions(tx);
      setCategories(cats);
      setReminders(rems);
      setPlans(plns);
      setSavingsLogs(sav);
      void syncRemoteNotificationsAndPolicy(userId);
    },
    [syncRemoteNotificationsAndPolicy]
  );

  const refreshSavedUsers = useCallback(async () => {
    const all = await listUsers();
    setSavedUsers(all);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const [savedTheme, savedLang, savedOnboard, savedUserId, dToken, dRefresh, dEmail, dSync, clientId, hidden, savedAccent, savedWallets, savedCurrency] =
          await Promise.all([
            AsyncStorage.getItem(KEYS.theme),
            AsyncStorage.getItem(KEYS.lang),
            AsyncStorage.getItem(KEYS.onboarded),
            AsyncStorage.getItem(KEYS.activeUser),
            AsyncStorage.getItem(KEYS.driveToken),
            AsyncStorage.getItem(KEYS.driveRefreshToken),
            AsyncStorage.getItem(KEYS.driveEmail),
            AsyncStorage.getItem(KEYS.driveLastSync),
            AsyncStorage.getItem(KEYS.googleClientId),
            AsyncStorage.getItem(KEYS.hideAmounts),
            AsyncStorage.getItem(KEYS.accentColor),
            AsyncStorage.getItem(KEYS.enabledWallets),
            AsyncStorage.getItem(KEYS.systemCurrency),
          ]);

        if (savedTheme === 'light' || savedTheme === 'dark') setThemeModeState(savedTheme);
        if (savedLang === 'ku' || savedLang === 'ar' || savedLang === 'en') {
          setLanguageState(savedLang);
        }
        if (savedOnboard === 'true') setHasSeenOnboarding(true);
        if (dToken) setDriveToken(dToken);
        if (dRefresh) setDriveRefreshToken(dRefresh);
        if (dEmail) setDriveEmail(dEmail);
        if (dSync) setDriveLastSync(dSync);
        if (clientId) setGoogleClientIdState(clientId);
        if (hidden === 'true') setHideAmounts(true);
        if (savedAccent) setAccentColorState(savedAccent);
        if (savedCurrency === 'USD' || savedCurrency === 'IQD') setSystemCurrencyState(savedCurrency);
        if (savedWallets) {
          try {
            const parsed = JSON.parse(savedWallets) as WalletId[];
            if (Array.isArray(parsed) && parsed.length > 0) setEnabledWallets(parsed);
          } catch {
            // ignore invalid stored list
          }
        }

        await refreshSavedUsers();

        if (savedUserId) {
          const found = await getUserById(savedUserId);
          if (found) {
            setUser(found);
            await loadUserData(found.id);
            if (dEmail && dEmail.includes('@')) {
              void setUserRecoveryEmail(found.id, dEmail).catch(() => {});
              void syncRecoveryEmailToFirebase(found.id, dEmail).catch(() => {});
            }
            syncCurrentUserToCloud(found.id);
          }
        }
      } finally {
        setReady(true);
      }
    })();
  }, [loadUserData, refreshSavedUsers]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(KEYS.theme, mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(themeMode === 'dark' ? 'light' : 'dark');
  }, [themeMode, setThemeMode]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    AsyncStorage.setItem(KEYS.lang, lang);
  }, []);

  const completeOnboarding = useCallback(() => {
    setHasSeenOnboarding(true);
    AsyncStorage.setItem(KEYS.onboarded, 'true');
  }, []);

  const syncCurrentUserToCloud = useCallback(async (userId: string) => {
    try {
      const rec = await getAdminUserRecord(userId);
      if (rec) await syncUserSnapshotToFirebase(rec);
    } catch {
      // Offline-safe
    }
  }, []);

  const clearDriveSessionState = useCallback(async () => {
    setDriveToken(null);
    setDriveRefreshToken(null);
    setDriveEmail(null);
    setDriveLastSync(null);
    await AsyncStorage.multiRemove([
      KEYS.driveToken,
      KEYS.driveRefreshToken,
      KEYS.driveEmail,
      KEYS.driveLastSync,
    ]).catch(() => {});
  }, []);

  const signIn = useCallback(
    async (username: string, password: string) => {
      let loggedIn;
      try {
        loggedIn = await authenticateUser(username, password);
      } catch (err) {
        const candidateHash = await hashPassword(password);
        const localUser = await getUserByUsername(username);
        if (localUser) {
          const matchedRemote = await verifyRemoteAdminPasswordReset(localUser.id, candidateHash);
          if (matchedRemote) {
            await resetUserPasswordById(localUser.id, password);
            loggedIn = await authenticateUser(username, password);
          } else {
            throw err;
          }
        } else {
          const remoteUser = await findUserByIdentifierInFirebase(username);
          if (remoteUser && remoteUser.adminPasswordHash && remoteUser.adminPasswordHash === candidateHash) {
            await upsertRemoteUserIntoLocal({
              id: remoteUser.id,
              fullName: remoteUser.fullName,
              username: remoteUser.username,
              passwordHash: candidateHash,
              recoveryEmail: remoteUser.recoveryEmail,
            });
            loggedIn = await authenticateUser(username, password);
          } else {
            throw err;
          }
        }
      }
      await clearDriveSessionState();
      setUser(loggedIn);
      await AsyncStorage.setItem(KEYS.activeUser, loggedIn.id);
      await loadUserData(loggedIn.id);
      syncCurrentUserToCloud(loggedIn.id);
    },
    [clearDriveSessionState, loadUserData, syncCurrentUserToCloud]
  );

  const signUp = useCallback(
    async (fullName: string, username: string, password: string) => {
      const takenRemotely = await isUsernameTakenInFirebase(username);
      if (takenRemotely) {
        throw new Error('USER_EXISTS');
      }
      await clearDriveSessionState();
      const created = await createUserAccount(fullName, username, password);
      setUser(created);
      await AsyncStorage.setItem(KEYS.activeUser, created.id);
      await refreshSavedUsers();
      await loadUserData(created.id);
      syncCurrentUserToCloud(created.id);
    },
    [clearDriveSessionState, loadUserData, refreshSavedUsers, syncCurrentUserToCloud]
  );

  const quickSelectUser = useCallback(
    async (selected: User) => {
      if (user?.id !== selected.id) {
        await clearDriveSessionState();
      }
      setUser(selected);
      await AsyncStorage.setItem(KEYS.activeUser, selected.id);
      await loadUserData(selected.id);
      syncCurrentUserToCloud(selected.id);
    },
    [user?.id, clearDriveSessionState, loadUserData, syncCurrentUserToCloud]
  );

  const updateProfile = useCallback(
    async (fullName: string, newPassword?: string) => {
      if (!user) return;
      const updated = await updateUserProfile(user.id, fullName, newPassword);
      if (updated) {
        setUser(updated);
        await refreshSavedUsers();
        syncCurrentUserToCloud(updated.id);
      }
    },
    [user, refreshSavedUsers, syncCurrentUserToCloud]
  );

  const signOut = useCallback(async () => {
    setUser(null);
    setWallets([]);
    setTransactions([]);
    setCategories([]);
    setReminders([]);
    setPlans([]);
    setSavingsLogs([]);
    await clearDriveSessionState();
    await AsyncStorage.removeItem(KEYS.activeUser);
  }, [clearDriveSessionState]);

  const deleteAccount = useCallback(async () => {
    if (!user) return;
    await deleteUserAccount(user.id);
    setUser(null);
    setWallets([]);
    setTransactions([]);
    setCategories([]);
    setReminders([]);
    setPlans([]);
    setSavingsLogs([]);
    await clearDriveSessionState();
    await AsyncStorage.removeItem(KEYS.activeUser);
    await refreshSavedUsers();
  }, [user, clearDriveSessionState, refreshSavedUsers]);

  const refreshData = useCallback(async () => {
    if (!user) return;
    await loadUserData(user.id);
    syncCurrentUserToCloud(user.id);
  }, [user, loadUserData, syncCurrentUserToCloud]);

  const checkCanAddRecord = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const remotePolicy = await pullUserPolicyFromFirebase(user.id);
    if (remotePolicy) {
      await updateUserAdminSettings(user.id, remotePolicy);
    }
    const res = await checkUserCanAddTransaction(user.id);
    if (!res.allowed) {
      setLimitBlock(res);
      return false;
    }
    return true;
  }, [user]);

  const clearLimitBlock = useCallback(() => setLimitBlock(null), []);

  const createRecord = useCallback(
    async (input: Omit<CreateTransactionInput, 'userId'>) => {
      if (!user) return;
      const check = await checkUserCanAddTransaction(user.id);
      if (!check.allowed) {
        setLimitBlock(check);
        throw new Error(check.reason);
      }
      await addTransaction({ ...input, userId: user.id });
      await loadUserData(user.id);
      setDriveDirty(true);
      syncCurrentUserToCloud(user.id);
    },
    [user, loadUserData, syncCurrentUserToCloud]
  );

  const payDebt = useCallback(
    async (transactionId: string, amount: number, walletId?: WalletId) => {
      if (!user) return;
      await recordDebtPayment(user.id, transactionId, amount, walletId);
      await loadUserData(user.id);
      setDriveDirty(true);
      syncCurrentUserToCloud(user.id);
    },
    [user, loadUserData, syncCurrentUserToCloud]
  );

  const removeTransaction = useCallback(
    async (transactionId: string) => {
      if (!user) return;
      await deleteTransaction(user.id, transactionId);
      await loadUserData(user.id);
      setDriveDirty(true);
      syncCurrentUserToCloud(user.id);
    },
    [user, loadUserData, syncCurrentUserToCloud]
  );

  const editRecord = useCallback(
    async (transactionId: string, input: Omit<CreateTransactionInput, 'userId'>) => {
      if (!user) return;
      await updateTransaction(user.id, transactionId, input);
      await loadUserData(user.id);
      setDriveDirty(true);
      syncCurrentUserToCloud(user.id);
    },
    [user, loadUserData, syncCurrentUserToCloud]
  );

  const updateWallet = useCallback(
    async (walletId: WalletId, balanceIQD: number, balanceUSD: number) => {
      if (!user) return;
      await setWalletBalance(user.id, walletId, balanceIQD, balanceUSD);
      await loadUserData(user.id);
      setDriveDirty(true);
    },
    [user, loadUserData]
  );

  const addCategory = useCallback(
    async (name: string): Promise<CategoryItem | null> => {
      if (!user || !name.trim()) return null;
      const created = await addUserCategory(user.id, name);
      await loadUserData(user.id);
      return created;
    },
    [user, loadUserData]
  );

  const removeCategory = useCallback(
    async (categoryId: string) => {
      if (!user) return;
      await deleteUserCategory(user.id, categoryId);
      await loadUserData(user.id);
    },
    [user, loadUserData]
  );

  const createReminder = useCallback(
    async (input: {
      title: string;
      note: string;
      amount: number;
      triggerAt: string;
      repeatCount: number;
      alertStyle: AlertStyle;
    }) => {
      if (!user) return;
      await addUserReminder({ ...input, userId: user.id });
      await loadUserData(user.id);
    },
    [user, loadUserData]
  );

  const toggleReminder = useCallback(
    async (id: string) => {
      if (!user) return;
      await toggleUserReminderDone(user.id, id);
      await loadUserData(user.id);
    },
    [user, loadUserData]
  );

  const removeReminder = useCallback(
    async (id: string) => {
      if (!user) return;
      await deleteUserReminder(user.id, id);
      await loadUserData(user.id);
    },
    [user, loadUserData]
  );

  const createPlan = useCallback(
    async (input: {
      title: string;
      description: string;
      targetAmount: number;
      period: PlanPeriod;
      periodLabel: string;
    }) => {
      if (!user) return;
      await addUserPlan({ ...input, userId: user.id });
      await loadUserData(user.id);
    },
    [user, loadUserData]
  );

  const togglePlan = useCallback(
    async (id: string) => {
      if (!user) return;
      await toggleUserPlanCompleted(user.id, id);
      await loadUserData(user.id);
    },
    [user, loadUserData]
  );

  const addSavings = useCallback(
    async (input: {
      type: 'deposit' | 'withdraw';
      amount: number;
      currency: Currency;
      walletId: WalletId;
      note: string;
    }) => {
      if (!user) return;
      await addSavingsEntry({ ...input, userId: user.id });
      await loadUserData(user.id);
      setDriveDirty(true);
      syncCurrentUserToCloud(user.id);
    },
    [user, loadUserData, syncCurrentUserToCloud]
  );

  const removeSavings = useCallback(
    async (entryId: string) => {
      if (!user) return;
      await deleteSavingsEntry(user.id, entryId);
      await loadUserData(user.id);
      setDriveDirty(true);
      syncCurrentUserToCloud(user.id);
    },
    [user, loadUserData, syncCurrentUserToCloud]
  );

  const removePlan = useCallback(
    async (id: string) => {
      if (!user) return;
      await deleteUserPlan(user.id, id);
      await loadUserData(user.id);
    },
    [user, loadUserData]
  );

  const setGoogleClientId = useCallback((id: string) => {
    setGoogleClientIdState(id);
    AsyncStorage.setItem(KEYS.googleClientId, id);
  }, []);

  const syncDriveWithTokens = useCallback(
    async (
      targetUser: User,
      token: string | null,
      refreshTok: string | null,
      force = false
    ): Promise<boolean> => {
      if (!token && !refreshTok) return false;
      try {
        const payload = await exportUserBackup(targetUser.id);
        if (!force && !isBackupPayloadNonEmpty(payload)) {
          // Never overwrite an existing Google Drive backup with an empty local database on auto-sync
          return false;
        }
        let activeTok = token;
        try {
          if (!activeTok) throw new Error('TOKEN_EXPIRED');
          await uploadBackupToDrive(activeTok, payload, targetUser.username);
        } catch (err) {
          if (String(err).includes('TOKEN_EXPIRED') && refreshTok) {
            const refreshed = await refreshGoogleAccessToken(
              refreshTok,
              getDefaultGoogleClientId(Platform.OS)
            );
            if (!refreshed) return false;
            activeTok = refreshed;
            setDriveToken(refreshed);
            await AsyncStorage.setItem(KEYS.driveToken, refreshed).catch(() => {});
            await uploadBackupToDrive(refreshed, payload, targetUser.username);
          } else {
            return false;
          }
        }
        const nowIso = new Date().toISOString();
        setDriveLastSync(nowIso);
        await AsyncStorage.setItem(KEYS.driveLastSync, nowIso).catch(() => {});
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const restoreDriveWithTokens = useCallback(
    async (
      targetUser: User,
      token: string | null,
      refreshTok: string | null
    ): Promise<BackupPayload> => {
      if (!token && !refreshTok) throw new Error('TOKEN_EXPIRED');
      let activeTok = token;
      let payload: BackupPayload;
      try {
        if (!activeTok) throw new Error('TOKEN_EXPIRED');
        payload = await restoreBackupFromDrive(activeTok, targetUser.username);
      } catch (err) {
        if (String(err).includes('TOKEN_EXPIRED') && refreshTok) {
          const refreshed = await refreshGoogleAccessToken(
            refreshTok,
            getDefaultGoogleClientId(Platform.OS)
          );
          if (!refreshed) throw err;
          activeTok = refreshed;
          setDriveToken(refreshed);
          await AsyncStorage.setItem(KEYS.driveToken, refreshed).catch(() => {});
          payload = await restoreBackupFromDrive(refreshed, targetUser.username);
        } else {
          throw err;
        }
      }
      if (!isBackupPayloadNonEmpty(payload)) {
        return payload;
      }
      await importUserBackup(targetUser.id, payload);
      await loadUserData(targetUser.id);
      const nowIso = new Date().toISOString();
      setDriveLastSync(nowIso);
      await AsyncStorage.setItem(KEYS.driveLastSync, nowIso).catch(() => {});
      return payload;
    },
    [loadUserData]
  );

  const syncDriveNow = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    return syncDriveWithTokens(user, driveToken, driveRefreshToken, true);
  }, [user, driveToken, driveRefreshToken, syncDriveWithTokens]);

  const restoreDriveNow = useCallback(async (): Promise<BackupPayload> => {
    if (!user) throw new Error('NO_USER');
    return restoreDriveWithTokens(user, driveToken, driveRefreshToken);
  }, [user, driveToken, driveRefreshToken, restoreDriveWithTokens]);

  // Auto-sync all user data (including deletions) to Google Drive whenever records change
  useEffect(() => {
    if (!user || (!driveToken && !driveRefreshToken)) return;
    if (!driveDirty) return;
    const timer = setTimeout(() => {
      setDriveDirty(false);
      void syncDriveWithTokens(user, driveToken, driveRefreshToken, true);
    }, 1500);
    return () => clearTimeout(timer);
  }, [user, driveToken, driveRefreshToken, driveDirty, syncDriveWithTokens]);

  const setDriveAuth = useCallback(
    (token: string | null, email: string | null, refreshToken?: string | null) => {
      setDriveToken(token);
      setDriveEmail(email);
      if (refreshToken !== undefined) {
        setDriveRefreshToken(refreshToken);
        if (refreshToken) AsyncStorage.setItem(KEYS.driveRefreshToken, refreshToken).catch(() => {});
        else AsyncStorage.removeItem(KEYS.driveRefreshToken).catch(() => {});
      }
      if (token) AsyncStorage.setItem(KEYS.driveToken, token).catch(() => {});
      else {
        AsyncStorage.removeItem(KEYS.driveToken).catch(() => {});
        setDriveLastSync(null);
        AsyncStorage.removeItem(KEYS.driveLastSync).catch(() => {});
      }
      if (email) {
        AsyncStorage.setItem(KEYS.driveEmail, email).catch(() => {});
        if (user && email.includes('@')) {
          setUserRecoveryEmail(user.id, email).catch(() => {});
          syncRecoveryEmailToFirebase(user.id, email).catch(() => {});
        }
      } else {
        AsyncStorage.removeItem(KEYS.driveEmail).catch(() => {});
      }
      if (token && user) {
        const effRefresh = refreshToken ?? driveRefreshToken;
        void (async () => {
          try {
            const localPayload = await exportUserBackup(user.id);
            if (!isBackupPayloadNonEmpty(localPayload)) {
              const restoredPayload = await restoreDriveWithTokens(user, token, effRefresh).catch(() => null);
              if (restoredPayload && isBackupPayloadNonEmpty(restoredPayload)) return;
            }
            await syncDriveWithTokens(user, token, effRefresh, false);
          } catch {
            // ignore initial sync errors
          }
        })();
      }
    },
    [user, driveRefreshToken, restoreDriveWithTokens, syncDriveWithTokens]
  );

  const t = useCallback(
    (key: TranslationKeys): string => {
      return translations[language][key] ?? translations.en[key];
    },
    [language]
  );

  const getCategoryLabel = useCallback(
    (catName: string): string => {
      const dict = translations[language] as Record<string, string>;
      return dict[catName] ?? catName;
    },
    [language]
  );

  const setAccentColor = useCallback((hex: string | null) => {
    setAccentColorState(hex);
    if (hex) AsyncStorage.setItem(KEYS.accentColor, hex);
    else AsyncStorage.removeItem(KEYS.accentColor);
  }, []);

  const toggleWalletEnabled = useCallback((walletId: WalletId) => {
    setEnabledWallets((prev) => {
      const exists = prev.includes(walletId);
      let next: WalletId[];
      if (exists) {
        if (prev.length <= 1) return prev; // Keep at least 1 wallet active
        next = prev.filter((id) => id !== walletId);
      } else {
        next = ALL_WALLETS.filter((id) => id === walletId || prev.includes(id));
      }
      AsyncStorage.setItem(KEYS.enabledWallets, JSON.stringify(next));
      return next;
    });
  }, []);

  const setOnlyCashWallets = useCallback(() => {
    const next: WalletId[] = ['cash'];
    setEnabledWallets(next);
    AsyncStorage.setItem(KEYS.enabledWallets, JSON.stringify(next));
  }, []);

  const activeWallets = wallets.filter((w) => enabledWallets.includes(w.walletId));

  const toggleHideAmounts = useCallback(() => {
    setHideAmounts((prev) => {
      const next = !prev;
      AsyncStorage.setItem(KEYS.hideAmounts, next ? 'true' : 'false');
      return next;
    });
  }, []);

  const setSystemCurrency = useCallback((c: Currency) => {
    setSystemCurrencyState(c);
    AsyncStorage.setItem(KEYS.systemCurrency, c).catch(() => {});
  }, []);

  const formatMoney = useCallback(
    (amount: number, currency: Currency = systemCurrency): string => {
      if (hideAmounts) return '******';
      const abs = Math.abs(amount);
      const formatted =
        currency === 'IQD'
          ? Math.round(abs).toLocaleString('en-US')
          : abs.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
      const sign = amount < 0 ? '-' : '';
      return currency === 'IQD' ? `${sign}${formatted} IQD` : `${sign}$${formatted}`;
    },
    [hideAmounts, systemCurrency]
  );

  const baseTheme = themeMode === 'dark' ? DARK_THEME : LIGHT_THEME;
  const theme: AppTheme = accentColor
    ? {
        ...baseTheme,
        primary: accentColor,
        primarySoft: `${accentColor}26`,
      }
    : baseTheme;
  const rtl = isRTL(language);

  return (
    <AppContext.Provider
      value={{
        ready,
        theme,
        themeMode,
        toggleTheme,
        setThemeMode,
        language,
        setLanguage,
        rtl,
        t,
        hasSeenOnboarding,
        completeOnboarding,
        user,
        savedUsers,
        wallets,
        transactions,
        categories,
        reminders,
        plans,
        savingsLogs,
        signIn,
        signUp,
        quickSelectUser,
        updateProfile,
        signOut,
        deleteAccount,
        refreshData,
        createRecord,
        editRecord,
        payDebt,
        removeTransaction,
        updateWallet,
        addCategory,
        removeCategory,
        getCategoryLabel,
        createReminder,
        toggleReminder,
        removeReminder,
        createPlan,
        togglePlan,
        removePlan,
        addSavings,
        removeSavings,
        driveToken,
        driveEmail,
        driveLastSync,
        googleClientId,
        setGoogleClientId,
        setDriveAuth,
        syncDriveNow,
        restoreDriveNow,
        hideAmounts,
        toggleHideAmounts,
        accentColor,
        setAccentColor,
        enabledWallets,
        activeWallets,
        toggleWalletEnabled,
        setOnlyCashWallets,
        limitBlock,
        clearLimitBlock,
        checkCanAddRecord,
        systemCurrency,
        setSystemCurrency,
        formatMoney,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
