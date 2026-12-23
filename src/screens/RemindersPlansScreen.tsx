import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AlarmClock,
  Baby,
  Bell,
  BellRing,
  BookOpen,
  Briefcase,
  Bus,
  CalendarCheck,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Flame,
  Fuel,
  Gem,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  KeyRound,
  LayoutGrid,
  Megaphone,
  Monitor,
  PawPrint,
  Phone,
  Plane,
  Plus,
  Receipt,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Target,
  Trash2,
  Utensils,
  Wallet,
  Wifi,
  X,
  Zap,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground, ModalHeaderBar, ResponsiveContainer } from '../components/LiquidGlass';
import { InlineAmountKeypad } from '../components/InlineAmountKeypad';
import { MONTHLY_LIMIT_CATEGORIES, MonthlyLimitCategory } from '../data/monthlyLimitCategories';
import { FONTS } from '../theme/theme';
import { fetchAlarmSoundFromFirebase } from '../services/firebaseAdmin';
import { getNotificationsSafe } from '../services/nativeModules';
import { AlertStyle, PlanPeriod } from '../types';

try {
  const notif = getNotificationsSafe();
  notif?.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch {
  // Ignore when native module is absent in current binary
}

async function scheduleReminderNotifications(
  title: string,
  note: string,
  amount: number,
  triggerDate: Date,
  repeatCount: number,
  alertStyle: AlertStyle
) {
  try {
    const Notifications = getNotificationsSafe();
    if (!Notifications) return;

    const perms = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    if (!perms.granted) return;

    const alarmSound =
      alertStyle === 'alarm' ? await fetchAlarmSoundFromFirebase() : 'default';
    const channelId =
      alertStyle === 'alarm'
        ? `jzdanakam-alarms-${alarmSound.replace('.wav', '')}`
        : 'jzdanakam-reminders';

    if (alertStyle === 'alarm') {
      await Notifications.setNotificationCategoryAsync('alarm_category', [
        {
          identifier: 'STOP_ALARM',
          buttonTitle: 'ڕاگرتن / Stop',
          options: { opensAppToForeground: false },
        },
      ]).catch(() => {});
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(channelId, {
        name: alertStyle === 'alarm' ? 'Alarms (زەنگی بیرخەرەوە)' : 'Reminders',
        importance: Notifications.AndroidImportance.MAX,
        bypassDnd: alertStyle === 'alarm',
        enableVibrate: true,
        vibrationPattern:
          alertStyle === 'alarm'
            ? [0, 500, 250, 500]
            : [0, 250, 150, 250],
        sound: alarmSound,
        audioAttributes:
          alertStyle === 'alarm'
            ? {
                usage: Notifications.AndroidAudioUsage.ALARM,
                contentType: Notifications.AndroidAudioContentType.SONIFICATION,
              }
            : undefined,
      });
    }

    const baseSeconds = Math.max(5, Math.round((triggerDate.getTime() - Date.now()) / 1000));
    const bodyText = [note, amount > 0 ? `${amount.toLocaleString('en-US')} IQD` : '']
      .filter(Boolean)
      .join(' • ');

    await Notifications.scheduleNotificationAsync({
      content: {
        title: alertStyle === 'alarm' ? `⏰ ${title}` : `🔔 ${title}`,
        body: bodyText || title,
        sound: alarmSound,
        sticky: false,
        autoDismiss: true,
        categoryIdentifier: alertStyle === 'alarm' ? 'alarm_category' : undefined,
        interruptionLevel: alertStyle === 'alarm' ? 'timeSensitive' : 'active',
        priority:
          alertStyle === 'alarm'
            ? Notifications.AndroidNotificationPriority.MAX
            : Notifications.AndroidNotificationPriority.HIGH,
        data: {
          isAlarm: alertStyle === 'alarm',
          title,
          note: bodyText,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: baseSeconds,
        channelId: Platform.OS === 'android' ? channelId : undefined,
      },
    });
  } catch {
    // Graceful fallback if notifications are unavailable
  }
}

export const RemindersPlansScreen: React.FC = () => {
  const {
    theme,
    themeMode,
    rtl,
    t,
    language,
    user,
    reminders,
    plans,
    createReminder,
    toggleReminder,
    removeReminder,
    createPlan,
    togglePlan,
    removePlan,
    systemCurrency,
    formatMoney,
  } = useApp();

  const [section, setSection] = useState<'reminders' | 'plans'>('reminders');

  // Reminder modal state
  const [remModalOpen, setRemModalOpen] = useState(false);
  const [remTitle, setRemTitle] = useState('');
  const [remNote, setRemNote] = useState('');
  const [remAmount, setRemAmount] = useState('');
  const [delayMinutes, setDelayMinutes] = useState(15);
  const [customHour, setCustomHour] = useState(() => {
    const d = new Date(Date.now() + 5 * 60000);
    const h = d.getHours();
    return h % 12 === 0 ? 12 : h % 12;
  });
  const [customMin, setCustomMin] = useState(() => new Date(Date.now() + 5 * 60000).getMinutes());
  const [customAmPm, setCustomAmPm] = useState<'AM' | 'PM'>(() =>
    new Date(Date.now() + 5 * 60000).getHours() >= 12 ? 'PM' : 'AM'
  );
  const [useExactClock, setUseExactClock] = useState(true);
  const [remYear, setRemYear] = useState(() => new Date().getFullYear());
  const [remMonth, setRemMonth] = useState(() => new Date().getMonth() + 1);
  const [remDay, setRemDay] = useState(() => new Date().getDate());
  const [remFilter, setRemFilter] = useState<'all' | 'today' | 'upcoming' | 'done'>('all');
  const [repeatCount, setRepeatCount] = useState(1);
  const [alertStyle, setAlertStyle] = useState<AlertStyle>('alarm');

  // Plan modal state
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planPeriodFilter, setPlanPeriodFilter] = useState<'all' | PlanPeriod>('all');
  const [planTitle, setPlanTitle] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planAmount, setPlanAmount] = useState('');
  const [planPeriod, setPlanPeriod] = useState<PlanPeriod>('monthly');
  const [planLabel, setPlanLabel] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // Savings Goals state
  interface SavingsGoal {
    id: string;
    name: string;
    targetAmount: number;
    savedAmount: number;
    color: string;
    icon: string;
    note: string;
  }
  const GOAL_COLORS = ['#EC4899', '#007AFF', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#06B6D4'];
  const GOAL_ICONS = ['car', 'home', 'plane', 'phone', 'grad', 'heart', 'bag', 'briefcase', 'gift', 'target', 'wallet', 'gem'];

  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalColor, setGoalColor] = useState('#EC4899');
  const [goalIcon, setGoalIcon] = useState('car');
  const [goalNote, setGoalNote] = useState('');
  const [topUpGoal, setTopUpGoal] = useState<SavingsGoal | null>(null);
  const [topUpAmount, setTopUpAmount] = useState('');

  const goalsKey = user ? `@jzdanakam_goals_${user.id}` : '@jzdanakam_goals';

  useEffect(() => {
    AsyncStorage.getItem(goalsKey)
      .then((raw) => {
        if (raw) setGoals(JSON.parse(raw) as SavingsGoal[]);
        else setGoals([]);
      })
      .catch(() => {});
  }, [goalsKey]);

  const persistGoals = async (next: SavingsGoal[]) => {
    setGoals(next);
    await AsyncStorage.setItem(goalsKey, JSON.stringify(next)).catch(() => {});
  };

  const handleSaveGoal = async () => {
    const tgt = parseFloat(goalTarget || '0') || 0;
    const svd = parseFloat(goalSaved || '0') || 0;
    if (!goalName.trim() || tgt <= 0) {
      Alert.alert(t('fillAllFields'));
      return;
    }
    const item: SavingsGoal = {
      id: `goal_${Date.now()}`,
      name: goalName.trim(),
      targetAmount: tgt,
      savedAmount: svd,
      color: goalColor,
      icon: goalIcon,
      note: goalNote.trim(),
    };
    await persistGoals([item, ...goals]);
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('');
    setGoalNote('');
    setGoalModalOpen(false);
  };

  const renderGoalIcon = (icon: string, size = 18, color = '#FFFFFF') => {
    const props = { size, color };
    switch (icon) {
      case 'car': return <Car {...props} />;
      case 'home': return <Home {...props} />;
      case 'plane': return <Plane {...props} />;
      case 'phone': return <Smartphone {...props} />;
      case 'grad': return <GraduationCap {...props} />;
      case 'heart': return <HeartPulse {...props} />;
      case 'bag': return <ShoppingBag {...props} />;
      case 'briefcase': return <Briefcase {...props} />;
      case 'gift': return <Gift {...props} />;
      case 'wallet': return <Wallet {...props} />;
      case 'gem': return <Gem {...props} />;
      default: return <Target {...props} />;
    }
  };

  // Monthly category limits state
  const [limitsModalOpen, setLimitsModalOpen] = useState(false);
  const [monthlyLimits, setMonthlyLimits] = useState<
    Record<string, { enabled: boolean; amount: string }>
  >({});
  const limitsKey = user ? `@jzdanakam_monthly_limits_${user.id}` : '@jzdanakam_monthly_limits';

  useEffect(() => {
    AsyncStorage.getItem(limitsKey)
      .then((raw) => {
        if (raw) setMonthlyLimits(JSON.parse(raw));
        else setMonthlyLimits({});
      })
      .catch(() => {});
  }, [limitsKey]);

  const saveMonthlyLimits = async (
    next: Record<string, { enabled: boolean; amount: string }>
  ) => {
    setMonthlyLimits(next);
    await AsyncStorage.setItem(limitsKey, JSON.stringify(next)).catch(() => {});
  };

  const activeLimitsList = useMemo(
    () =>
      MONTHLY_LIMIT_CATEGORIES.filter(
        (cat) => monthlyLimits[cat.id]?.enabled
      ),
    [monthlyLimits]
  );

  const renderCategoryIcon = (icon: MonthlyLimitCategory['icon']) => {
    const props = { size: 19, color: '#FFFFFF' };
    switch (icon) {
      case 'utensils': return <Utensils {...props} />;
      case 'bus': return <Bus {...props} />;
      case 'fuel': return <Fuel {...props} />;
      case 'grid': return <LayoutGrid {...props} />;
      case 'heart': return <HeartPulse {...props} />;
      case 'sparkles': return <Sparkles {...props} />;
      case 'bag': return <ShoppingBag {...props} />;
      case 'flame': return <Flame {...props} />;
      case 'wifi': return <Wifi {...props} />;
      case 'book': return <BookOpen {...props} />;
      case 'zap': return <Zap {...props} />;
      case 'monitor': return <Monitor {...props} />;
      case 'gift': return <Gift {...props} />;
      case 'receipt': return <Receipt {...props} />;
      case 'baby': return <Baby {...props} />;
      case 'film': return <Film {...props} />;
      case 'briefcase': return <Briefcase {...props} />;
      case 'paw': return <PawPrint {...props} />;
      case 'key': return <KeyRound {...props} />;
      case 'megaphone': return <Megaphone {...props} />;
      case 'phone': return <Phone {...props} />;
      case 'plane': return <Plane {...props} />;
    }
  };

  const filteredPlans = useMemo(() => {
    if (planPeriodFilter === 'all') return plans;
    return plans.filter((p) => p.period === planPeriodFilter);
  }, [plans, planPeriodFilter]);

  const completedPlansCount = useMemo(
    () => filteredPlans.filter((p) => p.isCompleted).length,
    [filteredPlans]
  );

  const handleSaveReminder = async () => {
    if (!remTitle.trim()) {
      Alert.alert(t('fillAllFields'));
      return;
    }

    const triggerDate = new Date();
    if (useExactClock) {
      let h24 = customHour % 12;
      if (customAmPm === 'PM') h24 += 12;
      const maxDaysInMonth = new Date(remYear, remMonth, 0).getDate();
      const safeDay = Math.min(remDay, maxDaysInMonth);
      triggerDate.setFullYear(remYear, remMonth - 1, safeDay);
      triggerDate.setHours(h24, customMin, 0, 0);
      if (triggerDate.getTime() <= Date.now()) {
        Alert.alert(
          t('remindersTitle'),
          language === 'ku'
            ? 'تکایە کات و بەروارێکی داهاتوو هەڵبژێرە.'
            : language === 'ar'
            ? 'يرجى اختيار تاريخ ووقت في المستقبل.'
            : 'Please select a future date and time.'
        );
        return;
      }
    } else {
      triggerDate.setMinutes(triggerDate.getMinutes() + delayMinutes);
    }

    const amt = parseFloat(remAmount.replace(/,/g, '')) || 0;
    await createReminder({
      title: remTitle,
      note: remNote,
      amount: amt,
      triggerAt: triggerDate.toISOString(),
      repeatCount,
      alertStyle,
    });
    await scheduleReminderNotifications(remTitle, remNote, amt, triggerDate, repeatCount, alertStyle);

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setRemTitle('');
    setRemNote('');
    setRemAmount('');
    setRemModalOpen(false);
  };

  const handleSavePlan = async () => {
    if (!planTitle.trim()) {
      Alert.alert(t('fillAllFields'));
      return;
    }
    const amt = parseFloat(planAmount.replace(/,/g, '')) || 0;
    await createPlan({
      title: planTitle,
      description: planDesc,
      targetAmount: amt,
      period: planPeriod,
      periodLabel: planLabel || (planPeriod === 'yearly' ? String(new Date().getFullYear()) : ''),
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setPlanTitle('');
    setPlanDesc('');
    setPlanAmount('');
    setPlanModalOpen(false);
  };

  const formatTrigger12h = (iso: string) => {
    const d = new Date(iso);
    const h = d.getHours();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${d.toISOString().slice(0, 10)} • ${String(h12).padStart(2, '0')}:${String(
      d.getMinutes()
    ).padStart(2, '0')} ${ampm}`;
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <ResponsiveContainer>
        {/* Header */}
        <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Text style={[styles.pageTitle, { color: theme.text }]}>{t('remindersTitle')}</Text>
          <Pressable
            onPress={() =>
              section === 'reminders' ? setRemModalOpen(true) : setPlanModalOpen(true)
            }
            style={[styles.addBtn, { backgroundColor: theme.primary }]}
          >
            <Plus size={15} color="#FFFFFF" />
            <Text style={styles.addBtnText}>
              {section === 'reminders' ? t('addReminder') : t('addPlan')}
            </Text>
          </Pressable>
        </View>

        {/* Two Distinct Sections Switcher */}
        <GlassCard style={styles.segmentCard}>
          <View style={[styles.segmentRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {(
              [
                {
                  id: 'reminders',
                  label: t('remindersTab'),
                  icon: (c: string) => <BellRing size={15} color={c} />,
                },
                {
                  id: 'plans',
                  label: t('plansTab'),
                  icon: (c: string) => <CalendarCheck size={15} color={c} />,
                },
              ] as const
            ).map((item) => {
              const active = section === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSection(item.id)}
                  style={[
                    styles.segmentBtn,
                    { flexDirection: rtl ? 'row-reverse' : 'row' },
                    active && { backgroundColor: theme.primary },
                  ]}
                >
                  {item.icon(active ? '#FFFFFF' : theme.text)}
                  <Text
                    style={{
                      color: active ? '#FFFFFF' : theme.text,
                      fontFamily: FONTS.bold,
                      fontSize: 13,
                      lineHeight: 20,
                    }}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassCard>

        {section === 'reminders' ? (
          <>
            {reminders.length > 0 && (
              <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 12 }]}>
                {(
                  [
                    { id: 'all', label: language === 'ku' ? 'هەموو' : language === 'ar' ? 'الكل' : 'All' },
                    { id: 'today', label: language === 'ku' ? 'ئەمڕۆ' : language === 'ar' ? 'اليوم' : 'Today' },
                    { id: 'upcoming', label: language === 'ku' ? 'داهاتوو' : language === 'ar' ? 'القادم' : 'Upcoming' },
                    { id: 'done', label: language === 'ku' ? 'تەواوبوو' : language === 'ar' ? 'مكتمل' : 'Done' },
                  ] as const
                ).map((f) => {
                  const active = remFilter === f.id;
                  return (
                    <Pressable
                      key={f.id}
                      onPress={() => setRemFilter(f.id)}
                      style={[
                        styles.presetPill,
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
              </View>
            )}
            {(() => {
              const now = new Date();
              const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
              const filteredRems = reminders.filter((r) => {
                if (remFilter === 'done') return r.isDone;
                if (remFilter === 'today') {
                  const rd = new Date(r.triggerAt);
                  const rKey = `${rd.getFullYear()}-${String(rd.getMonth() + 1).padStart(2, '0')}-${String(rd.getDate()).padStart(2, '0')}`;
                  return rKey === todayKey && !r.isDone;
                }
                if (remFilter === 'upcoming') return !r.isDone && new Date(r.triggerAt).getTime() >= Date.now();
                return true;
              });
              if (filteredRems.length === 0) {
                return (
                  <GlassCard>
                    <View style={styles.emptyInner}>
                      <BellRing size={32} color={theme.textMuted} style={{ marginBottom: 8 }} />
                      <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                        {t('noReminders')}
                      </Text>
                    </View>
                  </GlassCard>
                );
              }
              return filteredRems.map((rem) => (
              <GlassCard key={rem.id} style={styles.itemCard}>
                <View style={[styles.itemTop, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <Pressable onPress={() => toggleReminder(rem.id)} style={{ padding: 2 }}>
                    <CheckCircle2
                      size={22}
                      color={rem.isDone ? theme.success : theme.textMuted}
                    />
                  </Pressable>

                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      style={[
                        styles.itemTitle,
                        {
                          color: rem.isDone ? theme.textMuted : theme.text,
                          textDecorationLine: rem.isDone ? 'line-through' : 'none',
                          textAlign: rtl ? 'right' : 'left',
                        },
                      ]}
                    >
                      {rem.title}
                    </Text>

                    {!!rem.note && (
                      <Text
                        style={[
                          styles.itemDesc,
                          { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                        ]}
                      >
                        {rem.note}
                      </Text>
                    )}

                    <View style={[styles.badgeRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <View style={[styles.miniTag, { backgroundColor: theme.primarySoft }]}>
                        <Clock size={11} color={theme.primary} />
                        <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 11 }}>
                          {formatTrigger12h(rem.triggerAt)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.miniTag,
                          {
                            backgroundColor:
                              rem.alertStyle === 'alarm' ? theme.warningSoft : theme.infoSoft,
                          },
                        ]}
                      >
                        {rem.alertStyle === 'alarm' ? (
                          <AlarmClock size={11} color={theme.warning} />
                        ) : (
                          <Bell size={11} color={theme.info} />
                        )}
                        <Text
                          style={{
                            color: rem.alertStyle === 'alarm' ? theme.warning : theme.info,
                            fontFamily: FONTS.bold,
                            fontSize: 11,
                          }}
                        >
                          {rem.repeatCount}x
                        </Text>
                      </View>
                      {rem.amount > 0 && (
                        <View style={[styles.miniTag, { backgroundColor: theme.successSoft }]}>
                          <Text style={{ color: theme.success, fontFamily: FONTS.bold, fontSize: 11 }}>
                            {formatMoney(rem.amount, systemCurrency)}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  <Pressable onPress={() => removeReminder(rem.id)} style={{ padding: 4 }}>
                    <Trash2 size={17} color={theme.danger} />
                  </Pressable>
                </View>
              </GlassCard>
              ));
            })()}
          </>
        ) : (
          <>
            {/* Monthly / Yearly Filter & Progress */}
            <View style={[styles.planFilterRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              {(
                [
                  { id: 'all', label: t('filterAll') },
                  { id: 'monthly', label: t('planMonthly') },
                  { id: 'yearly', label: t('planYearly') },
                ] as { id: 'all' | PlanPeriod; label: string }[]
              ).map((f) => {
                const active = planPeriodFilter === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => setPlanPeriodFilter(f.id)}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? theme.primary : theme.glassBg,
                        borderColor: active ? theme.primary : theme.glassBorder,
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
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Savings Goals Entry Card + Active Goals */}
            <GlassCard style={styles.itemCard}>
              <View style={[styles.itemTop, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
                <View style={[styles.catIconCircle, { backgroundColor: '#EC4899' }]}>
                  <Target size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.itemTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                    {language === 'ku'
                      ? 'ئامانجە داراییەکان (Goals)'
                      : language === 'ar'
                      ? 'الأهداف المالية'
                      : 'Financial Goals'}
                  </Text>
                  <Text style={[styles.itemDesc, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                    {language === 'ku'
                      ? `${goals.length} ئامانج تۆمار کراوە`
                      : language === 'ar'
                      ? `${goals.length} أهداف مسجلة`
                      : `${goals.length} goals tracked`}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setGoalModalOpen(true)}
                  style={[styles.addBtn, { backgroundColor: '#EC4899' }]}
                >
                  <Plus size={14} color="#FFFFFF" />
                  <Text style={styles.addBtnText}>
                    {language === 'ku' ? 'ئامانجی نوێ' : language === 'ar' ? 'هدف جديد' : 'New Goal'}
                  </Text>
                </Pressable>
              </View>

              {goals.length > 0 && (
                <View style={{ marginTop: 12, gap: 10 }}>
                  {goals.map((g) => {
                    const pct = Math.min(100, Math.round((g.savedAmount / Math.max(1, g.targetAmount)) * 100));
                    const rem = Math.max(0, g.targetAmount - g.savedAmount);
                    return (
                      <View
                        key={g.id}
                        style={[
                          styles.goalBox,
                          { backgroundColor: theme.inputBg, borderColor: g.color + '44' },
                        ]}
                      >
                        <View style={[styles.itemTop, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
                          <View style={[styles.catIconCircle, { backgroundColor: g.color, width: 34, height: 34, borderRadius: 17 }]}>
                            {renderGoalIcon(g.icon, 16, '#FFFFFF')}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.itemTitle, { color: theme.text, fontSize: 15, textAlign: rtl ? 'right' : 'left' }]}>
                              {g.name}
                            </Text>
                            <Text style={{ color: theme.textSecondary, fontFamily: FONTS.regular, fontSize: 12, textAlign: rtl ? 'right' : 'left' }}>
                              {formatMoney(g.savedAmount, systemCurrency)} / {formatMoney(g.targetAmount, systemCurrency)} ({pct}%)
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => {
                              setTopUpGoal(g);
                              setTopUpAmount('');
                            }}
                            style={[styles.miniTag, { backgroundColor: g.color + '22', borderColor: g.color + '55', borderWidth: 1 }]}
                          >
                            <Text style={{ color: g.color, fontFamily: FONTS.bold, fontSize: 11 }}>+ پاشەکەوت</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => persistGoals(goals.filter((x) => x.id !== g.id))}
                            style={{ padding: 4 }}
                          >
                            <Trash2 size={15} color={theme.danger} />
                          </Pressable>
                        </View>
                        <View style={[styles.progTrack, { backgroundColor: theme.glassBg, marginTop: 8 }]}>
                          <View
                            style={[
                              styles.progFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: g.color,
                                alignSelf: rtl ? 'flex-end' : 'flex-start',
                              },
                            ]}
                          />
                        </View>
                        {rem > 0 && (
                          <Text style={{ color: theme.textMuted, fontFamily: FONTS.regular, fontSize: 11, marginTop: 4, textAlign: rtl ? 'right' : 'left' }}>
                            {language === 'ku' ? `ماوە: ${formatMoney(rem, systemCurrency)}` : `Left: ${formatMoney(rem, systemCurrency)}`}
                            {g.note ? ` • ${g.note}` : ''}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}
            </GlassCard>

            {/* Monthly Category Limits Entry Card */}
            <GlassCard onPress={() => setLimitsModalOpen(true)} style={styles.itemCard}>
              <View style={[styles.itemTop, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center' }]}>
                <View style={[styles.catIconCircle, { backgroundColor: theme.primary }]}>
                  <SlidersHorizontal size={18} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.itemTitle, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                    {language === 'ku'
                      ? 'سنووری مانگانەی هاوپۆلەکان'
                      : language === 'ar'
                      ? 'الحد الشهري للفئات'
                      : 'Monthly Category Limits'}
                  </Text>
                  <Text style={[styles.itemDesc, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                    {language === 'ku'
                      ? `${activeLimitsList.length} هاوپۆل چالاک کراوە • دەست بنێ بۆ هەڵبژاردن`
                      : language === 'ar'
                      ? `${activeLimitsList.length} فئات مفعلة • اضغط للاختيار`
                      : `${activeLimitsList.length} active • Tap to configure`}
                  </Text>
                </View>
              </View>

              {activeLimitsList.length > 0 && (
                <View style={[styles.badgeRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 10 }]}>
                  {activeLimitsList.map((cat) => {
                    const amt = Number(monthlyLimits[cat.id]?.amount || 0);
                    return (
                      <View
                        key={cat.id}
                        style={[
                          styles.miniTag,
                          { backgroundColor: `${cat.color}22`, borderColor: `${cat.color}55`, borderWidth: 1 },
                        ]}
                      >
                        <Text style={{ color: cat.color, fontFamily: FONTS.bold, fontSize: 11 }}>
                          {cat.label[language]}: {amt > 0 ? formatMoney(amt, systemCurrency) : '0'}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </GlassCard>

            {filteredPlans.length > 0 && (
              <GlassCard strong style={styles.progressCard}>
                <View style={[styles.progHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 14 }}>
                    {t('completedBadge')}
                  </Text>
                  <Text style={{ color: theme.success, fontFamily: FONTS.bold, fontSize: 14 }}>
                    {completedPlansCount} / {filteredPlans.length}
                  </Text>
                </View>
                <View style={[styles.progTrack, { backgroundColor: theme.inputBg }]}>
                  <View
                    style={[
                      styles.progFill,
                      {
                        width: `${Math.round((completedPlansCount / filteredPlans.length) * 100)}%`,
                        backgroundColor: theme.success,
                        alignSelf: rtl ? 'flex-end' : 'flex-start',
                      },
                    ]}
                  />
                </View>
              </GlassCard>
            )}

            {filteredPlans.length === 0 ? (
              <GlassCard>
                <View style={styles.emptyInner}>
                  <CalendarCheck size={32} color={theme.textMuted} style={{ marginBottom: 8 }} />
                  <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                    {t('noPlans')}
                  </Text>
                </View>
              </GlassCard>
            ) : (
              filteredPlans.map((pln) => (
                <GlassCard key={pln.id} style={styles.itemCard}>
                  <View style={[styles.itemTop, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={[styles.badgeRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                        <View style={[styles.miniTag, { backgroundColor: theme.primarySoft }]}>
                          <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 11 }}>
                            {pln.period === 'monthly' ? t('planMonthly') : t('planYearly')} • {pln.periodLabel}
                          </Text>
                        </View>
                        {pln.targetAmount > 0 && (
                          <View style={[styles.miniTag, { backgroundColor: theme.warningSoft }]}>
                            <Text style={{ color: theme.warning, fontFamily: FONTS.bold, fontSize: 11 }}>
                              {formatMoney(pln.targetAmount, systemCurrency)}
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text
                        style={[
                          styles.itemTitle,
                          {
                            color: pln.isCompleted ? theme.success : theme.text,
                            textAlign: rtl ? 'right' : 'left',
                          },
                        ]}
                      >
                        {pln.title}
                      </Text>

                      {!!pln.description && (
                        <Text
                          style={[
                            styles.itemDesc,
                            { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                          ]}
                        >
                          {pln.description}
                        </Text>
                      )}
                    </View>

                    <Pressable onPress={() => removePlan(pln.id)} style={{ padding: 4 }}>
                      <Trash2 size={17} color={theme.danger} />
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      togglePlan(pln.id);
                    }}
                    style={[
                      styles.completeBtn,
                      {
                        backgroundColor: pln.isCompleted ? theme.success : theme.inputBg,
                        borderColor: pln.isCompleted ? theme.success : theme.glassBorder,
                        flexDirection: rtl ? 'row-reverse' : 'row',
                      },
                    ]}
                  >
                    <CheckCircle2 size={16} color={pln.isCompleted ? '#FFFFFF' : theme.success} />
                    <Text
                      style={{
                        color: pln.isCompleted ? '#FFFFFF' : theme.text,
                        fontFamily: FONTS.bold,
                        fontSize: 13,
                      }}
                    >
                      {pln.isCompleted ? t('completedBadge') : t('markCompleted')}
                    </Text>
                  </Pressable>
                </GlassCard>
              ))
            )}
          </>
        )}
      </ResponsiveContainer>

      {/* Add Reminder Modal */}
      <Modal
        visible={remModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setRemModalOpen(false)}
      >
        <LiquidBackground>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={{ marginHorizontal: -16 }}>
              <ModalHeaderBar title={t('addReminder')} onClose={() => setRemModalOpen(false)} />
            </View>
            <GlassCard strong style={styles.formCard}>
              <TextInput
                value={remTitle}
                onChangeText={setRemTitle}
                placeholder={t('reminderTitle')}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.field,
                  { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                ]}
              />
              <InlineAmountKeypad
                value={remAmount}
                onChange={setRemAmount}
                placeholder={`${t('amount')} (${systemCurrency})`}
              />
              <TextInput
                value={remNote}
                onChangeText={setRemNote}
                multiline
                placeholder={t('notePlaceholder')}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.noteArea,
                  { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                ]}
              />
            </GlassCard>

            {/* Timer / Exact Time Selector */}
            <GlassCard style={styles.formCard}>
              <Text style={[styles.secLabel, { color: theme.text, textAlign: rtl ? 'right' : 'left' }]}>
                {t('reminderTime')}
              </Text>

              <View style={[styles.modeRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Pressable
                  onPress={() => setUseExactClock(false)}
                  style={[
                    styles.modeChip,
                    { backgroundColor: !useExactClock ? theme.primary : theme.inputBg, borderColor: theme.glassBorder },
                  ]}
                >
                  <Text style={{ color: !useExactClock ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                    {t('minutesFromNow')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setUseExactClock(true)}
                  style={[
                    styles.modeChip,
                    { backgroundColor: useExactClock ? theme.primary : theme.inputBg, borderColor: theme.glassBorder },
                  ]}
                >
                  <Text style={{ color: useExactClock ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                    {t('customTimeLabel')}
                  </Text>
                </Pressable>
              </View>

              {!useExactClock ? (
                <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  {[1, 5, 15, 30, 60, 180].map((m) => {
                    const active = delayMinutes === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() => setDelayMinutes(m)}
                        style={[
                          styles.presetPill,
                          {
                            backgroundColor: active ? theme.primary : theme.inputBg,
                            borderColor: active ? theme.primary : theme.glassBorder,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                          +{m >= 60 ? `${m / 60}h` : `${m}m`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <View style={{ gap: 10, marginTop: 4 }}>
                  {/* Quick Date Presets */}
                  <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                    {[
                      { label: language === 'ku' ? 'ئەمڕۆ' : language === 'ar' ? 'اليوم' : 'Today', addDays: 0 },
                      { label: language === 'ku' ? 'سبەینێ' : language === 'ar' ? 'غداً' : 'Tomorrow', addDays: 1 },
                      { label: language === 'ku' ? '+٧ ڕۆژ' : language === 'ar' ? '+٧ أيام' : '+7d', addDays: 7 },
                      { label: language === 'ku' ? '+١ مانگ' : language === 'ar' ? '+شهر' : '+1m', addDays: 30 },
                    ].map((preset) => (
                      <Pressable
                        key={preset.label}
                        onPress={() => {
                          const d = new Date();
                          d.setDate(d.getDate() + preset.addDays);
                          setRemYear(d.getFullYear());
                          setRemMonth(d.getMonth() + 1);
                          setRemDay(d.getDate());
                        }}
                        style={[
                          styles.presetPill,
                          { backgroundColor: theme.inputBg, borderColor: theme.glassBorder },
                        ]}
                      >
                        <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 12 }}>
                          {preset.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  {/* Kurdish Calendar Table */}
                  {(() => {
                    const weekDays =
                      language === 'ku'
                        ? ['شەممە', '١ شەمە', '٢ شەمە', '٣ شەمە', '٤ شەمە', '٥ شەمە', 'هەینی']
                        : language === 'ar'
                        ? ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة']
                        : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
                    const monthTitle = `${remYear} / ${String(remMonth).padStart(2, '0')}`;

                    const daysInMonth = new Date(remYear, remMonth, 0).getDate();
                    const safeDay = Math.min(remDay, daysInMonth);
                    // Saturday-first offset: JS getDay() is 0=Sun..6=Sat => (getDay() + 1) % 7 makes Sat=0
                    const firstOffset = (new Date(remYear, remMonth - 1, 1).getDay() + 1) % 7;
                    const todayObj = new Date();
                    const todayYear = todayObj.getFullYear();
                    const todayMonth = todayObj.getMonth() + 1;
                    const todayDate = todayObj.getDate();
                    const isCurrentMonth = todayYear === remYear && todayMonth === remMonth;
                    const canGoPrevMonth =
                      remYear > todayYear || (remYear === todayYear && remMonth > todayMonth);

                    const isCandidateFuture = (
                      y: number,
                      m: number,
                      d: number,
                      h12: number,
                      min: number,
                      ampm: 'AM' | 'PM'
                    ) => {
                      let h24 = h12 % 12;
                      if (ampm === 'PM') h24 += 12;
                      const cand = new Date(y, m - 1, d, h24, min, 0, 0);
                      return cand.getTime() > Date.now();
                    };

                    const ensureFutureTimeForDate = (y: number, m: number, d: number) => {
                      if (!isCandidateFuture(y, m, d, customHour, customMin, customAmPm)) {
                        const nxt = new Date(Date.now() + 5 * 60000);
                        const h = nxt.getHours();
                        setCustomHour(h % 12 === 0 ? 12 : h % 12);
                        setCustomMin(nxt.getMinutes());
                        setCustomAmPm(h >= 12 ? 'PM' : 'AM');
                      }
                    };

                    const cells: Array<number | null> = [];
                    for (let i = 0; i < firstOffset; i += 1) cells.push(null);
                    for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
                    while (cells.length % 7 !== 0) cells.push(null);

                    const goPrevMonth = () => {
                      if (!canGoPrevMonth) return;
                      let targetYear = remYear;
                      let targetMonth = remMonth - 1;
                      if (targetMonth < 1) {
                        targetMonth = 12;
                        targetYear = Math.max(todayYear, remYear - 1);
                      }
                      setRemYear(targetYear);
                      setRemMonth(targetMonth);
                      if (targetYear === todayYear && targetMonth === todayMonth && remDay < todayDate) {
                        setRemDay(todayDate);
                        ensureFutureTimeForDate(targetYear, targetMonth, todayDate);
                      }
                    };
                    const goNextMonth = () => {
                      if (remMonth >= 12) {
                        setRemMonth(1);
                        setRemYear((y) => y + 1);
                      } else {
                        setRemMonth((m) => m + 1);
                      }
                    };

                    const prevHourVal = customHour <= 1 ? 12 : customHour - 1;
                    const nextHourVal = customHour >= 12 ? 1 : customHour + 1;
                    const prevMinVal = customMin <= 0 ? 59 : customMin - 1;
                    const nextMinVal = customMin >= 59 ? 0 : customMin + 1;
                    const toggledAmPm: 'AM' | 'PM' = customAmPm === 'AM' ? 'PM' : 'AM';
                    const canDecHour = isCandidateFuture(remYear, remMonth, safeDay, prevHourVal, customMin, customAmPm);
                    const canIncHour = isCandidateFuture(remYear, remMonth, safeDay, nextHourVal, customMin, customAmPm);
                    const canDecMin = isCandidateFuture(remYear, remMonth, safeDay, customHour, prevMinVal, customAmPm);
                    const canIncMin = isCandidateFuture(remYear, remMonth, safeDay, customHour, nextMinVal, customAmPm);
                    const canToggleAmPm = isCandidateFuture(remYear, remMonth, safeDay, customHour, customMin, toggledAmPm);

                    return (
                      <View
                        style={{
                          borderRadius: 16,
                          borderWidth: 1,
                          borderColor: theme.glassBorder,
                          backgroundColor: theme.inputBg,
                          padding: 12,
                          gap: 10,
                        }}
                      >
                        {/* Month Header */}
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <Pressable
                            onPress={goPrevMonth}
                            disabled={!canGoPrevMonth}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 11,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: theme.glassBg,
                              borderWidth: 1,
                              borderColor: theme.glassBorder,
                              opacity: canGoPrevMonth ? 1 : 0.3,
                            }}
                          >
                            <ChevronLeft size={18} color={theme.primary} />
                          </Pressable>

                          <Text style={{ fontFamily: FONTS.bold, fontSize: 15, color: theme.text }}>
                            {monthTitle}
                          </Text>

                          <Pressable
                            onPress={goNextMonth}
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 11,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: theme.glassBg,
                              borderWidth: 1,
                              borderColor: theme.glassBorder,
                            }}
                          >
                            <ChevronRight size={18} color={theme.primary} />
                          </Pressable>
                        </View>

                        {/* Weekday Table Header */}
                        <View
                          style={{
                            flexDirection: rtl ? 'row-reverse' : 'row',
                            borderBottomWidth: 1,
                            borderBottomColor: theme.glassBorder,
                            paddingBottom: 6,
                          }}
                        >
                          {weekDays.map((wd) => (
                            <View key={wd} style={{ width: '14.285%', alignItems: 'center' }}>
                              <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                style={{
                                  fontFamily: FONTS.bold,
                                  fontSize: 10.5,
                                  color: theme.textSecondary,
                                }}
                              >
                                {wd}
                              </Text>
                            </View>
                          ))}
                        </View>

                        {/* Calendar Grid */}
                        <View
                          style={{
                            flexDirection: rtl ? 'row-reverse' : 'row',
                            flexWrap: 'wrap',
                            rowGap: 6,
                          }}
                        >
                          {cells.map((dayNum, idx) => {
                            if (dayNum === null) {
                              return <View key={`empty-${idx}`} style={{ width: '14.285%', height: 38 }} />;
                            }
                            const isPastDay =
                              remYear < todayYear ||
                              (remYear === todayYear && remMonth < todayMonth) ||
                              (isCurrentMonth && dayNum < todayDate);
                            const isSelected = dayNum === safeDay && !isPastDay;
                            const isToday = isCurrentMonth && dayNum === todayDate;
                            return (
                              <View
                                key={`day-${dayNum}`}
                                style={{ width: '14.285%', alignItems: 'center', justifyContent: 'center' }}
                              >
                                <Pressable
                                  disabled={isPastDay}
                                  onPress={() => {
                                    setRemDay(dayNum);
                                    ensureFutureTimeForDate(remYear, remMonth, dayNum);
                                  }}
                                  style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: 11,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    opacity: isPastDay ? 0.25 : 1,
                                    backgroundColor: isSelected
                                      ? theme.primary
                                      : isToday
                                      ? theme.primarySoft
                                      : 'transparent',
                                    borderWidth: isToday && !isSelected ? 1 : 0,
                                    borderColor: theme.primary,
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontFamily: FONTS.bold,
                                      fontSize: 13.5,
                                      color: isSelected
                                        ? '#FFFFFF'
                                        : isToday
                                        ? theme.primary
                                        : theme.text,
                                    }}
                                  >
                                    {dayNum}
                                  </Text>
                                </Pressable>
                              </View>
                            );
                          })}
                        </View>

                        {/* Compact Sleek Time Picker */}
                        <View
                          style={{
                            marginTop: 4,
                            paddingTop: 10,
                            borderTopWidth: 1,
                            borderTopColor: theme.glassBorder,
                            gap: 10,
                          }}
                        >

                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 10,
                              flexWrap: 'wrap',
                            }}
                          >
                            {/* Hour Box */}
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                paddingHorizontal: 8,
                                paddingVertical: 5,
                                borderRadius: 12,
                                backgroundColor: theme.glassBg,
                                borderWidth: 1,
                                borderColor: theme.glassBorder,
                              }}
                            >
                              <Pressable
                                disabled={!canDecHour}
                                onPress={() => canDecHour && setCustomHour(prevHourVal)}
                                style={{ paddingHorizontal: 6, paddingVertical: 2, opacity: canDecHour ? 1 : 0.28 }}
                              >
                                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 16 }}>-</Text>
                              </Pressable>
                              <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 18, minWidth: 26, textAlign: 'center' }}>
                                {String(customHour).padStart(2, '0')}
                              </Text>
                              <Pressable
                                disabled={!canIncHour}
                                onPress={() => canIncHour && setCustomHour(nextHourVal)}
                                style={{ paddingHorizontal: 6, paddingVertical: 2, opacity: canIncHour ? 1 : 0.28 }}
                              >
                                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 16 }}>+</Text>
                              </Pressable>
                            </View>

                            <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 18 }}>:</Text>

                            {/* Minute Box */}
                            <View
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                paddingHorizontal: 8,
                                paddingVertical: 5,
                                borderRadius: 12,
                                backgroundColor: theme.glassBg,
                                borderWidth: 1,
                                borderColor: theme.glassBorder,
                              }}
                            >
                              <Pressable
                                disabled={!canDecMin}
                                onPress={() => canDecMin && setCustomMin(prevMinVal)}
                                style={{ paddingHorizontal: 6, paddingVertical: 2, opacity: canDecMin ? 1 : 0.28 }}
                              >
                                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 16 }}>-</Text>
                              </Pressable>
                              <Text style={{ color: theme.text, fontFamily: FONTS.bold, fontSize: 18, minWidth: 26, textAlign: 'center' }}>
                                {String(customMin).padStart(2, '0')}
                              </Text>
                              <Pressable
                                disabled={!canIncMin}
                                onPress={() => canIncMin && setCustomMin(nextMinVal)}
                                style={{ paddingHorizontal: 6, paddingVertical: 2, opacity: canIncMin ? 1 : 0.28 }}
                              >
                                <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 16 }}>+</Text>
                              </Pressable>
                            </View>

                            {/* AM / PM Toggle */}
                            <Pressable
                              disabled={!canToggleAmPm}
                              onPress={() => canToggleAmPm && setCustomAmPm(toggledAmPm)}
                              style={[
                                styles.ampmBtn,
                                {
                                  backgroundColor: theme.primarySoft,
                                  paddingVertical: 8,
                                  paddingHorizontal: 14,
                                  opacity: canToggleAmPm ? 1 : 0.3,
                                },
                              ]}
                            >
                              <Text style={{ color: theme.primary, fontFamily: FONTS.bold, fontSize: 14 }}>
                                {customAmPm}
                              </Text>
                            </Pressable>
                          </View>

                          {/* Quick Minute Chips */}
                          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
                            {[0, 15, 30, 45].map((m) => {
                              const active = customMin === m;
                              const allowed = isCandidateFuture(remYear, remMonth, safeDay, customHour, m, customAmPm);
                              return (
                                <Pressable
                                  key={m}
                                  disabled={!allowed}
                                  onPress={() => allowed && setCustomMin(m)}
                                  style={{
                                    paddingHorizontal: 10,
                                    paddingVertical: 4,
                                    borderRadius: 10,
                                    backgroundColor: active ? theme.primary : theme.glassBg,
                                    borderWidth: 1,
                                    borderColor: active ? theme.primary : theme.glassBorder,
                                    opacity: allowed ? 1 : 0.28,
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontFamily: FONTS.bold,
                                      fontSize: 11,
                                      color: active ? '#FFFFFF' : theme.textSecondary,
                                    }}
                                  >
                                    :{String(m).padStart(2, '0')}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                    );
                  })()}
                </View>
              )}

              {/* Repeat Count */}
              <Text style={[styles.secLabel, { color: theme.text, marginTop: 14, textAlign: rtl ? 'right' : 'left' }]}>
                {t('repeatCount')}
              </Text>
              <View style={[styles.presetRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {[1, 2, 3, 5, 10].map((cnt) => {
                  const active = repeatCount === cnt;
                  return (
                    <Pressable
                      key={cnt}
                      onPress={() => setRepeatCount(cnt)}
                      style={[
                        styles.presetPill,
                        {
                          backgroundColor: active ? theme.primary : theme.inputBg,
                          borderColor: active ? theme.primary : theme.glassBorder,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                        {cnt} {t('timesLabel')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Alert Style: Notification vs Alarm/Ring */}
              <Text style={[styles.secLabel, { color: theme.text, marginTop: 14, textAlign: rtl ? 'right' : 'left' }]}>
                {t('alertType')}
              </Text>
              <View style={[styles.modeRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {(
                  [
                    { id: 'notification', label: t('alertNotification'), icon: <Bell size={15} color={alertStyle === 'notification' ? '#FFFFFF' : theme.text} /> },
                    { id: 'alarm', label: t('alertAlarm'), icon: <AlarmClock size={15} color={alertStyle === 'alarm' ? '#FFFFFF' : theme.text} /> },
                  ] as const
                ).map((st) => {
                  const active = alertStyle === st.id;
                  return (
                    <Pressable
                      key={st.id}
                      onPress={() => setAlertStyle(st.id)}
                      style={[
                        styles.modeChip,
                        {
                          flexDirection: rtl ? 'row-reverse' : 'row',
                          gap: 6,
                          backgroundColor: active ? theme.warning : theme.inputBg,
                          borderColor: theme.glassBorder,
                        },
                      ]}
                    >
                      {st.icon}
                      <Text style={{ color: active ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 12 }}>
                        {st.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </GlassCard>

            <Pressable onPress={handleSaveReminder} style={styles.saveWrap}>
              <LinearGradient
                colors={themeMode === 'dark' ? ['#38BDF8', '#2563EB'] : ['#007AFF', '#2563EB']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveBtn}
              >
                <Text style={styles.saveText}>{t('saveRecord')}</Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </LiquidBackground>
      </Modal>

      {/* Add Plan Modal */}
      <Modal
        visible={planModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setPlanModalOpen(false)}
      >
        <LiquidBackground>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={{ marginHorizontal: -16 }}>
              <ModalHeaderBar title={t('addPlan')} onClose={() => setPlanModalOpen(false)} />
            </View>
            <GlassCard strong style={styles.formCard}>
              <View style={[styles.modeRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 12 }]}>
                {(
                  [
                    { id: 'monthly', label: t('planMonthly') },
                    { id: 'yearly', label: t('planYearly') },
                  ] as const
                ).map((p) => {
                  const active = planPeriod === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        setPlanPeriod(p.id);
                        const d = new Date();
                        setPlanLabel(
                          p.id === 'yearly'
                            ? String(d.getFullYear())
                            : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
                        );
                      }}
                      style={[
                        styles.modeChip,
                        { backgroundColor: active ? theme.primary : theme.inputBg, borderColor: theme.glassBorder },
                      ]}
                    >
                      <Text style={{ color: active ? '#FFFFFF' : theme.text, fontFamily: FONTS.bold, fontSize: 13 }}>
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={planLabel}
                onChangeText={setPlanLabel}
                placeholder="2026-12 / 2026"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.field,
                  { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                ]}
              />
              <TextInput
                value={planTitle}
                onChangeText={setPlanTitle}
                placeholder={t('planTitle')}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.field,
                  { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                ]}
              />
              <InlineAmountKeypad
                value={planAmount}
                onChange={setPlanAmount}
                placeholder={t('planBudget')}
              />
              <TextInput
                value={planDesc}
                onChangeText={setPlanDesc}
                multiline
                placeholder={t('planDesc')}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.noteArea,
                  { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                ]}
              />
            </GlassCard>

            <Pressable onPress={handleSavePlan} style={styles.saveWrap}>
              <LinearGradient
                colors={themeMode === 'dark' ? ['#38BDF8', '#2563EB'] : ['#007AFF', '#2563EB']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveBtn}
              >
                <Text style={styles.saveText}>{t('saveRecord')}</Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </LiquidBackground>
      </Modal>

      {/* Monthly Category Limits Selection Modal */}
      <Modal
        visible={limitsModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setLimitsModalOpen(false)}
      >
        <LiquidBackground>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={{ marginHorizontal: -16 }}>
              <ModalHeaderBar
                title={
                  language === 'ku'
                    ? 'سنووری مانگانە'
                    : language === 'ar'
                    ? 'الحد الشهري'
                    : 'Monthly Limits'
                }
                onClose={() => setLimitsModalOpen(false)}
                leftAction={
                  <Pressable
                    onPress={() => {
                      saveMonthlyLimits(monthlyLimits);
                      setLimitsModalOpen(false);
                    }}
                    style={[styles.closeBtn, { backgroundColor: theme.primary, borderColor: theme.primary }]}
                  >
                    <Check size={18} color="#FFFFFF" />
                  </Pressable>
                }
              />
            </View>
            <GlassCard style={{ padding: 0 }}>
              {MONTHLY_LIMIT_CATEGORIES.map((cat, idx) => {
                const entry = monthlyLimits[cat.id] || { enabled: false, amount: '' };
                const isLast = idx === MONTHLY_LIMIT_CATEGORIES.length - 1;
                return (
                  <View
                    key={cat.id}
                    style={[
                      styles.limitRowWrap,
                      !isLast && { borderBottomWidth: 1, borderBottomColor: theme.glassBorder },
                    ]}
                  >
                    <View style={[styles.limitRowTop, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                      <View style={[styles.catIconCircle, { backgroundColor: cat.color }]}>
                        {renderCategoryIcon(cat.icon)}
                      </View>
                      <Text
                        style={[
                          styles.limitCatName,
                          { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                        ]}
                      >
                        {cat.label[language]}
                      </Text>
                      <Switch
                        value={entry.enabled}
                        onValueChange={(val) => {
                          Haptics.selectionAsync().catch(() => {});
                          saveMonthlyLimits({
                            ...monthlyLimits,
                            [cat.id]: { ...entry, enabled: val },
                          });
                        }}
                        trackColor={{ false: theme.glassBorder, true: theme.success }}
                        thumbColor="#FFFFFF"
                      />
                    </View>

                    {entry.enabled && (
                      <View style={{ marginTop: 10 }}>
                        <InlineAmountKeypad
                          value={entry.amount}
                          onChange={(amt) =>
                            saveMonthlyLimits({
                              ...monthlyLimits,
                              [cat.id]: { enabled: true, amount: amt },
                            })
                          }
                          placeholder={t('amount')}
                        />
                      </View>
                    )}
                  </View>
                );
              })}
            </GlassCard>
          </ScrollView>
        </LiquidBackground>
      </Modal>

      {/* Add New Financial Goal Modal */}
      <Modal
        visible={goalModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setGoalModalOpen(false)}
      >
        <LiquidBackground>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={{ marginHorizontal: -16 }}>
              <ModalHeaderBar
                title={
                  language === 'ku'
                    ? 'زیادکردنی ئامانجێکی نوێ'
                    : language === 'ar'
                    ? 'إضافة هدف جديد'
                    : 'Add New Goal'
                }
                onClose={() => setGoalModalOpen(false)}
              />
            </View>
            <GlassCard strong style={styles.formCard}>
              <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {language === 'ku' ? 'ناوی ئامانج' : language === 'ar' ? 'اسم الهدف' : 'Goal Name'}
              </Text>
              <TextInput
                value={goalName}
                onChangeText={setGoalName}
                placeholder={language === 'ku' ? 'نموونە: کڕینی ئۆتۆمبێل' : 'Goal name'}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.field,
                  { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                ]}
              />

              <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' }]}>
                {language === 'ku' ? 'بڕی ئامانج' : language === 'ar' ? 'مبلغ الهدف' : 'Target Amount'}
              </Text>
              <InlineAmountKeypad
                value={goalTarget}
                onChange={setGoalTarget}
                placeholder={language === 'ku' ? 'بڕی ئامانج' : 'Target'}
              />

              <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 4 }]}>
                {language === 'ku' ? 'بڕی پاشەکەوتکراو تا ئێستا' : language === 'ar' ? 'المبلغ المدخر حتى الآن' : 'Saved So Far'}
              </Text>
              <InlineAmountKeypad
                value={goalSaved}
                onChange={setGoalSaved}
                placeholder="0"
              />

              {/* Color Picker */}
              <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 6 }]}>
                {language === 'ku' ? 'ڕەنگ' : language === 'ar' ? 'اللون' : 'Color'}
              </Text>
              <View style={[styles.goalChipsRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {GOAL_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setGoalColor(c)}
                    style={[
                      styles.goalColorDot,
                      {
                        backgroundColor: c,
                        borderWidth: goalColor === c ? 3 : 0,
                        borderColor: '#FFFFFF',
                      },
                    ]}
                  />
                ))}
              </View>

              {/* Icon Picker */}
              <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 6 }]}>
                {language === 'ku' ? 'ئایکۆن' : language === 'ar' ? 'الأيقونة' : 'Icon'}
              </Text>
              <View style={[styles.goalChipsRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                {GOAL_ICONS.map((ic) => {
                  const active = goalIcon === ic;
                  return (
                    <Pressable
                      key={ic}
                      onPress={() => setGoalIcon(ic)}
                      style={[
                        styles.goalIconPick,
                        {
                          backgroundColor: active ? goalColor : theme.inputBg,
                          borderColor: active ? goalColor : theme.glassBorder,
                        },
                      ]}
                    >
                      {renderGoalIcon(ic, 18, active ? '#FFFFFF' : theme.text)}
                    </Pressable>
                  );
                })}
              </View>

              <Text style={[styles.subLabel, { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left', marginTop: 6 }]}>
                {language === 'ku' ? 'تێبینی' : language === 'ar' ? 'ملاحظة' : 'Note'}
              </Text>
              <TextInput
                value={goalNote}
                onChangeText={setGoalNote}
                multiline
                placeholder={language === 'ku' ? 'تێبینی بنووسە...' : 'Write a note...'}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.noteArea,
                  { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.glassBorder, textAlign: rtl ? 'right' : 'left' },
                ]}
              />
            </GlassCard>

            <Pressable onPress={handleSaveGoal} style={styles.saveWrap}>
              <LinearGradient
                colors={[goalColor, theme.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveBtn}
              >
                <Text style={styles.saveText}>
                  {language === 'ku' ? 'زیادکردن' : language === 'ar' ? 'إضافة' : 'Add Goal'}
                </Text>
              </LinearGradient>
            </Pressable>
          </ScrollView>
        </LiquidBackground>
      </Modal>

      {/* Quick Add Savings Modal */}
      <Modal
        visible={Boolean(topUpGoal)}
        transparent
        animationType="fade"
        onRequestClose={() => setTopUpGoal(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.68)', justifyContent: 'center', padding: 20 }}>
          <GlassCard strong style={{ maxWidth: 440, width: '100%', alignSelf: 'center' }}>
            <View style={[styles.modalHeader, { flexDirection: rtl ? 'row-reverse' : 'row', borderBottomWidth: 0, paddingHorizontal: 0, paddingTop: 0 }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>{topUpGoal?.name}</Text>
              <Pressable onPress={() => setTopUpGoal(null)}>
                <X size={20} color={theme.textMuted} />
              </Pressable>
            </View>
            <InlineAmountKeypad
              value={topUpAmount}
              onChange={setTopUpAmount}
              placeholder={t('amount')}
            />
            <Pressable
              onPress={async () => {
                if (!topUpGoal) return;
                const add = parseFloat(topUpAmount || '0') || 0;
                if (add <= 0) return;
                await persistGoals(
                  goals.map((g) =>
                    g.id === topUpGoal.id ? { ...g, savedAmount: g.savedAmount + add } : g
                  )
                );
                setTopUpGoal(null);
              }}
              style={[styles.saveBtn, { backgroundColor: topUpGoal?.color || theme.primary, marginTop: 14, borderRadius: 16 }]}
            >
              <Text style={styles.saveText}>+ {language === 'ku' ? 'زیادکردنی پاشەکەوت' : 'Add Savings'}</Text>
            </Pressable>
          </GlassCard>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 120 },
  header: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  pageTitle: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 32 },
  catIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  limitRowWrap: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  limitRowTop: {
    alignItems: 'center',
    gap: 12,
  },
  limitCatName: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 15,
  },
  goalBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  subLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12.5,
    marginBottom: 4,
  },
  goalChipsRow: {
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 4,
  },
  goalColorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  goalIconPick: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 15,
  },
  addBtnText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 12 },
  segmentCard: { marginBottom: 14, padding: 0 },
  segmentRow: { gap: 6 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyInner: { alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  emptyText: { fontFamily: FONTS.bold, fontSize: 15, textAlign: 'center' },
  itemCard: { marginBottom: 10 },
  itemTop: { alignItems: 'flex-start', gap: 10 },
  itemTitle: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 24 },
  itemDesc: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 20 },
  badgeRow: { flexWrap: 'wrap', gap: 6, marginTop: 4 },
  miniTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  planFilterRow: { gap: 8, marginBottom: 12 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  progressCard: { marginBottom: 12 },
  progHead: { justifyContent: 'space-between', marginBottom: 8 },
  progTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progFill: { height: '100%', borderRadius: 4 },
  completeBtn: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalHeader: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: { fontFamily: FONTS.bold, fontSize: 20 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalScroll: { padding: 16, paddingBottom: 40, gap: 14 },
  formCard: {},
  field: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
    marginBottom: 10,
  },
  noteArea: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: FONTS.regular,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  secLabel: { fontFamily: FONTS.bold, fontSize: 13, marginBottom: 8 },
  modeRow: { gap: 8, marginBottom: 10 },
  modeChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetRow: { flexWrap: 'wrap', gap: 8 },
  presetPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  clockPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  stepperBox: { alignItems: 'center', gap: 4 },
  stepBtn: { paddingHorizontal: 14, paddingVertical: 4 },
  clockNum: { fontFamily: FONTS.bold, fontSize: 24 },
  ampmBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  saveWrap: { borderRadius: 20, overflow: 'hidden' },
  saveBtn: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFFFFF', fontFamily: FONTS.bold, fontSize: 16 },
});
