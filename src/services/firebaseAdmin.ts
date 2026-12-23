import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SurveyQuestion } from '../data/onboardingSurvey';
import { AdminUserRecord, GlobalAdminPolicy, Language, WalletBalance } from '../types';

const FIREBASE_CFG_KEY = '@jzdanakam_firebase_cfg';
const GLOBAL_POLICY_KEY = '@jzdanakam_global_policy';
const ADMIN_CREDS_KEY = '@jzdanakam_admin_creds';

export interface FirebaseConfig {
  projectId: string;
  apiKey: string;
}

export const DEFAULT_ADMIN_EMAIL = 'admin@bexdery.com';
export const DEFAULT_ADMIN_PASS = 'Bexdery@2026';

export const DEFAULT_FIREBASE_CONFIG: FirebaseConfig = {
  projectId: 'jzdanakam-app-2026',
  apiKey: 'AIzaSyDUvQ1pYeCXliRV0yDDciirN81TqDyypms',
};

export async function getFirebaseConfig(): Promise<FirebaseConfig> {
  const raw = await AsyncStorage.getItem(FIREBASE_CFG_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as FirebaseConfig;
      if (parsed.projectId && parsed.apiKey) return parsed;
    } catch {
      // ignore
    }
  }
  return DEFAULT_FIREBASE_CONFIG;
}

export async function saveFirebaseConfig(cfg: FirebaseConfig): Promise<void> {
  await AsyncStorage.setItem(FIREBASE_CFG_KEY, JSON.stringify(cfg));
}

export async function getGlobalAdminPolicy(): Promise<GlobalAdminPolicy> {
  const raw = await AsyncStorage.getItem(GLOBAL_POLICY_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as GlobalAdminPolicy;
    } catch {
      // ignore
    }
  }
  return { defaultDailyLimit: -1, defaultTotalLimit: -1 };
}

export async function saveGlobalAdminPolicy(policy: GlobalAdminPolicy): Promise<void> {
  await AsyncStorage.setItem(GLOBAL_POLICY_KEY, JSON.stringify(policy));
  const cfg = await getFirebaseConfig();
  if (cfg.projectId && cfg.apiKey) {
    await firestoreUpsertDoc(cfg, 'admin_config/global_policy', {
      defaultDailyLimit: policy.defaultDailyLimit,
      defaultTotalLimit: policy.defaultTotalLimit,
      updatedAt: new Date().toISOString(),
    }).catch(() => {});
  }
}

export async function verifyAdminCredentials(email: string, password: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const cfg = await getFirebaseConfig();

  // If Firebase Web API Key is configured, verify against Firebase Auth REST API first
  if (cfg.apiKey) {
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${cfg.apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            password,
            returnSecureToken: true,
          }),
        }
      );
      if (res.ok) return true;
    } catch {
      // fall through to local admin check
    }
  }

  const savedRaw = await AsyncStorage.getItem(ADMIN_CREDS_KEY);
  if (savedRaw) {
    try {
      const saved = JSON.parse(savedRaw) as { email: string; password: string };
      return saved.email.toLowerCase() === cleanEmail && saved.password === password;
    } catch {
      // ignore
    }
  }
  return cleanEmail === DEFAULT_ADMIN_EMAIL && password === DEFAULT_ADMIN_PASS;
}

function toFirestoreFields(obj: Record<string, unknown>): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === null || v === undefined) {
      fields[k] = { nullValue: null };
    } else if (typeof v === 'boolean') {
      fields[k] = { booleanValue: v };
    } else if (typeof v === 'number') {
      fields[k] = Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    } else if (typeof v === 'string') {
      fields[k] = { stringValue: v };
    } else {
      fields[k] = { stringValue: JSON.stringify(v) };
    }
  }
  return fields;
}

