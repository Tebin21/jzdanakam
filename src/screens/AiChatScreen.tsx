import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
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
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Image as ImageIcon,
  Menu,
  MessageCircle,
  MessageSquarePlus,
  Mic,
  PhoneCall,
  Send,
  Sparkles,
  Square,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground } from '../components/LiquidGlass';
import {
  AiConfig,
  UserAiQuota,
  fetchAiConfig,
  fetchUserAiQuota,
  incrementUserAiUsage,
} from '../services/firebaseAdmin';
import { getExpoAudioSafe, getExpoClipboardSafe } from '../services/nativeModules';
import { FONTS } from '../theme/theme';
import { Currency, Language, ThemeMode, TransactionType, WalletId } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imageUri?: string;
  isVoice?: boolean;
  actionsDone?: string[];
}

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

interface PendingImage {
  uri: string;
  base64: string;
  mimeType: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

const VALID_WALLETS: WalletId[] = ['fib', 'fastpay', 'qi', 'asiapay', 'cash'];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function defaultTriggerIso(): string {
  return new Date(Date.now() + 3600_000).toISOString();
}

function computeNext24hWindow(prevStart: string | null, prevUsed: number) {
  const nowMs = Date.now();
  const startMs = prevStart ? new Date(prevStart).getTime() : 0;
  const expired24h = !startMs || Number.isNaN(startMs) || nowMs - startMs >= 24 * 60 * 60 * 1000;
  const windowStart = expired24h ? new Date(nowMs).toISOString() : (prevStart as string);
  const nextUsed = expired24h ? 1 : prevUsed + 1;
  return { nowMs, windowStart, nextUsed };
}

function toWhatsAppUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `https://wa.me/964${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

async function uriToBase64(uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(blob);
  });
}

export const AiChatScreen: React.FC<Props> = ({ visible, onClose }) => {
  const {
    user,
    theme,
    rtl,
    language,
    wallets,
    transactions,
    categories,
    createRecord,
    payDebt,
    createReminder,
    createPlan,
    setThemeMode,
    setLanguage,
    checkCanAddRecord,
    systemCurrency,
    formatMoney,
  } = useApp();

  const listRef = useRef<FlatList<ChatMessage>>(null);
  const recorderRef = useRef<any>(null);

  const [loadingInit, setLoadingInit] = useState(false);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [aiHealthOk, setAiHealthOk] = useState(true);

  const [input, setInput] = useState('');
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [aiConfig, setAiConfig] = useState<AiConfig | null>(null);
  const [userQuota, setUserQuota] = useState<UserAiQuota>({
    aiEnabled: true,
    aiLimit: 0,
    aiUsedCount: 0,
    aiWindowStartAt: null,
  });
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [errorText, setErrorText] = useState('');

  const storageKey = `@jzdanakam_ai_sessions_${user?.id || 'guest'}`;

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );
  const messages = activeSession?.messages ?? [];

  const labels = useMemo(() => {
    if (language === 'ar') {
      return {
        title: 'الذكاء الاصطناعي',
        subtitle: 'مساعدك المالي الذكي',
        placeholder: 'اكتب أو أرسل صورة أو صوت...',
        remaining: 'المتبقي',
        unlimited: 'غير محدود',
        messagesUnit: 'رسالة',
        disabledTitle: 'المساعد الذكي غير مفعّل حالياً',
        disabledBody:
          'لم يتم تفعيل الذكاء الاصطناعي لحسابك أو من لوحة الإدارة بعد. تواصل معنا للتفعيل:',
        limitTitle: 'انتهى رصيد الرسائل المجانية',
        limitBody:
          'لقد استخدمت جميع الرسائل المتاحة لك. لرفع الحد ومواصلة استخدام الذكاء الاصطناعي تواصل مع الإدارة:',
        whatsapp: 'واتساب',
        call: 'اتصال مباشر',
        welcome:
          'مرحباً! أنا مساعدك الذكي في جزداناكەم. أرسل نصاً أو صورة فاتورة أو صوتاً وسأقوم بتسجيل الدخل والمصروف والتحويل والديون والخطط تلقائياً.',
        suggestions: [
          'سجل مصروف 15,000 دينار من الكاش للطعام',
          'أضف دخل 500 دولار إلى FIB',
          'حوّل 100,000 دينار من FIB إلى الكاش',
        ],
        historyTitle: 'المحادثات السابقة',
        newChat: 'محادثة جديدة',
        noChats: 'لا توجد محادثات محفوظة بعد',
        recordingHint: 'جاري تسجيل الصوت... اضغط للإيقاف والتحويل إلى نص',
      transcribingHint: 'جاري تحويل الصوت إلى نص...',
        voiceSent: '🎤 رسالة صوتية',
        apiErr: 'تعذر الاتصال بخدمة الذكاء الاصطناعي، يرجى المحاولة لاحقاً.',
      };
    }
    if (language === 'en') {
      return {
        title: 'AI Assistant',
        subtitle: 'Smart Financial Controller',
        placeholder: 'Type, photo, or voice...',
        remaining: 'Remaining',
        unlimited: 'Unlimited',
        messagesUnit: 'messages',
        disabledTitle: 'AI Assistant Not Enabled',
        disabledBody:
          'The AI Assistant is currently disabled or awaiting activation. Contact admin to enable:',
        limitTitle: 'Message Limit Reached',
        limitBody:
          'You have used all your available AI messages. Contact us to upgrade your AI limit:',
        whatsapp: 'WhatsApp',
        call: 'Call Admin',
        welcome:
          'Hi! I am your Jzdanakam AI assistant. Send text, a receipt image, or voice and I can record expenses, income, transfers, debts, reminders, and plans automatically.',
        suggestions: [
          'Add 15,000 IQD expense from Cash for food',
          'Add 500 USD income to FIB',
          'Transfer 100,000 IQD from FIB to Cash',
        ],
        historyTitle: 'Chat History',
        newChat: 'New Chat',
        noChats: 'No saved chats yet',
        recordingHint: 'Recording voice... Tap stop to convert to text',
      transcribingHint: 'Converting voice to text...',
        voiceSent: '🎤 Voice message',
        apiErr: 'Could not reach the AI provider. Please try again.',
      };
    }
    return {
      title: 'زیرەکی دەستکرد',
      subtitle: 'کۆنترۆڵی تەواوی جزدانەکەم',
      placeholder: 'بنووسە یان وێنە و دەنگ بنێرە...',
      remaining: 'ماوە',
      unlimited: 'بێسنوور',
      messagesUnit: 'نامە',
      disabledTitle: 'زیرەکی دەستکرد چالاک نەکراوە',
      disabledBody:
        'لە ئێستادا بەشی زیرەکی دەستکرد لە ئەدمین پانێلەوە چالاک نەکراوە یان بۆ ئەکاونتەکەت راگیراوە. بۆ چالاککردن پەیوەندی بکە:',
      limitTitle: 'سنووری نامەکان تەواو بوو',
      limitBody:
        'تۆ گەیشتیتە سنووری رێگەپێدراوی نامەکان. بۆ بەرزکردنەوەی سنوور و بەردەوامبوون پەیوەندی بەم ژمارەیەوە بکە:',
      whatsapp: 'واتس ئەپ',
      call: 'پەیوەندی تەلەفۆنی',
      welcome:
        'سڵاو! من زیرەکی دەستکردم لە جزدانەکەم. دەتوانیت بە نووسین، وێنەی کڕین/وەسڵ، یان ڤۆیس پێم بڵێیت و من خەرجی، داهات، گواستنەوەی پەیمێنتەکان، قەرز، بیرخەرەوە و پلانەکان خۆکارانە تۆمار دەکەم.',
      suggestions: [
        '٢٥ هەزار خەرجی خواردن لە کاش تۆمار بکە',
        '٥٠٠ دۆلار داهات بخە سەر FIB',
        '١٠٠ هەزار لە FIB بگوازەرەوە بۆ کاش',
      ],
      historyTitle: 'چاتە کۆنەکان',
      newChat: 'چاتی نوێ',
      noChats: 'هێشتا هیچ چاتێک پاشەکەوت نەکراوە',
      recordingHint: 'تۆمارکردنی دەنگ... دەست بنێ بە وەستان بۆ گۆڕین بۆ نووسین',
      transcribingHint: 'دەنگ دەگۆڕدرێت بۆ نووسین...',
      voiceSent: '🎤 نامەی دەنگی',
      apiErr: 'کێشەیەک هەیە لە پەیوەندیکردن بە زیرەکی دەستکرد، تکایە دواتر هەوڵبدەرەوە.',
    };
  }, [language]);

  const persistSessions = useCallback(
    async (next: ChatSession[]) => {
      setSessions(next);
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(next.slice(0, 30)));
      } catch {}
    },
    [storageKey]
  );

  const startNewChat = async () => {
    const newSession: ChatSession = {
      id: makeId('chat'),
      title: labels.newChat,
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    const next = [newSession, ...sessions.filter((s) => s.messages.length > 0)];
    await persistSessions(next);
    setActiveSessionId(newSession.id);
    setDrawerOpen(false);
  };

  const deleteChatSession = async (id: string) => {
    const remainingList = sessions.filter((s) => s.id !== id);
    if (remainingList.length === 0) {
      const fresh: ChatSession = {
        id: makeId('chat'),
        title: labels.newChat,
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      await persistSessions([fresh]);
      setActiveSessionId(fresh.id);
    } else {
      await persistSessions(remainingList);
      if (activeSessionId === id) {
        setActiveSessionId(remainingList[0].id);
      }
    }
  };

  const loadState = useCallback(async () => {
    setLoadingInit(true);
    setErrorText('');
    try {
      const [cfg, quota, rawSessions] = await Promise.all([
        fetchAiConfig(),
        user?.id
          ? fetchUserAiQuota(user.id)
          : Promise.resolve({ aiEnabled: true, aiLimit: 0, aiUsedCount: 0, aiWindowStartAt: null }),
        AsyncStorage.getItem(storageKey).catch(() => null),
      ]);
      setNowTick(Date.now());
      setAiConfig(cfg);
      setUserQuota(quota);
      setAiHealthOk(Boolean(cfg.aiEnabled && cfg.apiKey));

      let parsed: ChatSession[] = [];
      if (rawSessions) {
        try {
          parsed = JSON.parse(rawSessions) as ChatSession[];
        } catch {
          parsed = [];
        }
      }
      if (!Array.isArray(parsed) || parsed.length === 0) {
        const fresh: ChatSession = {
          id: `chat_${Date.now()}`,
          title: labels.newChat,
          updatedAt: new Date().toISOString(),
          messages: [],
        };
        setSessions([fresh]);
        setActiveSessionId(fresh.id);
      } else {
        setSessions(parsed);
        setActiveSessionId((prev) => (prev && parsed.some((p) => p.id === prev) ? prev : parsed[0].id));
      }
    } finally {
      setLoadingInit(false);
    }
  }, [labels.newChat, storageKey, user?.id]);

  useEffect(() => {
    if (visible) {
      const t = setTimeout(() => {
        void loadState();
      }, 0);
      return () => clearTimeout(t);
    }
  }, [visible, loadState]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => sub.remove();
  }, []);

  const financialContext = useMemo(() => {
    const walletStr = wallets
      .map((w) => `${w.walletId}: ${w.balanceIQD} IQD / ${w.balanceUSD} USD`)
      .join(', ');
    const catStr = categories.map((c) => c.name).join(', ');
    const openDebts = transactions
      .filter((tx) => (tx.type === 'debt_given' || tx.type === 'debt_taken') && !tx.isSettled)
      .slice(0, 10)
      .map((tx) => `${tx.personName || 'Unknown'} (${tx.type}, remaining ${Math.max(0, tx.amount - tx.settledAmount)} ${tx.currency})`)
      .join('; ');
    const today = new Date().toISOString().slice(0, 10);
    return `Today: ${today}. Active System Currency: ${systemCurrency}. User: ${user?.fullName || 'User'}. Wallets: [${walletStr}]. Categories: [${catStr}]. Open debts: [${openDebts || 'none'}].`;
  }, [wallets, categories, transactions, user?.fullName, systemCurrency]);

  const effectiveLimit = useMemo(() => {
    if (userQuota.aiLimit === -1) return Infinity;
    if (userQuota.aiLimit > 0) return userQuota.aiLimit;
    return aiConfig?.defaultAiLimit || 5;
  }, [userQuota.aiLimit, aiConfig?.defaultAiLimit]);

  const remaining = useMemo(() => {
    if (effectiveLimit === Infinity) return Infinity;
    return Math.max(0, effectiveLimit - userQuota.aiUsedCount);
  }, [effectiveLimit, userQuota.aiUsedCount]);

  const hasUnlimitedAi = userQuota.aiLimit === -1;
  const isGloballyEnabled = Boolean(
    aiConfig?.aiEnabled && aiConfig?.apiKey && (userQuota.aiEnabled || hasUnlimitedAi)
  );
  const isLimitReached = isGloballyEnabled && remaining <= 0;
  const supportPhone = aiConfig?.supportPhone || '0708229696';

  const executeAiActions = async (rawReply: string): Promise<{ cleanText: string; doneLabels: string[] }> => {
    const actionRegex = /\[\[ACTION:([\s\S]*?)\]\]/g;
    const doneLabels: string[] = [];
    const matches = [...rawReply.matchAll(actionRegex)];

    for (const m of matches) {
      try {
        const cmd = JSON.parse(m[1].trim()) as Record<string, any>;
        const type = String(cmd.type || '');

        if (type === 'add_transaction') {
          const allowed = await checkCanAddRecord();
          if (!allowed) {
            doneLabels.push('⚠️ سنووری تۆمارکردن تەواو بووە');
            continue;
          }
          const txType: TransactionType =
            cmd.txType === 'income' || cmd.txType === 'debt_given' || cmd.txType === 'debt_taken'
              ? cmd.txType
              : 'expense';
          const amount = Math.abs(Number(cmd.amount) || 0);
          if (amount <= 0) continue;
          const currency: Currency =
            cmd.currency === 'USD' || cmd.currency === 'IQD' ? cmd.currency : systemCurrency;
          const walletId: WalletId = VALID_WALLETS.includes(cmd.walletId) ? cmd.walletId : 'cash';
          const category = String(cmd.category || (txType === 'income' ? 'salary' : 'other'));
          const personName = String(cmd.personName || '').trim();
          const note = String(cmd.note || '').trim();
          const defaultTitles: Record<TransactionType, string> = {
            expense: 'خەرجی',
            income: 'داهات',
            debt_given: personName ? `قەرز بە ${personName}` : 'قەرزدان',
            debt_taken: personName ? `قەرز لە ${personName}` : 'قەرزوەرگرتن',
            transfer: 'گواستنەوە',
          };
          const rawTitle = String(cmd.title || '').trim();
          const isSlug = ['other', 'salary', 'food', 'transfer', 'expense', 'income'].includes(
            rawTitle.toLowerCase()
          );
          const title = (!isSlug && rawTitle) || note || defaultTitles[txType];

          await createRecord({
            title,
            type: txType,
            amount,
            currency,
            walletId,
            category,
            personName,
            note,
          });
          const typeLabel =
            txType === 'income'
              ? 'داهات'
              : txType === 'debt_given'
              ? 'قەرزدان'
              : txType === 'debt_taken'
              ? 'قەرزوەرگرتن'
              : 'خەرجی';
          doneLabels.push(`✅ ${typeLabel}: ${title} — ${formatMoney(amount, currency)}`);
        } else if (type === 'transfer_wallet') {
          const fromWallet: WalletId = VALID_WALLETS.includes(cmd.fromWallet) ? cmd.fromWallet : 'fib';
          const toWallet: WalletId = VALID_WALLETS.includes(cmd.toWallet) ? cmd.toWallet : 'cash';
          const amount = Math.abs(Number(cmd.amount) || 0);
          if (amount <= 0 || fromWallet === toWallet) continue;
          const currency: Currency =
            cmd.currency === 'USD' || cmd.currency === 'IQD' ? cmd.currency : systemCurrency;
          const cleanNote = String(cmd.note || '').trim();
          await createRecord({
            title: cleanNote || `گواستنەوە (${fromWallet} ← ${toWallet})`,
            type: 'transfer',
            amount,
            currency,
            walletId: fromWallet,
            toWalletId: toWallet,
            category: 'transfer',
            personName: '',
            note: cleanNote,
          });
          doneLabels.push(`🔄 ${fromWallet} → ${toWallet}: ${formatMoney(amount, currency)}`);
        } else if (type === 'pay_debt') {
          const q = String(cmd.personName || '').trim().toLowerCase();
          const target = transactions.find(
            (tx) =>
              (tx.type === 'debt_given' || tx.type === 'debt_taken') &&
              !tx.isSettled &&
              tx.personName.toLowerCase().includes(q)
          );
          if (target) {
            const payAmt =
              Number(cmd.amount) > 0
                ? Number(cmd.amount)
                : Math.max(0, target.amount - target.settledAmount);
            await payDebt(target.id, payAmt);
            doneLabels.push(`🤝 قەرزی ${target.personName}: ${formatMoney(payAmt, target.currency)}`);
          }
        } else if (type === 'add_reminder') {
          const title = String(cmd.title || 'بیرخەرەوە');
          const amount = Number(cmd.amount) || 0;
          const triggerAt = String(cmd.triggerAt || defaultTriggerIso());
          await createReminder({
            title,
            note: String(cmd.note || ''),
            amount,
            triggerAt,
            repeatCount: 1,
            alertStyle: 'alarm',
          });
          doneLabels.push(`🔔 بیرخەرەوە: ${title}`);
        } else if (type === 'add_plan') {
          const title = String(cmd.title || 'پلانی دارایی');
          const targetAmount = Number(cmd.targetAmount) || 0;
          const period = cmd.period === 'weekly' || cmd.period === 'custom' ? cmd.period : 'monthly';
          await createPlan({
            title,
            description: String(cmd.description || ''),
            targetAmount,
            period,
            periodLabel: period,
          });
          doneLabels.push(`🎯 پلان: ${title}`);
        } else if (type === 'set_theme') {
          const mode: ThemeMode = cmd.mode === 'light' ? 'light' : 'dark';
          setThemeMode(mode);
          doneLabels.push(`🎨 دۆخی ڕەنگ: ${mode}`);
        } else if (type === 'set_language') {
          const lang: Language = cmd.lang === 'ar' || cmd.lang === 'en' ? cmd.lang : 'ku';
          setLanguage(lang);
          doneLabels.push(`🌐 زمان: ${lang}`);
        }
      } catch {
        // ignore malformed action block
      }
    }

    const cleanText = rawReply.replace(actionRegex, '').trim();
    return { cleanText, doneLabels };
  };

  const transcribeAudioToText = async (cfg: AiConfig, audioBase64: string): Promise<string> => {
    if (cfg.provider === 'openai') {
      const form = new FormData();
      form.append('file', {
        uri: `data:audio/mp4;base64,${audioBase64}`,
        name: 'voice.m4a',
        type: 'audio/mp4',
      } as any);
      form.append('model', 'whisper-1');
      const resp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
        body: form,
      });
      const json = (await resp.json()) as { text?: string; error?: { message?: string } };
      if (!resp.ok) throw new Error(json.error?.message || 'Whisper transcription failed');
      return (json.text || '').trim();
    }

    if (cfg.provider === 'claude') {
      throw new Error(
        language === 'ku'
          ? 'گۆڕینی دەنگ بۆ نووسین لەگەڵ مۆدێلی Gemini یان OpenAI کاردەکات.'
          : 'Voice-to-text requires Gemini or OpenAI provider in Admin Panel.'
      );
    }

    const candidates =
      !cfg.model || cfg.model === 'auto'
        ? ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest']
        : [cfg.model.replace(/^models\//, ''), 'gemini-2.5-flash'];
    let lastErr = 'Transcription failed';
    for (const mdl of candidates) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(
          cfg.apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: 'Transcribe the spoken audio accurately into plain text in its original language (Kurdish Sorani, Arabic, or English). Return ONLY the exact spoken words with no quotes, markdown, or extra commentary.',
                  },
                  { inlineData: { mimeType: 'audio/mp4', data: audioBase64 } },
                ],
              },
            ],
            generationConfig: { temperature: 0.1 },
          }),
        }
      );
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };
      if (res.ok) {
        const txt = (data.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        if (txt) return txt;
      }
      lastErr = data.error?.message || `HTTP ${res.status}`;
    }
    throw new Error(lastErr);
  };

  const callAiProvider = async (
    cfg: AiConfig,
    history: ChatMessage[],
    userPrompt: string,
    image?: PendingImage | null,
    audioBase64?: string | null
  ): Promise<string> => {
    const actionSpec = `
You can control the Jzdanakam app directly! When the user asks (via text, image/receipt, or voice) to record an expense, income, debt, wallet transfer, debt repayment, reminder, plan, or setting change, include one or more action tags at the end of your reply:
[[ACTION:{"type":"add_transaction","txType":"expense"|"income"|"debt_given"|"debt_taken","title":"کڕینی خواردن","amount":25000,"currency":"IQD"|"USD","walletId":"cash"|"fib"|"fastpay"|"qi"|"asiapay","category":"food","personName":"","note":"..."}]]
[[ACTION:{"type":"transfer_wallet","fromWallet":"fib","toWallet":"cash","amount":100000,"currency":"IQD","note":"گواستنەوەی پارە"}]]
[[ACTION:{"type":"pay_debt","personName":"...","amount":50000}]]
[[ACTION:{"type":"add_reminder","title":"...","amount":0,"note":"...","triggerAt":"ISO"}]]
[[ACTION:{"type":"add_plan","title":"...","targetAmount":100000,"period":"monthly","description":"..."}]]
[[ACTION:{"type":"set_theme","mode":"dark"|"light"}]]
[[ACTION:{"type":"set_language","lang":"ku"|"ar"|"en"}]]
Rules for clean & accurate records:
- Always write "title" and "note" in natural, clean Sorani Kurdish (or match user language), e.g., "کڕینی قاوە", "مووچە", "قەرز بە ئەحمەد", "قەرز لە عەلی". Never use generic English slugs as "title".
- For debts: "debt_given" = قەرزدان بە کەسێک (user gave money), "debt_taken" = قەرزوەرگرتن لە کەسێک (user owes someone). Always set "personName" cleanly.
- Wallet IDs: cash (کاش), fib (FIB), fastpay (FastPay), qi (Qi Card), asiapay (AsiaPay / MasterCard). Default walletId is "cash" unless mentioned; default currency is "IQD" unless dollar/$ is mentioned.
- For images (receipts or products) and voice messages: carefully extract the item/store name, total amount, currency, and emit the [[ACTION:...]] tag automatically.`;

    const systemPrompt =
      (language === 'ku'
        ? `تۆ زیرەکی دەستکردی ئەپی جزدانەکەمیت. بە کوردی سۆرانی ڕوون و پوخت وەڵام بدەرەوە. زانیاری بەکارهێنەر: ${financialContext}`
        : language === 'ar'
        ? `أنت المساعد الذكي لتطبيق جزداناكەم. أجب بالعربية بوضوح واختصار. بيانات المستخدم: ${financialContext}`
        : `You are Jzdanakam smart AI controller. Reply concisely. User data: ${financialContext}`) +
      '\n' +
      actionSpec;

    let effectivePrompt = userPrompt;
    // If OpenAI is selected and audio is provided, transcribe audio first with Whisper
    if (audioBase64 && cfg.provider === 'openai') {
      try {
        const form = new FormData();
        form.append('model', 'whisper-1');
        // fallback note if blob upload isn't supported directly
        const resp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.apiKey}` },
          body: form,
        });
        if (resp.ok) {
          const tData = (await resp.json()) as { text?: string };
          if (tData.text) effectivePrompt = tData.text;
        }
      } catch {}
    }

    const autoModels: Record<string, string[]> = {
      gemini: [
        'gemini-3.5-flash-lite',
        'gemini-3.5-flash',
        'gemini-flash-latest',
        'gemini-flash-lite-latest',
        'gemini-2.5-flash',
      ],
      claude: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
      openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini'],
    };

    const chosen = (cfg.model || '').trim();
    const candidates =
      !chosen || chosen.toLowerCase() === 'auto'
        ? autoModels[cfg.provider] || autoModels.gemini
        : [chosen];

    let lastErr: unknown = null;
    for (const model of candidates) {
      try {
        if (cfg.provider === 'claude') {
          const userContent: any[] = [];
          if (image) {
            userContent.push({
              type: 'image',
              source: { type: 'base64', media_type: image.mimeType, data: image.base64 },
            });
          }
          userContent.push({ type: 'text', text: effectivePrompt || 'Please analyze this.' });

          const res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-api-key': cfg.apiKey,
              'anthropic-version': '2023-06-01',
              'anthropic-dangerous-direct-browser-access': 'true',
            },
            body: JSON.stringify({
              model,
              max_tokens: 900,
              system: systemPrompt,
              messages: [
                ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
                { role: 'user', content: userContent },
              ],
            }),
          });
          if (!res.ok) throw new Error(`Claude HTTP ${res.status}`);
          const data = (await res.json()) as { content?: Array<{ type?: string; text?: string }> };
          const text = data.content?.find((c) => c.type === 'text')?.text?.trim();
          if (text) return text;
        } else if (cfg.provider === 'openai') {
          const userContent: any[] = [{ type: 'text', text: effectivePrompt || 'Analyze this.' }];
          if (image) {
            userContent.push({
              type: 'image_url',
              image_url: { url: `data:${image.mimeType};base64,${image.base64}` },
            });
          }
          const res = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${cfg.apiKey}`,
            },
            body: JSON.stringify({
              model,
              max_tokens: 900,
              messages: [
                { role: 'system', content: systemPrompt },
                ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
                { role: 'user', content: userContent },
              ],
            }),
          });
          if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
          const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
          const text = data.choices?.[0]?.message?.content?.trim();
          if (text) return text;
        } else {
          // Gemini supports text, image, AND native audio inlineData!
          const parts: any[] = [];
          if (image) {
            parts.push({ inlineData: { mimeType: image.mimeType, data: image.base64 } });
          }
          if (audioBase64) {
            parts.push({ inlineData: { mimeType: 'audio/mp4', data: audioBase64 } });
          }
          parts.push({
            text:
              effectivePrompt ||
              (audioBase64
                ? 'گوێ لەم دەنگە بگرە و داواکارییەکە جێبەجێ بکە یان وەڵامی بدەرەوە.'
                : 'سەیری ئەم وێنەیە بکە و ئەگەر وەسڵ یان کڕینە تۆماری بکە.'),
          });

          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
          const contents = [
            ...history.slice(-8).map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.text }],
            })),
            { role: 'user', parts },
          ];
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
            }),
          });
          if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (text) return text;
        }
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('No working AI model responded');
  };

  const handleSend = async (
    customText?: string,
    opts?: { audioBase64?: string | null; isVoice?: boolean }
  ) => {
    const prompt = (customText ?? input).trim();
    const imgToSend = pendingImage;
    const audioBase64 = opts?.audioBase64 ?? null;

    if ((!prompt && !imgToSend && !audioBase64) || sending || !aiConfig || !isGloballyEnabled || isLimitReached) {
      return;
    }

    setErrorText('');
    if (!customText) setInput('');
    setPendingImage(null);

    const displayUserText = opts?.isVoice
      ? prompt || labels.voiceSent
      : prompt || '📷';

    const userMsg: ChatMessage = {
      id: makeId('u'),
      role: 'user',
      text: displayUserText,
      imageUri: imgToSend?.uri,
      isVoice: opts?.isVoice,
    };

    const nextHistory = [...messages, userMsg];
    const nextTitle =
      messages.length === 0
        ? displayUserText.slice(0, 32)
        : activeSession?.title || labels.newChat;

    const updateSessionMessages = (msgs: ChatMessage[]) => {
      const updated = sessions.map((s) =>
        s.id === activeSessionId
          ? { ...s, title: nextTitle, updatedAt: new Date().toISOString(), messages: msgs }
          : s
      );
      persistSessions(updated);
    };

    updateSessionMessages(nextHistory);
    setSending(true);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const rawReply = await callAiProvider(aiConfig, messages, prompt, imgToSend, audioBase64);
      const { cleanText, doneLabels } = await executeAiActions(rawReply);

      const botMsg: ChatMessage = {
        id: makeId('a'),
        role: 'assistant',
        text: cleanText || (doneLabels.length > 0 ? 'تەواو، جێبەجێ کرا ✅' : labels.apiErr),
        actionsDone: doneLabels.length > 0 ? doneLabels : undefined,
      };
      updateSessionMessages([...nextHistory, botMsg]);

      const { nowMs, windowStart, nextUsed } = computeNext24hWindow(
        userQuota.aiWindowStartAt,
        userQuota.aiUsedCount
      );
      setUserQuota((prev) => ({ ...prev, aiUsedCount: nextUsed, aiWindowStartAt: windowStart }));
      setNowTick(nowMs);
      setAiHealthOk(true);
      if (user?.id) {
        incrementUserAiUsage(user.id, nextUsed, windowStart);
      }
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      setAiHealthOk(false);
      setErrorText(
        language === 'ar'
          ? '⚠️ الذكاء الاصطناعي يواجه مشكلة حالياً، سيتم حلها في أقرب وقت.'
          : language === 'en'
          ? '⚠️ AI is currently experiencing an issue and will be fixed as soon as possible.'
          : '⚠️ لە ئێستادا زیرەکی دەستکرد کێشەی تێدایە، بە زووترین کات چارەسەر دەکرێت.'
      );
    } finally {
      setSending(false);
    }
  };

  const pickImage = async (fromCamera: boolean) => {
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) return;
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          base64: true,
        });
        if (!res.canceled && res.assets[0]) {
          const a = res.assets[0];
          const b64 = a.base64 || (await uriToBase64(a.uri));
          setPendingImage({ uri: a.uri, base64: b64, mimeType: a.mimeType || 'image/jpeg' });
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) return;
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.7,
          base64: true,
        });
        if (!res.canceled && res.assets[0]) {
          const a = res.assets[0];
          const b64 = a.base64 || (await uriToBase64(a.uri));
          setPendingImage({ uri: a.uri, base64: b64, mimeType: a.mimeType || 'image/jpeg' });
        }
      }
    } catch {
      Alert.alert('Error', 'Could not pick image');
    }
  };

  const openImageChoice = () => {
    Alert.alert(
      language === 'ku' ? 'هەڵبژاردنی وێنە' : 'Select Image',
      language === 'ku' ? 'وێنەی وەسڵ یان کڕین بنێرە' : 'Attach a receipt or item photo',
      [
        { text: language === 'ku' ? 'کامێرا' : 'Camera', onPress: () => pickImage(true) },
        { text: language === 'ku' ? 'گالەری' : 'Gallery', onPress: () => pickImage(false) },
        { text: language === 'ku' ? 'پاشگەزبوونەوە' : 'Cancel', style: 'cancel' },
      ]
    );
  };

  const toggleVoiceRecording = async () => {
    const AudioMod = getExpoAudioSafe();
    if (!AudioMod) {
      Alert.alert(
        'Voice',
        language === 'ku'
          ? 'بۆ تۆمارکردنی دەنگ، پێویستە ئەپەکە بیلدێکی نوێی پێ بکرێت (expo-audio).'
          : 'Audio module requires a fresh development/EAS build.'
      );
      return;
    }

    if (recording && recorderRef.current) {
      try {
        await recorderRef.current.stop();
        const uri: string | null = recorderRef.current.uri ?? null;
        recorderRef.current = null;
        setRecording(false);
        await AudioMod.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
        if (uri && aiConfig?.apiKey) {
          setTranscribing(true);
          setErrorText('');
          const b64 = await uriToBase64(uri);
          const transcript = await transcribeAudioToText(aiConfig, b64);
          if (transcript) {
            setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
          } else {
            setErrorText(
              language === 'ku'
                ? 'دەنگەکە نەناسرایەوە، تکایە دووبارە هەوڵبدەرەوە.'
                : 'Could not recognize speech, please try again.'
            );
          }
        }
      } catch (err) {
        setErrorText(String(err instanceof Error ? err.message : err));
        setRecording(false);
        recorderRef.current = null;
      } finally {
        setTranscribing(false);
      }
      return;
    }

    try {
      const perm = await AudioMod.requestRecordingPermissionsAsync();
      if (!perm.granted) return;
      await AudioMod.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      const rec = new AudioMod.AudioModule.AudioRecorder(AudioMod.RecordingPresets.HIGH_QUALITY);
      await rec.prepareToRecordAsync();
      rec.record();
      recorderRef.current = rec;
      setRecording(true);
    } catch {
      setRecording(false);
      recorderRef.current = null;
    }
  };

  const renderContactBox = (title: string, body: string) => (
    <GlassCard strong style={styles.limitCard}>
      <View style={styles.limitInner}>
        <View style={[styles.limitTopRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={[styles.limitCloseBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
          >
            <X size={16} color={theme.text} />
          </Pressable>
          <View style={[styles.limitBadge, { backgroundColor: theme.warningSoft }]}>
            <Crown size={22} color={theme.warning} />
          </View>
          <View style={{ width: 32 }} />
        </View>

        <Text style={[styles.limitTitle, { color: theme.text }]}>{title}</Text>
        <Text style={[styles.limitBody, { color: theme.textSecondary }]}>{body}</Text>

        <View style={[styles.phoneBox, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.phoneText, { color: theme.primary }]}>{supportPhone}</Text>
        </View>

        <View style={[styles.contactRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Pressable
            onPress={() => Linking.openURL(toWhatsAppUrl(supportPhone)).catch(() => {})}
            style={[styles.contactBtn, { backgroundColor: '#16A34A' }]}
          >
            <MessageCircle size={17} color="#FFFFFF" />
            <Text style={styles.contactBtnText}>{labels.whatsapp}</Text>
          </Pressable>
          <Pressable
            onPress={() => Linking.openURL(`tel:${supportPhone}`).catch(() => {})}
            style={[styles.contactBtn, { backgroundColor: theme.primary }]}
          >
            <PhoneCall size={17} color="#FFFFFF" />
            <Text style={styles.contactBtnText}>{labels.call}</Text>
          </Pressable>
        </View>
      </View>
    </GlassCard>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <LiquidBackground>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          {/* Header: X + Menu on Left, Title Centered */}
          <View
            style={[
              styles.headerBar,
              { backgroundColor: theme.glassBg, borderColor: theme.glassBorder },
            ]}
          >
            <View style={styles.headerLeftGroup}>
              <Pressable
                onPress={onClose}
                style={[styles.iconCircleBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
              >
                <X size={18} color={theme.text} />
              </Pressable>
              <Pressable
                onPress={() => setDrawerOpen(true)}
                style={[styles.iconCircleBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
              >
                <Menu size={18} color={theme.text} />
              </Pressable>
            </View>

            <Text style={[styles.headerTitle, { color: theme.text }]} numberOfLines={1}>
              {labels.title}
            </Text>

            <Pressable
              onPress={startNewChat}
              style={[styles.iconCircleBtn, { backgroundColor: theme.primarySoft, borderColor: theme.primary + '44' }]}
            >
              <MessageSquarePlus size={17} color={theme.primary} />
            </Pressable>
          </View>

          {/* Status Pill with Green/Red Health Dot */}
          <View style={[styles.statusBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={[styles.statusLeft, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View
                style={[
                  styles.healthDot,
                  { backgroundColor: aiHealthOk ? '#22C55E' : '#EF4444' },
                ]}
              />
              <Sparkles size={15} color={theme.primary} />
              <Text style={[styles.statusSub, { color: theme.textSecondary }]}>
                {labels.subtitle}
              </Text>
            </View>
            {!loadingInit && aiConfig && (
              <View
                style={[
                  styles.quotaBadge,
                  {
                    backgroundColor:
                      !isGloballyEnabled || isLimitReached ? theme.dangerSoft : theme.primarySoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.quotaText,
                    {
                      color:
                        !isGloballyEnabled || isLimitReached ? theme.danger : theme.primary,
                    },
                  ]}
                >
                  {effectiveLimit === Infinity
                    ? labels.unlimited
                    : `${labels.remaining}: ${remaining} / ${effectiveLimit} ${labels.messagesUnit}`}
                </Text>
              </View>
            )}
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={0}
          >
            {loadingInit ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={theme.primary} />
              </View>
            ) : !isGloballyEnabled ? (
              <View style={styles.centerBox}>
                {renderContactBox(labels.disabledTitle, labels.disabledBody)}
              </View>
            ) : (
              <>
                <FlatList
                  ref={listRef}
                  data={messages}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
                  ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                      <View style={[styles.botAvatarLg, { backgroundColor: theme.primarySoft }]}>
                        <Bot size={32} color={theme.primary} />
                      </View>
                      <Text style={[styles.welcomeText, { color: theme.text }]}>
                        {labels.welcome}
                      </Text>
                      <View style={styles.suggestionsCol}>
                        {labels.suggestions.map((s) => (
                          <Pressable
                            key={s}
                            disabled={isLimitReached}
                            onPress={() => handleSend(s)}
                            style={[
                              styles.suggestionChip,
                              {
                                backgroundColor: theme.glassBg,
                                borderColor: theme.glassBorder,
                              },
                            ]}
                          >
                            <Text style={[styles.suggestionText, { color: theme.text }]}>
                              {s}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  }
                  renderItem={({ item }) => {
                    const isUser = item.role === 'user';
                    return (
                      <View
                        style={[
                          styles.msgRow,
                          {
                            flexDirection: isUser
                              ? rtl
                                ? 'row'
                                : 'row-reverse'
                              : rtl
                              ? 'row-reverse'
                              : 'row',
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.avatarSm,
                            {
                              backgroundColor: isUser ? theme.primary : theme.primarySoft,
                            },
                          ]}
                        >
                          {isUser ? (
                            <UserIcon size={14} color="#FFFFFF" />
                          ) : (
                            <Bot size={14} color={theme.primary} />
                          )}
                        </View>
                        <View
                          style={[
                            styles.bubble,
                            {
                              backgroundColor: isUser ? theme.primary : theme.glassBg,
                              borderColor: isUser ? theme.primary : theme.glassBorder,
                            },
                          ]}
                        >
                          {item.imageUri ? (
                            <Image source={{ uri: item.imageUri }} style={styles.msgImage} />
                          ) : null}
                          <Text
                            selectable
                            style={[
                              styles.bubbleText,
                              {
                                color: isUser ? '#FFFFFF' : theme.text,
                                textAlign: rtl ? 'right' : 'left',
                              },
                            ]}
                          >
                            {item.text}
                          </Text>
                          <View
                            style={[
                              styles.bubbleFooter,
                              { flexDirection: rtl ? 'row-reverse' : 'row' },
                            ]}
                          >
                            <Pressable
                              onPress={async () => {
                                const clip = getExpoClipboardSafe();
                                if (clip) {
                                  await clip.setStringAsync(item.text).catch(() => {});
                                }
                                setCopiedId(item.id);
                                setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
                              }}
                              hitSlop={8}
                              style={[
                                styles.copyBtn,
                                {
                                  backgroundColor: isUser ? 'rgba(255,255,255,0.16)' : theme.inputBg,
                                },
                              ]}
                            >
                              {copiedId === item.id ? (
                                <Check size={12} color={isUser ? '#FFFFFF' : theme.success} />
                              ) : (
                                <Copy size={12} color={isUser ? '#FFFFFF' : theme.textSecondary} />
                              )}
                              <Text
                                style={[
                                  styles.copyBtnText,
                                  { color: isUser ? '#FFFFFF' : theme.textSecondary },
                                ]}
                              >
                                {copiedId === item.id
                                  ? language === 'ku'
                                    ? 'کۆپی کرا'
                                    : language === 'ar'
                                    ? 'تم النسخ'
                                    : 'Copied'
                                  : language === 'ku'
                                  ? 'کۆپی'
                                  : language === 'ar'
                                  ? 'نسخ'
                                  : 'Copy'}
                              </Text>
                            </Pressable>
                          </View>
                          {item.actionsDone && item.actionsDone.length > 0 && (
                            <View style={styles.actionsWrap}>
                              {item.actionsDone.map((act, idx) => (
                                <View
                                  key={`${act}_${idx}`}
                                  style={[styles.actionChip, { backgroundColor: theme.successSoft }]}
                                >
                                  <CheckCircle2 size={13} color={theme.success} />
                                  <Text style={[styles.actionChipText, { color: theme.success }]}>
                                    {act}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  }}
                />

                {errorText ? (
                  <Text style={[styles.errorBanner, { color: theme.danger }]}>{errorText}</Text>
                ) : null}

                {isLimitReached ? (
                  <View style={styles.limitBottomWrap}>
                    {(() => {
                      let cooldownLine = '';
                      if (userQuota.aiWindowStartAt) {
                        const remMs = Math.max(
                          0,
                          new Date(userQuota.aiWindowStartAt).getTime() + 24 * 60 * 60 * 1000 - nowTick
                        );
                        const hrs = Math.floor(remMs / 3600000);
                        const mins = Math.floor((remMs % 3600000) / 60000);
                        if (remMs > 0) {
                          cooldownLine =
                            language === 'ar'
                              ? `\n⏳ التجدد التلقائي بعد: ${hrs} ساعة و ${mins} دقيقة`
                              : language === 'en'
                              ? `\n⏳ Resets in: ${hrs}h ${mins}m`
                              : `\n⏳ تازەبوونەوەی خۆکار دوای: ${hrs} کاتژمێر و ${mins} خولەک`;
                        }
                      }
                      return renderContactBox(labels.limitTitle, `${labels.limitBody}${cooldownLine}`);
                    })()}
                  </View>
                ) : (
                  <View style={styles.composerWrap}>
                    {pendingImage && (
                      <View style={styles.previewRow}>
                        <Image source={{ uri: pendingImage.uri }} style={styles.previewThumb} />
                        <Pressable
                          onPress={() => setPendingImage(null)}
                          style={[styles.removePreviewBtn, { backgroundColor: theme.danger }]}
                        >
                          <X size={13} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    )}

                    {(recording || transcribing) && (
                      <View
                        style={[
                          styles.recordingBar,
                          { backgroundColor: recording ? theme.dangerSoft : theme.primarySoft },
                        ]}
                      >
                        <Text
                          style={[
                            styles.recordingText,
                            { color: recording ? theme.danger : theme.primary },
                          ]}
                        >
                          {recording ? `🔴 ${labels.recordingHint}` : `⏳ ${labels.transcribingHint}`}
                        </Text>
                      </View>
                    )}

                    <View
                      style={[
                        styles.inputBar,
                        {
                          backgroundColor: theme.glassBg,
                          borderColor: theme.glassBorder,
                        },
                      ]}
                    >
                      <Pressable
                        onPress={openImageChoice}
                        style={[styles.toolIconBtn, { backgroundColor: theme.inputBg }]}
                      >
                        <ImageIcon size={18} color={theme.primary} />
                      </Pressable>

                      <Pressable
                        onPress={toggleVoiceRecording}
                        disabled={transcribing || sending}
                        style={[
                          styles.toolIconBtn,
                          { backgroundColor: recording ? theme.danger : theme.inputBg },
                        ]}
                      >
                        {transcribing ? (
                          <ActivityIndicator size="small" color={theme.primary} />
                        ) : recording ? (
                          <Square size={16} color="#FFFFFF" />
                        ) : (
                          <Mic size={18} color={theme.primary} />
                        )}
                      </Pressable>

                      <TextInput
                        value={input}
                        onChangeText={setInput}
                        placeholder={labels.placeholder}
                        placeholderTextColor={theme.textMuted}
                        multiline
                        style={[
                          styles.input,
                          {
                            color: theme.text,
                            textAlign: rtl ? 'right' : 'left',
                          },
                        ]}
                      />
                      <Pressable
                        onPress={() => handleSend()}
                        disabled={(!input.trim() && !pendingImage) || sending}
                        style={[
                          styles.sendBtn,
                          {
                            backgroundColor:
                              (!input.trim() && !pendingImage) || sending
                                ? theme.textMuted
                                : theme.primary,
                          },
                        ]}
                      >
                        {sending ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Send size={18} color="#FFFFFF" />
                        )}
                      </Pressable>
                    </View>
                  </View>
                )}
              </>
            )}
          </KeyboardAvoidingView>

          {/* Left-Side Chat History Drawer */}
          <Modal
            visible={drawerOpen}
            transparent
            animationType="fade"
            onRequestClose={() => setDrawerOpen(false)}
          >
            <View style={styles.drawerOverlay}>
              <View
                style={[
                  styles.drawerPanel,
                  {
                    backgroundColor: theme.bg,
                    borderRightColor: theme.glassBorder,
                  },
                ]}
              >
                <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
                  <View style={styles.drawerHeader}>
                    <Text style={[styles.drawerTitle, { color: theme.text }]}>
                      {labels.historyTitle}
                    </Text>
                    <Pressable
                      onPress={() => setDrawerOpen(false)}
                      style={[styles.iconCircleBtn, { backgroundColor: theme.inputBg, borderColor: theme.glassBorder }]}
                    >
                      <X size={17} color={theme.text} />
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={startNewChat}
                    style={[styles.newChatBtn, { backgroundColor: theme.primary }]}
                  >
                    <MessageSquarePlus size={18} color="#FFFFFF" />
                    <Text style={styles.newChatBtnText}>{labels.newChat}</Text>
                  </Pressable>

                  <ScrollView contentContainerStyle={styles.drawerList} showsVerticalScrollIndicator={false}>
                    {sessions.length === 0 ? (
                      <Text style={[styles.emptyDrawerText, { color: theme.textMuted }]}>
                        {labels.noChats}
                      </Text>
                    ) : (
                      sessions.map((s) => {
                        const isActive = s.id === activeSessionId;
                        return (
                          <View
                            key={s.id}
                            style={[
                              styles.drawerItem,
                              {
                                backgroundColor: isActive ? theme.primarySoft : theme.glassBg,
                                borderColor: isActive ? theme.primary : theme.glassBorder,
                              },
                            ]}
                          >
                            <Pressable
                              onPress={() => {
                                setActiveSessionId(s.id);
                                setDrawerOpen(false);
                              }}
                              style={{ flex: 1 }}
                            >
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.drawerItemTitle,
                                  { color: isActive ? theme.primary : theme.text },
                                ]}
                              >
                                {s.title || labels.newChat}
                              </Text>
                              <Text style={[styles.drawerItemMeta, { color: theme.textMuted }]}>
                                {s.messages.length} {labels.messagesUnit}
                              </Text>
                            </Pressable>
                            <Pressable onPress={() => deleteChatSession(s.id)} hitSlop={8}>
                              <Trash2 size={16} color={theme.danger} />
                            </Pressable>
                          </View>
                        );
                      })
                    )}
                  </ScrollView>
                </SafeAreaView>
              </View>
              <Pressable style={{ flex: 1 }} onPress={() => setDrawerOpen(false)} />
            </View>
          </Modal>
        </SafeAreaView>
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  headerBar: {
    marginHorizontal: 14,
    marginTop: 6,
    marginBottom: 4,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 16,
    textAlign: 'center',
  },
  statusBar: {
    paddingHorizontal: 18,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusLeft: {
    alignItems: 'center',
    gap: 6,
  },
  healthDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  bubbleFooter: {
    marginTop: 2,
    justifyContent: 'flex-end',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  copyBtnText: {
    fontFamily: FONTS.regular,
    fontSize: 11,
  },
  statusSub: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
  },
  quotaBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  quotaText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 12,
    flexGrow: 1,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    paddingHorizontal: 12,
    gap: 14,
  },
  botAvatarLg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  suggestionsCol: {
    width: '100%',
    gap: 8,
    marginTop: 6,
  },
  suggestionChip: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  suggestionText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
  },
  msgRow: {
    alignItems: 'flex-end',
    gap: 8,
  },
  avatarSm: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1,
    gap: 6,
  },
  msgImage: {
    width: 190,
    height: 150,
    borderRadius: 12,
  },
  bubbleText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  actionsWrap: {
    marginTop: 4,
    gap: 4,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  actionChipText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  errorBanner: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  limitBottomWrap: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  limitCard: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  limitInner: {
    alignItems: 'center',
    gap: 10,
  },
  limitTopRow: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  limitCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16.5,
    textAlign: 'center',
  },
  limitBody: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  phoneBox: {
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 14,
    marginTop: 2,
  },
  phoneText: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    letterSpacing: 0.8,
  },
  contactRow: {
    width: '100%',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 6,
  },
  contactBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 14,
  },
  contactBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  composerWrap: {
    paddingBottom: 8,
  },
  previewRow: {
    marginHorizontal: 16,
    marginBottom: 6,
    alignSelf: 'flex-start',
    position: 'relative',
  },
  previewThumb: {
    width: 68,
    height: 68,
    borderRadius: 12,
  },
  removePreviewBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingBar: {
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  recordingText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    textAlign: 'center',
  },
  inputBar: {
    marginHorizontal: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
    minHeight: 54,
    borderRadius: 27,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 20,
    maxHeight: 100,
    paddingVertical: 6,
    textAlignVertical: 'center',
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  drawerPanel: {
    width: '78%',
    maxWidth: 320,
    height: '100%',
    borderRightWidth: 1,
    paddingHorizontal: 14,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  drawerTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
  },
  newChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    marginBottom: 12,
  },
  newChatBtnText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
  drawerList: {
    gap: 8,
    paddingBottom: 24,
  },
  emptyDrawerText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 24,
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  drawerItemTitle: {
    fontFamily: FONTS.bold,
    fontSize: 13.5,
  },
  drawerItemMeta: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    marginTop: 2,
  },
});
