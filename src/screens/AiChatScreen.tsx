import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bot,
  Crown,
  MessageCircle,
  PhoneCall,
  Send,
  Sparkles,
  User as UserIcon,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground, ModalHeaderBar } from '../components/LiquidGlass';
import {
  AiConfig,
  UserAiQuota,
  fetchAiConfig,
  fetchUserAiQuota,
  incrementUserAiUsage,
} from '../services/firebaseAdmin';
import { FONTS } from '../theme/theme';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
}

function toWhatsAppUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return `https://wa.me/964${digits.slice(1)}`;
  }
  return `https://wa.me/${digits}`;
}

export const AiChatScreen: React.FC<Props> = ({ visible, onClose }) => {
  const { user, theme, rtl, language, wallets, transactions } = useApp();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const [loadingInit, setLoadingInit] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [aiConfig, setAiConfig] = useState<AiConfig | null>(null);
  const [userQuota, setUserQuota] = useState<UserAiQuota>({
    aiEnabled: true,
    aiLimit: 0,
    aiUsedCount: 0,
  });
  const [errorText, setErrorText] = useState('');

  const labels = useMemo(() => {
    if (language === 'ar') {
      return {
        title: 'الذكاء الاصطناعي',
        subtitle: 'مساعدك المالي الذكي',
        placeholder: 'اسألني عن مصاريفك أو خطتك المالية...',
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
          'مرحباً! أنا مساعدك المالي الذكي في جزداناكەم. اسألني عن مصاريفك أو ديونك أو نصائح التوفير.',
        suggestions: [
          'حلل لي مصاريفي ودخلي',
          'كيف أستطيع توفير المال أكثر؟',
          'لخّص لي وضع الديون الحالي',
        ],
        apiErr: 'تعذر الاتصال بخدمة الذكاء الاصطناعي، يرجى المحاولة لاحقاً.',
      };
    }
    if (language === 'en') {
      return {
        title: 'AI Assistant',
        subtitle: 'Smart Financial Advisor',
        placeholder: 'Ask about your spending, savings, or debts...',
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
          'Hi! I am your Jzdanakam AI financial assistant. Ask me about your balance, expenses, debts, or savings plan.',
        suggestions: [
          'Analyze my income and expenses',
          'How can I save more money?',
          'Summarize my current debts',
        ],
        apiErr: 'Could not reach the AI provider. Please try again.',
      };
    }
    return {
      title: 'زیرەکی دەستکرد',
      subtitle: 'یاریدەدەری زیرەکی دارایی',
      placeholder: 'پرسیار بکە دەربارەی خەرجی، داهات یان پلانەکانت...',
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
        'سڵاو! من یاریدەدەری زیرەکی دەستکردم لە جزدانەکەم. دەتوانیت پرسیارم لێ بکەیت دەربارەی خەرجی، داهات، قەرزەکان و پاشەکەوت.',
      suggestions: [
        'شیکاری خەرجی و داهاتم بکە',
        'چۆن بتوانم پارەی زیاتر پاشەکەوت بکەم؟',
        'پوختەی دۆخی قەرزەکانم پێ بڵێ',
      ],
      apiErr: 'کێشەیەک هەیە لە پەیوەندیکردن بە زیرەکی دەستکرد، تکایە دواتر هەوڵبدەرەوە.',
    };
  }, [language]);

  const loadState = useCallback(async () => {
    setLoadingInit(true);
    setErrorText('');
    try {
      const [cfg, quota] = await Promise.all([
        fetchAiConfig(),
        user?.id ? fetchUserAiQuota(user.id) : Promise.resolve({ aiEnabled: true, aiLimit: 0, aiUsedCount: 0 }),
      ]);
      setAiConfig(cfg);
      setUserQuota(quota);
    } finally {
      setLoadingInit(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (visible) {
      loadState();
    }
  }, [visible, loadState]);

  const financialContext = useMemo(() => {
    const totalIQD = wallets.reduce((s, w) => s + w.balanceIQD, 0);
    const totalUSD = wallets.reduce((s, w) => s + w.balanceUSD, 0);
    let incomeIQD = 0;
    let expenseIQD = 0;
    let owedToMe = 0;
    let iOwe = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') incomeIQD += tx.amount;
      else if (tx.type === 'expense') expenseIQD += tx.amount;
      else if (tx.type === 'debt_given' && !tx.isSettled) {
        owedToMe += Math.max(0, tx.amount - tx.settledAmount);
      } else if (tx.type === 'debt_taken' && !tx.isSettled) {
        iOwe += Math.max(0, tx.amount - tx.settledAmount);
      }
    }
    return `User: ${user?.fullName || 'User'} | Balance: ${totalIQD} IQD, ${totalUSD} USD | Income: ${incomeIQD} IQD | Expense: ${expenseIQD} IQD | Owed to user: ${owedToMe} IQD | User owes: ${iOwe} IQD | Total records: ${transactions.length}.`;
  }, [wallets, transactions, user?.fullName]);

  const effectiveLimit = useMemo(() => {
    if (userQuota.aiLimit === -1) return Infinity;
    if (userQuota.aiLimit > 0) return userQuota.aiLimit;
    return aiConfig?.defaultAiLimit || 5;
  }, [userQuota.aiLimit, aiConfig?.defaultAiLimit]);

  const remaining = useMemo(() => {
    if (effectiveLimit === Infinity) return Infinity;
    return Math.max(0, effectiveLimit - userQuota.aiUsedCount);
  }, [effectiveLimit, userQuota.aiUsedCount]);

  const isGloballyEnabled = Boolean(aiConfig?.aiEnabled && aiConfig?.apiKey && userQuota.aiEnabled);
  const isLimitReached = isGloballyEnabled && remaining <= 0;
  const supportPhone = aiConfig?.supportPhone || '0708229696';

  const callAiProvider = async (
    cfg: AiConfig,
    history: ChatMessage[],
    userPrompt: string
  ): Promise<string> => {
    const systemPrompt =
      language === 'ku'
        ? `تۆ یاریدەدەری زیرەکی دارایی ئەپی جزدانەکەمیت. بە کوردی سۆرانی ڕوون و پوخت و دڵسۆزانە وەڵام بدەرەوە. زانیاری دارایی بەکارهێنەر: ${financialContext}`
        : language === 'ar'
        ? `أنت مساعد مالي ذكي لتطبيق جزداناكەم. أجب باللغة العربية بوضوح واختصار. الملخص المالي للمستخدم: ${financialContext}`
        : `You are the smart financial assistant for Jzdanakam app. Reply concisely and clearly. User financial summary: ${financialContext}`;

    const autoModels: Record<string, string[]> = {
      gemini: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-1.5-pro'],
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
              max_tokens: 700,
              system: systemPrompt,
              messages: [
                ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
                { role: 'user', content: userPrompt },
              ],
            }),
          });
          if (!res.ok) throw new Error(`Claude HTTP ${res.status}`);
          const data = (await res.json()) as {
            content?: Array<{ type?: string; text?: string }>;
          };
          const text = data.content?.find((c) => c.type === 'text')?.text?.trim();
          if (text) return text;
        } else if (cfg.provider === 'openai') {
          const res = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${cfg.apiKey}`,
            },
            body: JSON.stringify({
              model,
              max_tokens: 700,
              messages: [
                { role: 'system', content: systemPrompt },
                ...history.slice(-8).map((m) => ({ role: m.role, content: m.text })),
                { role: 'user', content: userPrompt },
              ],
            }),
          });
          if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
          const data = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const text = data.choices?.[0]?.message?.content?.trim();
          if (text) return text;
        } else {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
          const contents = [
            ...history.slice(-8).map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.text }],
            })),
            { role: 'user', parts: [{ text: userPrompt }] },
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

  const handleSend = async (customText?: string) => {
    const prompt = (customText ?? input).trim();
    if (!prompt || sending || !aiConfig || !isGloballyEnabled || isLimitReached) return;

    setErrorText('');
    if (!customText) setInput('');
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: prompt,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const reply = await callAiProvider(aiConfig, messages, prompt);
      const botMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: reply || labels.apiErr,
      };
      setMessages((prev) => [...prev, botMsg]);

      const nextUsed = userQuota.aiUsedCount + 1;
      setUserQuota((prev) => ({ ...prev, aiUsedCount: nextUsed }));
      if (user?.id) {
        incrementUserAiUsage(user.id, nextUsed);
      }
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      setErrorText(labels.apiErr);
    } finally {
      setSending(false);
    }
  };

  const renderContactBox = (title: string, body: string) => (
    <GlassCard strong style={styles.limitCard}>
      <View style={[styles.limitBadge, { backgroundColor: theme.warningSoft }]}>
        <Crown size={22} color={theme.warning} />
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
    </GlassCard>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <LiquidBackground>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          <ModalHeaderBar title={labels.title} onClose={onClose} />

          {/* Status Pill */}
          <View style={[styles.statusBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={[styles.statusLeft, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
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
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={10}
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
                          <Text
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
                    {renderContactBox(labels.limitTitle, labels.limitBody)}
                  </View>
                ) : (
                  <View
                    style={[
                      styles.inputBar,
                      {
                        backgroundColor: theme.glassBg,
                        borderColor: theme.glassBorder,
                        flexDirection: rtl ? 'row-reverse' : 'row',
                      },
                    ]}
                  >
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
                      disabled={!input.trim() || sending}
                      style={[
                        styles.sendBtn,
                        {
                          backgroundColor:
                            !input.trim() || sending ? theme.textMuted : theme.primary,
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
                )}
              </>
            )}
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LiquidBackground>
    </Modal>
  );
};

const styles = StyleSheet.create({
  statusBar: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusLeft: {
    alignItems: 'center',
    gap: 6,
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
    paddingVertical: 32,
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
    fontSize: 14.5,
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
    fontSize: 13.5,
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
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1,
  },
  bubbleText: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 21,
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
    padding: 18,
    alignItems: 'center',
    gap: 8,
  },
  limitBadge: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitTitle: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    textAlign: 'center',
  },
  limitBody: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  phoneBox: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 2,
  },
  phoneText: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    letterSpacing: 0.6,
  },
  contactRow: {
    width: '100%',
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
  inputBar: {
    marginHorizontal: 14,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.regular,
    fontSize: 14,
    maxHeight: 100,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