async function firestoreUpsertDoc(
  cfg: FirebaseConfig,
  docPath: string,
  data: Record<string, unknown>
): Promise<void> {
  if (!cfg.projectId || !cfg.apiKey) return;
  const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/${docPath}?key=${cfg.apiKey}`;
  await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFirestoreFields(data) }),
  });
}

export async function syncUserSnapshotToFirebase(record: AdminUserRecord): Promise<void> {
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return;

  const walletMap: Record<string, { iqd: number; usd: number }> = {};
  for (const w of record.wallets) {
    walletMap[w.walletId] = { iqd: w.balanceIQD, usd: w.balanceUSD };
  }

  let surveyAnswersJson = '';
  try {
    surveyAnswersJson = (await AsyncStorage.getItem('@jzdanakam_survey_answers')) || '';
  } catch {
    surveyAnswersJson = '';
  }

  await firestoreUpsertDoc(cfg, `users/${record.id}`, {
    id: record.id,
    shortId: record.shortId,
    fullName: record.fullName,
    username: record.username,
    createdAt: record.createdAt,
    lastLoginAt: record.lastLoginAt,
    isSuspended: record.isSuspended,
    dailyLimit: record.dailyLimit,
    totalLimit: record.totalLimit,
    planExpiresAt: record.planExpiresAt,
    paidAmount: record.paidAmount,
    adminNote: record.adminNote,
    isCustomOverride: record.isCustomOverride,
    todayCount: record.todayCount,
    totalCount: record.totalCount,
    totalBalanceIQD: record.totalBalanceIQD,
    incomeIQD: record.incomeIQD,
    expenseIQD: record.expenseIQD,
    walletsJson: JSON.stringify(walletMap),
    surveyAnswersJson,
    appName: 'jzdanakam',
    platform: Platform.OS,
    osVersion: String(Platform.Version ?? ''),
    syncedAt: new Date().toISOString(),
  }).catch(() => {});
}

export async function fetchFirebaseUsers(): Promise<Partial<AdminUserRecord>[]> {
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return [];
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/users?key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      documents?: Array<{ fields?: Record<string, Record<string, unknown>> }>;
    };
    if (!json.documents) return [];

    return json.documents.map((doc) => {
      const f = doc.fields ?? {};
      const str = (k: string) => (f[k]?.stringValue as string) ?? '';
      const num = (k: string) => Number(f[k]?.integerValue ?? f[k]?.doubleValue ?? 0);
      const bool = (k: string) => Boolean(f[k]?.booleanValue ?? false);
      let wallets: WalletBalance[] = [];
      try {
        const parsed = JSON.parse(str('walletsJson') || '{}') as Record<
          string,
          { iqd: number; usd: number }
        >;
        wallets = Object.entries(parsed).map(([walletId, val]) => ({
          walletId: walletId as WalletBalance['walletId'],
          balanceIQD: val.iqd ?? 0,
          balanceUSD: val.usd ?? 0,
        }));
      } catch {
        wallets = [];
      }
      return {
        id: str('id'),
        fullName: str('fullName'),
        username: str('username'),
        createdAt: str('createdAt'),
        lastLoginAt: str('lastLoginAt') || null,
        isSuspended: bool('isSuspended'),
        dailyLimit: num('dailyLimit'),
        totalLimit: num('totalLimit'),
        planExpiresAt: str('planExpiresAt') || null,
        paidAmount: num('paidAmount'),
        adminNote: str('adminNote'),
        isCustomOverride: bool('isCustomOverride'),
        todayCount: num('todayCount'),
        totalCount: num('totalCount'),
        totalBalanceIQD: num('totalBalanceIQD'),
        incomeIQD: num('incomeIQD'),
        expenseIQD: num('expenseIQD'),
        wallets,
      };
    });
  } catch {
    return [];
  }
}

export async function pullUserPolicyFromFirebase(userId: string): Promise<{
  isSuspended?: boolean;
  dailyLimit?: number;
  totalLimit?: number;
  planExpiresAt?: string | null;
  notifyBeforeDays?: number;
  expiryNotifyMessage?: string;
  adminNotifId?: string;
  adminNotifTitle?: string;
  adminNotifBody?: string;
  adminNotifAt?: string;
  adminPasswordHash?: string;
  passwordResetAt?: string;
} | null> {
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/users/${userId}?key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const doc = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    const f = doc.fields;
    if (!f) return null;
    return {
      isSuspended: Boolean(f.isSuspended?.booleanValue ?? false),
      dailyLimit: Number(f.dailyLimit?.integerValue ?? f.dailyLimit?.doubleValue ?? -1),
      totalLimit: Number(f.totalLimit?.integerValue ?? f.totalLimit?.doubleValue ?? -1),
      planExpiresAt: (f.planExpiresAt?.stringValue as string) || null,
      notifyBeforeDays:
        f.notifyBeforeDays?.integerValue !== undefined || f.notifyBeforeDays?.doubleValue !== undefined
          ? Number(f.notifyBeforeDays?.integerValue ?? f.notifyBeforeDays?.doubleValue ?? 3)
          : 3,
      expiryNotifyMessage: (f.expiryNotifyMessage?.stringValue as string) || '',
      adminNotifId: (f.adminNotifId?.stringValue as string) || '',
      adminNotifTitle: (f.adminNotifTitle?.stringValue as string) || '',
      adminNotifBody: (f.adminNotifBody?.stringValue as string) || '',
      adminNotifAt: (f.adminNotifAt?.stringValue as string) || '',
      adminPasswordHash: (f.adminPasswordHash?.stringValue as string) || '',
      passwordResetAt: (f.passwordResetAt?.stringValue as string) || '',
    };
  } catch {
    return null;
  }
}

export async function verifyRemoteAdminPasswordReset(
  userId: string,
  candidateHash: string
): Promise<boolean> {
  const policy = await pullUserPolicyFromFirebase(userId);
  return Boolean(policy?.adminPasswordHash && policy.adminPasswordHash === candidateHash);
}

export async function syncRecoveryEmailToFirebase(userId: string, email: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!userId || !clean.includes('@')) return;
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return;
  await firestoreUpsertDoc(cfg, `users/${userId}`, {
    recoveryEmail: clean,
  });
}

export async function syncPasswordHashToFirebase(userId: string, passwordHash: string): Promise<void> {
  if (!userId || !passwordHash) return;
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return;
  await firestoreUpsertDoc(cfg, `users/${userId}`, {
    adminPasswordHash: passwordHash,
    passwordResetAt: new Date().toISOString(),
  });
}

export async function syncExpoPushTokenToFirebase(userId: string, pushToken: string): Promise<void> {
  if (!userId || !pushToken) return;
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return;
  await firestoreUpsertDoc(cfg, `users/${userId}`, {
    expoPushToken: pushToken,
  });
}

export async function findUserIdByRecoveryEmailInFirebase(
  email: string
): Promise<{ id: string; username: string; fullName: string; adminPasswordHash?: string } | null> {
  const clean = email.trim().toLowerCase();
  if (!clean.includes('@')) return null;
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/users?pageSize=200&key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, { stringValue?: string }> }>;
    };
    for (const d of data.documents ?? []) {
      const recEmail = d.fields?.recoveryEmail?.stringValue?.trim().toLowerCase();
      if (recEmail && recEmail === clean) {
        const docId = d.name ? d.name.split('/').pop() || '' : '';
        const uname = d.fields?.username?.stringValue?.trim().toLowerCase() || docId;
        const fName = d.fields?.fullName?.stringValue?.trim() || uname;
        const pHash = d.fields?.adminPasswordHash?.stringValue || '';
        if (docId) return { id: docId, username: uname, fullName: fName, adminPasswordHash: pHash };
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function findUserByIdentifierInFirebase(
  identifier: string
): Promise<{ id: string; username: string; fullName: string; recoveryEmail?: string; adminPasswordHash?: string } | null> {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return null;
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/users?pageSize=200&key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, { stringValue?: string }> }>;
    };
    for (const d of data.documents ?? []) {
      const uname = d.fields?.username?.stringValue?.trim().toLowerCase() || '';
      const recEmail = d.fields?.recoveryEmail?.stringValue?.trim().toLowerCase() || '';
      if ((uname && uname === clean) || (recEmail && recEmail === clean)) {
        const docId = d.name ? d.name.split('/').pop() || '' : '';
        const fName = d.fields?.fullName?.stringValue?.trim() || uname || docId;
        const pHash = d.fields?.adminPasswordHash?.stringValue || '';
        if (docId) {
          return {
            id: docId,
            username: uname || docId,
            fullName: fName,
            recoveryEmail: recEmail || undefined,
            adminPasswordHash: pHash,
          };
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export interface TutorialVideo {
  id: string;
  title: string;
  caption: string;
  youtubeUrl: string;
  youtubeId: string;
  order: number;
  isActive: boolean;
}

export function extractYoutubeId(url: string): string {
  const m = String(url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return m ? m[1] : '';
}

export async function isUsernameTakenInFirebase(username: string): Promise<boolean> {
  const clean = username.trim().toLowerCase();
  if (!clean) return false;
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return false;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents:runQuery?key=${cfg.apiKey}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'users' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'username' },
              op: 'EQUAL',
              value: { stringValue: clean },
            },
          },
          limit: 1,
        },
      }),
    });
    if (!res.ok) return false;
    const rows = (await res.json()) as Array<{ document?: unknown }>;
    return Array.isArray(rows) && rows.some((r) => Boolean(r.document));
  } catch {
    return false;
  }
}

export async function fetchRemoteOnboardingSurvey(): Promise<Record<
  Language,
  SurveyQuestion[]
> | null> {
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/admin_config/onboarding_survey?key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const doc = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    const raw = doc.fields?.surveyJson?.stringValue as string | undefined;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<Language, SurveyQuestion[]>;
    if (parsed && Array.isArray(parsed.ku) && parsed.ku.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchTutorialVideos(): Promise<TutorialVideo[]> {
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return [];
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/tutorials?pageSize=100&key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, Record<string, unknown>> }>;
    };
    if (!json.documents) return [];
    return json.documents
      .map((doc) => {
        const f = doc.fields ?? {};
        const str = (k: string) => (f[k]?.stringValue as string) ?? '';
        const num = (k: string) => Number(f[k]?.integerValue ?? f[k]?.doubleValue ?? 0);
        const bool = (k: string) =>
          f[k]?.booleanValue !== undefined ? Boolean(f[k]?.booleanValue) : true;
        const youtubeUrl = str('youtubeUrl');
        return {
          id: str('id') || (doc.name ? doc.name.split('/').pop() ?? '' : ''),
          title: str('title'),
          caption: str('caption'),
          youtubeUrl,
          youtubeId: str('youtubeId') || extractYoutubeId(youtubeUrl),
          order: num('order') || 1,
          isActive: bool('isActive'),
        };
      })
      .filter((t) => t.isActive && (t.youtubeUrl || t.youtubeId))
      .sort((a, b) => a.order - b.order);
  } catch {
    return [];
  }
}

export async function submitUserFeedback(input: {
  type: 'help' | 'feedback';
  optionalName: string;
  message: string;
  userId?: string;
  username?: string;
  imageDataUrl?: string;
}): Promise<boolean> {
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return false;
  try {
    const id = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await firestoreUpsertDoc(cfg, `feedback/${id}`, {
      id,
      type: input.type,
      optionalName: input.optionalName.trim(),
      message: input.message.trim(),
      userId: input.userId || '',
      username: input.username || '',
      imageDataUrl: input.imageDataUrl || '',
      platform: Platform.OS,
      createdAt: new Date().toISOString(),
    });
    return true;
  } catch {
    return false;
  }
}

export type AiProvider = 'gemini' | 'claude' | 'openai';

export interface AiConfig {
  aiEnabled: boolean;
  provider: AiProvider;
  apiKey: string;
  model: string;
  defaultAiLimit: number;
  supportPhone: string;
}

export interface UserAiQuota {
  aiEnabled: boolean;
  aiLimit: number; // -1 = unlimited, 0 = inherit defaultAiLimit, >0 = custom 24h limit
  aiUsedCount: number;
  aiWindowStartAt: string | null;
}

const AI_QUOTA_KEY_PREFIX = '@jzdanakam_ai_quota_';
const DAY_MS = 24 * 60 * 60 * 1000;

function normalize24hQuota(q: UserAiQuota): UserAiQuota {
  if (!q.aiWindowStartAt) return q;
  const startMs = new Date(q.aiWindowStartAt).getTime();
  if (Number.isNaN(startMs) || Date.now() - startMs >= DAY_MS) {
    return { ...q, aiUsedCount: 0, aiWindowStartAt: null };
  }
  return q;
}

export async function fetchAiConfig(): Promise<AiConfig> {
  const fallback: AiConfig = {
    aiEnabled: false,
    provider: 'gemini',
    apiKey: '',
    model: 'auto',
    defaultAiLimit: 5,
    supportPhone: '0708229696',
  };
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return fallback;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/admin_config/ai_config?key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return fallback;
    const doc = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    const f = doc.fields;
    if (!f) return fallback;
    const str = (k: string, d = '') => (f[k]?.stringValue as string) ?? d;
    const num = (k: string, d = 0) => Number(f[k]?.integerValue ?? f[k]?.doubleValue ?? d);
    const bool = (k: string, d = false) =>
      f[k]?.booleanValue !== undefined ? Boolean(f[k]?.booleanValue) : d;
    const providerRaw = str('provider', 'gemini');
    const provider: AiProvider =
      providerRaw === 'claude' || providerRaw === 'openai' ? providerRaw : 'gemini';
    return {
      aiEnabled: bool('aiEnabled', false),
      provider,
      apiKey: str('apiKey', ''),
      model: str(
        'model',
        provider === 'claude'
          ? 'claude-3-5-sonnet-latest'
          : provider === 'openai'
          ? 'gpt-4o-mini'
          : 'auto'
      ),
      defaultAiLimit: num('defaultAiLimit', 5) || 5,
      supportPhone: str('supportPhone', '0708229696') || '0708229696',
    };
  } catch {
    return fallback;
  }
}

export async function fetchUserAiQuota(userId: string): Promise<UserAiQuota> {
  const fallback: UserAiQuota = {
    aiEnabled: true,
    aiLimit: 0,
    aiUsedCount: 0,
    aiWindowStartAt: null,
  };
  if (!userId) return fallback;

  let localQuota: UserAiQuota | null = null;
  try {
    const rawLocal = await AsyncStorage.getItem(`${AI_QUOTA_KEY_PREFIX}${userId}`);
    if (rawLocal) localQuota = normalize24hQuota(JSON.parse(rawLocal) as UserAiQuota);
  } catch {}

  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return localQuota ?? fallback;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/users/${userId}?key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return localQuota ?? fallback;
    const doc = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    const f = doc.fields;
    if (!f) return localQuota ?? fallback;

    const remoteQuota = normalize24hQuota({
      aiEnabled: f.aiEnabled?.booleanValue !== undefined ? Boolean(f.aiEnabled.booleanValue) : true,
      aiLimit: Number(f.aiLimit?.integerValue ?? f.aiLimit?.doubleValue ?? 0),
      aiUsedCount: Number(f.aiUsedCount?.integerValue ?? f.aiUsedCount?.doubleValue ?? 0),
      aiWindowStartAt: (f.aiWindowStartAt?.stringValue as string) || null,
    });

    // If admin explicitly reset remote aiUsedCount to 0 and cleared aiWindowStartAt, honor remote reset
    const merged: UserAiQuota =
      remoteQuota.aiUsedCount === 0 && !remoteQuota.aiWindowStartAt
        ? remoteQuota
        : localQuota && localQuota.aiUsedCount > remoteQuota.aiUsedCount
        ? { ...remoteQuota, aiUsedCount: localQuota.aiUsedCount, aiWindowStartAt: localQuota.aiWindowStartAt }
        : remoteQuota;

    await AsyncStorage.setItem(`${AI_QUOTA_KEY_PREFIX}${userId}`, JSON.stringify(merged)).catch(() => {});
    return merged;
  } catch {
    return localQuota ?? fallback;
  }
}

export async function incrementUserAiUsage(
  userId: string,
  nextCount: number,
  windowStartAt: string
): Promise<void> {
  if (!userId) return;
  try {
    const rawLocal = await AsyncStorage.getItem(`${AI_QUOTA_KEY_PREFIX}${userId}`);
    const prev = rawLocal ? (JSON.parse(rawLocal) as UserAiQuota) : { aiEnabled: true, aiLimit: 0, aiUsedCount: 0, aiWindowStartAt: null };
    await AsyncStorage.setItem(
      `${AI_QUOTA_KEY_PREFIX}${userId}`,
      JSON.stringify({ ...prev, aiUsedCount: nextCount, aiWindowStartAt: windowStartAt })
    );
  } catch {}

  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return;
  await firestoreUpsertDoc(cfg, `users/${userId}`, {
    aiUsedCount: nextCount,
    aiWindowStartAt: windowStartAt,
  }).catch(() => {});
}

export type AlarmSoundName = 'alarm_ring.wav' | 'alarm_chime.wav' | 'alarm_classic.wav';
const ALARM_SOUND_CACHE_KEY = '@jzdanakam_alarm_sound';

export async function fetchAlarmSoundFromFirebase(): Promise<AlarmSoundName> {
  const valid = (v: string): v is AlarmSoundName =>
    v === 'alarm_ring.wav' || v === 'alarm_chime.wav' || v === 'alarm_classic.wav';

  const cfg = await getFirebaseConfig();
  if (cfg.projectId && cfg.apiKey) {
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/admin_config/global_policy?key=${cfg.apiKey}`;
      const res = await fetch(url);
      if (res.ok) {
        const doc = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
        const s = String(doc.fields?.alarmSound?.stringValue ?? '');
        if (valid(s)) {
          await AsyncStorage.setItem(ALARM_SOUND_CACHE_KEY, s).catch(() => {});
          return s;
        }
      }
    } catch {}
  }

  const cached = await AsyncStorage.getItem(ALARM_SOUND_CACHE_KEY).catch(() => null);
  if (cached && valid(cached)) return cached;
  return 'alarm_ring.wav';
}

