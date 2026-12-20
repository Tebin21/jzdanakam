import React, { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { Moon, ShieldCheck, Sun } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { LiquidBackground } from '../components/LiquidGlass';
import {
  SVG_CREDIT_CARD,
  SVG_EWALLET_AMICO,
  SVG_EWALLET_BRO,
  SVG_WALLET_BRO,
} from '../data/onboardingSvgs';
import { FONTS } from '../theme/theme';
import { Language } from '../types';

interface SlideData {
  key: string;
  svg: string;
  tag: string;
  title: string;
  desc: string;
  note: string;
  badges: string[];
}

const SLIDE_COPY: Record<
  Language,
  Array<{ tag: string; title: string; desc: string; note: string; badges: string[] }>
> = {
  ku: [
    {
      tag: '١ / ٤ • حیساباتی کەسی',
      title: 'حیسابات و خەرجییەکانت بە وردی ڕێکبخە',
      desc: 'بزانە ڕۆژانە و مانگانە چەندت خەرج کردووە، چەند داهاتت هەبووە و چی شتێکت کڕیوە بە پۆلێن و تێبینی درێژ.',
      note: 'تێبینی: هەموو تۆمارەکانت بە خێرایی و بە فۆنتی باهێج جەنە لەسەر مۆبایلەکەت هەڵدەگیرێن.',
      badges: ['داهات و خەرجی', 'پۆلێنی کەستەم', 'تێبینی درێژ'],
    },
    {
      tag: '٢ / ٤ • جزدانەکان',
      title: 'هەموو جزدانە ئەلیکترۆنییەکان لە یەک شوێندا',
      desc: 'باڵانسی کاش، FIB، FastPay، Qi Card و AsiaPay بەیەکەوە بەڕێوەببە و لە ڕێکخستن هەڵبژێرە کامانە دەرکەون.',
      note: 'تێبینی: لەگەڵ هەر مامەڵەیەکدا باڵانسی جزدانی هەڵبژێردراو خۆکارانە نوێ دەبێتەوە.',
      badges: ['FIB', 'FastPay', 'Qi Card', 'AsiaPay', 'کاش'],
    },
    {
      tag: '٣ / ٤ • قەرز، بیرخەرەوە و پلان',
      title: 'قەرزەکانت بپارێزە و پلان بۆ داهاتوو دابنێ',
      desc: 'بزانە چەند قەرزت لای خەڵکە و چەند قەرزت لەسەرە، لەگەڵ تایمەر و بیرخەرەوەی جەڕەس و پلانی مانگانە و ساڵانە.',
      note: 'تێبینی: دەتوانیت قەرزەکان بەش بەش یان بەیەکجار پاکتاو بکەیت و مێژووەکەی بپارێزیت.',
      badges: ['قەرز و پاکتاو', 'تایمەر و جەڕەس', 'پلانی ساڵانە'],
    },
    {
      tag: '٤ / ٤ • ڕاپۆرت و پاراستنی داتا',
      title: 'هێڵکاری زیرەک، وێنەی پسوولە و گووگڵ درایڤ',
      desc: 'ڕاپۆرتی ئەمڕۆ و کەستەم ببینە، وێنەی پسوولە دابنێ، نرخەکان بشارەوە، و داتاکانت لە گووگڵ درایڤ یان JSON پاشەکەوت بکە.',
      note: 'تێبینی: تایبەتمەندییەکانت بە تەواوی پارێزراون و هەر کات بتەوێت دەتوانیت باکئەپ وەربگریت.',
      badges: ['هێڵکاری ورد', 'وێنەی پسوولە', 'Google Drive'],
    },
  ],
  ar: [
    {
      tag: '١ / ٤ • الحسابات الشخصية',
      title: 'نظّم مصاريفك ودخلك بدقة وسهولة',
      desc: 'تعرّف على مصاريفك اليومية والشهرية ومشترياتك مع تصنيفات مرنة وملاحظات مفصلة.',
      note: 'ملاحظة: تحفظ جميع سجلاتك محلياً بسرعة وأمان على جهازك.',
      badges: ['الدخل والمصاريف', 'تصنيفات مخصصة', 'ملاحظات'],
    },
    {
      tag: '٢ / ٤ • المحافظ الإلكترونية',
      title: 'جميع محافظك الإلكترونية والنقدية في مكان واحد',
      desc: 'تابع أرصدة الكاش و FIB و FastPay و Qi Card و AsiaPay مع إمكانية إظهار أو إخفاء أي محفظة.',
      note: 'ملاحظة: يتحدث رصيد المحفظة تلقائياً مع كل عملية تسجيل.',
      badges: ['FIB', 'FastPay', 'Qi Card', 'AsiaPay'],
    },
    {
      tag: '٣ / ٤ • الديون والتذكيرات والخطط',
      title: 'تابع الديون وخطط لمستقبلك المالي',
      desc: 'سجّل الديون لك وعليك، واضبط تذكيرات بمؤقت وإشعارات، وأنشئ خططاً شهرية وسنوية.',
      note: 'ملاحظة: يمكنك تسديد الديون جزئياً أو كلياً مع حفظ السجل الكامل.',
      badges: ['الديون', 'التذكيرات', 'الخطط'],
    },
    {
      tag: '٤ / ٤ • التقارير والنسخ الاحتياطي',
      title: 'رسوم بيانية، صور الفواتير وجوجل درايف',
      desc: 'تصفح التقارير والرسوم البيانية، أرفق صور الفواتير، واحفظ نسخاً احتياطية على Google Drive أو JSON.',
      note: 'ملاحظة: خصوصيتك محمية بالكامل مع إمكانية الاستعادة في أي وقت.',
      badges: ['تقارير دقيقة', 'صور الفواتير', 'Google Drive'],
    },
  ],
  en: [
    {
      tag: '1 / 4 • Personal Accounting',
      title: 'Track Your Income & Expenses Effortlessly',
      desc: 'See exactly how much you spend and earn every day with custom categories and detailed notes.',
      note: 'Note: All your detailed records are stored fast and securely on your device.',
      badges: ['Income & Expense', 'Custom Categories', 'Detailed Notes'],
    },
    {
      tag: '2 / 4 • Digital Wallets & Cash',
      title: 'All Your Wallets in One Clean Dashboard',
      desc: 'Manage Cash, FIB, FastPay, Qi Card, and AsiaPay balances together and customize visible wallets anytime.',
      note: 'Note: Selecting a wallet automatically updates its balance with each entry.',
      badges: ['FIB', 'FastPay', 'Qi Card', 'AsiaPay'],
    },
    {
      tag: '3 / 4 • Debts, Reminders & Plans',
      title: 'Never Miss a Debt, Goal, or Payment',
      desc: 'Track money owed to you or by you, schedule timer reminders, and organize monthly & yearly plans.',
      note: 'Note: Settle debts partially or in full while keeping a complete history.',
      badges: ['Debt Ledger', 'Smart Timers', 'Yearly Plans'],
    },
    {
      tag: '4 / 4 • Reports & Cloud Backup',
      title: 'Visual Charts, Receipt Photos & Drive Sync',
      desc: 'Inspect daily & custom charts, attach receipt photos, hide amounts in public, and back up to Google Drive or JSON.',
      note: 'Note: Your privacy comes first — restore your backup whenever you switch devices.',
      badges: ['Visual Charts', 'Receipt Photos', 'Google Drive'],
    },
  ],
};

export const OnboardingScreen: React.FC = () => {
  const { theme, themeMode, toggleTheme, language, setLanguage, t, completeOnboarding, rtl } =
    useApp();
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<SlideData>>(null);
  const [index, setIndex] = useState(0);

  const svgList = [SVG_WALLET_BRO, SVG_EWALLET_AMICO, SVG_CREDIT_CARD, SVG_EWALLET_BRO];
  const copy = SLIDE_COPY[language];
  const slides: SlideData[] = copy.map((c, idx) => ({
    key: String(idx + 1),
    svg: svgList[idx],
    ...c,
  }));

  const isDark = themeMode === 'dark';
  const heroHeight = Math.min(250, Math.max(175, Math.round(height * 0.28)));
  const ctaBg = isDark ? theme.primary : '#242B30';

  const handleNext = () => {
    if (index < slides.length - 1) {
      listRef.current?.scrollToIndex({ index: index + 1, animated: true });
    } else {
      completeOnboarding();
    }
  };

  return (
    <LiquidBackground>
      <SafeAreaView style={styles.safe}>
        {/* Top Bar: Language & Theme + Skip */}
        <View style={[styles.topBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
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
            <Pressable
              onPress={toggleTheme}
              style={[
                styles.themeBtn,
                { backgroundColor: theme.glassBg, borderColor: theme.glassBorder },
              ]}
            >
              {isDark ? (
                <Sun size={16} color={theme.warning} />
              ) : (
                <Moon size={16} color={theme.primary} />
              )}
            </Pressable>
          </View>

          <Pressable onPress={completeOnboarding} style={styles.skipBtn}>
            <Text style={[styles.skipText, { color: theme.textSecondary }]}>{t('skip')}</Text>
          </Pressable>
        </View>

        {/* 4 KurdCut-style SVG Slides */}
        <FlatList
          ref={listRef}
          data={slides}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.key}
          onMomentumScrollEnd={(e) => {
            const nextIdx = Math.round(e.nativeEvent.contentOffset.x / width);
            setIndex(nextIdx);
          }}
          renderItem={({ item }) => (
            <ScrollView
              style={{ width }}
              contentContainerStyle={styles.slide}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.innerCol}>
                {/* KurdCut-style Framed Illustration */}
                <View
                  style={[
                    styles.heroBox,
                    {
                      height: heroHeight,
                      backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F5F7FA',
                      borderColor: theme.glassBorder,
                    },
                  ]}
                >
                  <SvgXml xml={item.svg} width="88%" height="88%" />
                </View>

                <View
                  style={[
                    styles.tagPill,
                    { backgroundColor: theme.primarySoft, alignSelf: rtl ? 'flex-end' : 'flex-start' },
                  ]}
                >
                  <Text style={[styles.tagText, { color: theme.primary }]}>{item.tag}</Text>
                </View>

                <Text
                  style={[
                    styles.title,
                    { color: theme.text, textAlign: rtl ? 'right' : 'left' },
                  ]}
                >
                  {item.title}
                </Text>

                <Text
                  style={[
                    styles.desc,
                    { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                  ]}
                >
                  {item.desc}
                </Text>

                {/* Note / App Info Box */}
                <View
                  style={[
                    styles.noteBox,
                    {
                      backgroundColor: theme.glassBg,
                      borderColor: theme.glassBorder,
                      borderRightWidth: rtl ? 3 : 1,
                      borderLeftWidth: rtl ? 1 : 3,
                      borderRightColor: rtl ? theme.primary : theme.glassBorder,
                      borderLeftColor: rtl ? theme.glassBorder : theme.primary,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.noteText,
                      { color: theme.textSecondary, textAlign: rtl ? 'right' : 'left' },
                    ]}
                  >
                    {item.note}
                  </Text>
                </View>

                <View
                  style={[
                    styles.badgeRow,
                    { justifyContent: rtl ? 'flex-end' : 'flex-start' },
                  ]}
                >
                  {item.badges.map((b) => (
                    <View
                      key={b}
                      style={[
                        styles.badge,
                        { backgroundColor: theme.primarySoft, borderColor: theme.glassBorder },
                      ]}
                    >
                      <ShieldCheck size={12} color={theme.primary} />
                      <Text style={[styles.badgeText, { color: theme.primary }]}>{b}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
          )}
        />

        {/* Pagination & KurdCut-style CTA */}
        <View style={styles.footer}>
          <View style={styles.dots}>
            {slides.map((s, i) => (
              <View
                key={s.key}
                style={[
                  styles.dot,
                  {
                    width: i === index ? 28 : 8,
                    backgroundColor: i === index ? theme.primary : theme.textMuted,
                    opacity: i === index ? 1 : 0.35,
                  },
                ]}
              />
            ))}
          </View>

          <Pressable onPress={handleNext} style={[styles.nextBtn, { backgroundColor: ctaBg }]}>
            <Text style={styles.nextBtnText}>
              {index === slides.length - 1 ? t('getStarted') : t('next')}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </LiquidBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  themeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  skipText: {
    fontFamily: FONTS.bold,
    fontSize: 14,
  },
  slide: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  innerCol: {
    maxWidth: 520,
    alignSelf: 'center',
    width: '100%',
    gap: 12,
  },
  heroBox: {
    width: '100%',
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  tagPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  tagText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    lineHeight: 32,
  },
  desc: {
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 23,
  },
  noteBox: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noteText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    lineHeight: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 18,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 11.5,
  },
  footer: {
    paddingHorizontal: 22,
    paddingBottom: 22,
    paddingTop: 8,
    gap: 14,
    maxWidth: 520,
    alignSelf: 'center',
    width: '100%',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  nextBtn: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
});