export interface AppUpdatePolicy {
  forceUpdateEnabled: boolean;
  forceUpdateMandatory: boolean;
  minRequiredVersion: string;
  updateMessage: string;
  iosStoreUrl: string;
  androidStoreUrl: string;
}

export async function fetchAppUpdatePolicyFromFirebase(): Promise<AppUpdatePolicy | null> {
  const cfg = await getFirebaseConfig();
  if (!cfg.projectId || !cfg.apiKey) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/admin_config/global_policy?key=${cfg.apiKey}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const doc = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
    const f = doc.fields;
    if (!f) return null;
    return {
      forceUpdateEnabled: Boolean(f.forceUpdateEnabled?.booleanValue ?? false),
      forceUpdateMandatory: Boolean(f.forceUpdateMandatory?.booleanValue ?? false),
      minRequiredVersion: ((f.minRequiredVersion?.stringValue as string) || '').trim(),
      updateMessage: ((f.updateMessage?.stringValue as string) || '').trim(),
      iosStoreUrl:
        ((f.iosStoreUrl?.stringValue as string) || '').trim() ||
        'https://apps.apple.com/app/id6849871828',
      androidStoreUrl:
        ((f.androidStoreUrl?.stringValue as string) || '').trim() ||
        'https://play.google.com/store/apps/details?id=com.jzdanakam.app',
    };
  } catch {
    return null;
  }
}
