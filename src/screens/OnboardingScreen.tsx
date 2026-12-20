import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { Check, Moon, Sun } from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { CircularFlag } from '../components/FlagIcons';
import { LiquidBackground } from '../components/LiquidGlass';
import { ONBOARDING_SURVEY, SurveyQuestion } from '../data/onboardingSurvey';
import { fetchRemoteOnboardingSurvey } from '../services/firebaseAdmin';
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
  title: string;
  desc: string;
}

const recolorSvg = (xml: string, accent: string) =>
  xml.replace(/#(92E3A9|BA68C8)/gi, accent);

const SLIDE_COPY: Record<Language, Array<{ title: string; desc: string }>> = {
  ku: [
    {
      title: 'حیسابات و خەرجییەکانت بە وردی ڕێکبخە',
      desc: 'بزانە ڕۆژانە، هەفتانە و مانگانە چەندت خەرج کردووە، چەند داهاتت هەبووە و چی شتێکت کڕیوە. هەموو مامەڵەکانت بە پۆلێنی کەستەم، تێبینی درێژ و وێنەی پسوولە بە خێرایی و بە فۆنتی باهێج جەنە لەسەر مۆبایلەکەت تۆمار بکە.',
    },
    {
      title: 'هەموو جزدانەکان لە یەک شوێندا',
      desc: 'باڵانسی کاش، FIB، FastPay، Qi Card و AsiaPay بەیەکەوە بەڕێوەببە و لە هەر کاتێکدا بتەوێت لە ڕێکخستن هەڵبژێرە کام پەیمێنتانە دەرکەون. لەگەڵ هەر مامەڵەیەکدا باڵانسی جزدانی هەڵبژێردراو خۆکارانە نوێ دەبێتەوە.',
    },
    {
      title: 'قەرز، بیرخەرەوە و پلانی زیرەک',
      desc: 'بە وردی بزانە چەند قەرزت لای خەڵکە و چەند قەرزت لەسەرە، لەگەڵ توانای پاکتاوکردنی بەشەکی یان گشتی. تایمەر و بیرخەرەوەی جەڕەس دابنێ بۆ کارە گرنگەکانت و پلانی مانگانە و ساڵانە بۆ ئامانجەکانت دروست بکە.',
    },
    {
      title: 'ڕاپۆرت، شاردنەوەی نرخ و گووگڵ درایڤ',
      desc: 'هێڵکاری وردی دارایی بۆ ئەمڕۆ و ماوەی کەستەم ببینە، بە یەک کلیک نرخەکان بشارەوە کاتێک کەسێک لە تەنیشتتە، و داتاکانت بە سەلامەتی لە گووگڵ درایڤ یان بە فایلی JSON پاشەکەوت بکە.',
    },
  ],
  ar: [
    {
      title: 'نظّم مصاريفك ودخلك بدقة وسهولة',
      desc: 'تعرّف على مصاريفك اليومية والشهرية ومشترياتك بدقة. سجّل كل عملياتك مع تصنيفات مخصصة وملاحظات مفصلة وصور الفواتير بسرعة وأمان تام على جهازك.',
    },
    {
      title: 'جميع محافظك الإلكترونية في مكان واحد',
      desc: 'تابع أرصدة الكاش و FIB و FastPay و Qi Card و AsiaPay مع إمكانية إظهار أو إخفاء أي محفظة من الإعدادات، حيث يتحدث الرصيد تلقائياً مع كل عملية.',
    },
    {
      title: 'الديون والتذكيرات والخطط المالية',
      desc: 'سجّل الديون لك وعليك مع إمكانية التسديد الجزئي أو الكلي، واضبط تذكيرات بمؤقت وإشعارات، وأنشئ خططاً شهرية وسنوية لتحقيق أهدافك.',
    },
    {
      title: 'التقارير، الخصوصية وجوجل درايف',
      desc: 'تصفح الرسوم البيانية اليومية والمخصصة، وأخفِ الأرقام بنقرة واحدة في الأماكن العامة، واحفظ نسخاً احتياطية آمنة على Google Drive أو JSON.',
    },
  ],
  en: [
    {
      title: 'Track Your Income & Expenses Effortlessly',
      desc: 'See exactly how much you spend and earn daily, weekly, and monthly. Record every purchase with custom categories, detailed notes, and receipt photos safely on your device.',
    },
    {
      title: 'All Your Wallets in One Clean Dashboard',
      desc: 'Manage Cash, FIB, FastPay, Qi Card, and AsiaPay balances together and choose which wallets appear in Settings. Every transaction automatically updates the selected wallet.',
    },
    {
      title: 'Debts, Smart Reminders & Yearly Plans',
      desc: 'Keep track of money owed to you or by you with partial or full settlements, schedule timer & alarm reminders, and organize your monthly and yearly financial plans.',
    },
    {
      title: 'Visual Charts, Privacy & Drive Backup',
      desc: 'Explore daily and custom charts, hide balances with one tap in public, and keep your data safe with Google Drive cloud backup and local JSON export.',
    },
  ],
};

export const OnboardingScreen: React.FC = () => {
  const { theme, themeMode, toggleTheme, language, setLanguage, t, completeOnboarding, rtl } =
    useApp();
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<SlideData>>(null);
  const surveyRef = useRef<FlatList<(typeof ONBOARDING_SURVEY)['ku'][number]>>(null);
  const [index, setIndex] = useState(0);
  const [surveyIdx, setSurveyIdx] = useState(0);
  const [step, setStep] = useState<'slides' | 'survey'>('slides');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [remoteSurvey, setRemoteSurvey] = useState<Record<Language, SurveyQuestion[]> | null>(null);

  useEffect(() => {
    fetchRemoteOnboardingSurvey()
      .then((res) => {
        if (res) setRemoteSurvey(res);
      })
      .catch(() => {});
  }, []);

  const svgList = [SVG_WALLET_BRO, SVG_EWALLET_AMICO, SVG_CREDIT_CARD, SVG_EWALLET_BRO];
  const copy = SLIDE_COPY[language];
  const slides: SlideData[] = copy.map((c, idx) => ({
    key: String(idx + 1),
    svg: svgList[idx],
    ...c,
  }));

  const isDark = themeMode === 'dark';
  const isCompact = width < 370 || height < 680;
  const heroHeight = isCompact
    ? Math.max(155, Math.round(height * 0.24))
    : Math.min(265, Math.round(height * 0.29));
  const titleSize = isCompact ? 19 : width >= 600 ? 25 : 22;
  const descSize = isCompact ? 13.5 : width >= 600 ? 16 : 14.5;
  const ctaBg = isDark ? theme.primary : '#242B30';
  const topBorder = isDark ? theme.glassBorder : '#E2E8F0';

  const questions = (remoteSurvey?.[language]?.length ? remoteSurvey[language] : null) ?? ONBOARDING_SURVEY[language];
  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount >= questions.length;

  const handleNext = () => {
    if (index < slides.length - 1) {
      listRef.current?.scrollToIndex({ index: index + 1, animated: true });
    } else {
      setStep('survey');
    }
  };

  const handleFinishSurvey = async () => {
    if (!allAnswered) return;
    await AsyncStorage.setItem('@jzdanakam_survey_answers', JSON.stringify(answers)).catch(() => {});
    completeOnboarding();
  };

  return (
    <LiquidBackground>
      <SafeAreaView style={styles.safe}>
        {/* Top Bar: Identical to Login Screen (Theme Circle + Circular Flag Pill) */}
        <View style={styles.topBar}>
          <Pressable
            onPress={toggleTheme}
            style={[
              styles.themeCircle,
              {
                backgroundColor: isDark ? theme.glassBg : '#FFFFFF',
                borderColor: topBorder,
              },
            ]}
          >
            {isDark ? (
              <Sun size={20} color="#FFB81C" />
            ) : (
              <Moon size={20} color="#334155" />
            )}
          </Pressable>

          <View
            style={[
              styles.flagPill,
              {
                backgroundColor: isDark ? theme.glassBg : '#FFFFFF',
                borderColor: topBorder,
              },
            ]}
          >
            {(['en', 'ar', 'ku'] as Language[]).map((code) => {
              const active = language === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => setLanguage(code)}
                  style={[
                    styles.flagItem,
                    active && {
                      borderColor: isDark ? 'rgba(255,255,255,0.45)' : '#CBD5E1',
                      borderWidth: 1.5,
                    },
                    { opacity: active ? 1 : 0.55 },
                  ]}
                >
                  <CircularFlag lang={code} size={active ? 27 : 21} />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Body: either 4 SVG Slides OR 10-Question Survey */}
        {step === 'slides' ? (
          <>
            <FlatList
              ref={listRef}
              data={slides}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.key}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              initialNumToRender={1}
              maxToRenderPerBatch={2}
              windowSize={3}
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
                          backgroundColor: isDark ? theme.glassBg : '#F5F7FA',
                          borderColor: theme.glassBorder,
                        },
                      ]}
                    >
                      <SvgXml xml={recolorSvg(item.svg, theme.primary)} width="88%" height="88%" />
                    </View>

                    <View style={[styles.textBlock, { minHeight: isCompact ? 125 : 155 }]}>
                      <Text
                        style={[
                          styles.title,
                          { color: theme.text, fontSize: titleSize, lineHeight: titleSize + 10 },
                        ]}
                      >
                        {item.title}
                      </Text>

                      <Text
                        style={[
                          styles.desc,
                          { color: theme.textSecondary, fontSize: descSize, lineHeight: descSize + 9 },
                        ]}
                      >
                        {item.desc}
                      </Text>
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
          </>
        ) : (
          <View style={{ flex: 1 }}>
            <View style={styles.surveyHeader}>
              <Text style={[styles.surveyTitle, { color: theme.text, textAlign: 'center' }]}>
                {language === 'ku'
                  ? 'بۆ باشترکردنی ئەزموونەکەت، وەڵامی ئەم ١٠ پرسیارە بدەرەوە'
                  : language === 'ar'
                  ? 'لتحسين تجربتك، أجب عن هذه الأسئلة العشرة'
                  : 'Answer these 10 quick questions to personalize your experience'}
              </Text>
              <Text style={[styles.surveySub, { color: theme.primary }]}>
                {language === 'ku'
                  ? `پرسیاری ${surveyIdx + 1} لە ${questions.length} • وەڵامدراوە: ${answeredCount}`
                  : language === 'ar'
                  ? `السؤال ${surveyIdx + 1} من ${questions.length} • المجاب: ${answeredCount}`
                  : `Question ${surveyIdx + 1} of ${questions.length} • Answered: ${answeredCount}`}
              </Text>
              <View style={[styles.progressTrack, { backgroundColor: theme.glassBg }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round((answeredCount / questions.length) * 100)}%`,
                      backgroundColor: theme.primary,
                    },
                  ]}
                />
              </View>
            </View>

            <FlatList
              ref={surveyRef}
              data={questions}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(q) => q.id}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              initialNumToRender={1}
              maxToRenderPerBatch={2}
              windowSize={3}
              onMomentumScrollEnd={(e) => {
                const next = Math.round(e.nativeEvent.contentOffset.x / width);
                setSurveyIdx(next);
              }}
              renderItem={({ item: q, index: qIdx }) => {
                const selectedIdx = answers[q.id];
                return (
                  <View style={[styles.surveySlide, { width }]}>
                    <View
                      style={[
                        styles.qCard,
                        {
                          backgroundColor: theme.glassBg,
                          borderColor:
                            selectedIdx !== undefined ? theme.primary + '66' : theme.glassBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.qText,
                          { color: theme.text, textAlign: 'center' },
                        ]}
                      >
                        {q.question}
                      </Text>

                      <View style={styles.optionsGrid}>
                        {q.options.map((opt, oIdx) => {
                          const isSel = selectedIdx === oIdx;
                          return (
                            <Pressable
                              key={oIdx}
                              onPress={() => {
                                setAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                                if (qIdx < questions.length - 1) {
                                  setTimeout(() => {
                                    surveyRef.current?.scrollToIndex({
                                      index: qIdx + 1,
                                      animated: true,
                                    });
                                    setSurveyIdx(qIdx + 1);
                                  }, 220);
                                }
                              }}
                              style={[
                                styles.optBtn,
                                {
                                  flexDirection: rtl ? 'row-reverse' : 'row',
                                  backgroundColor: isSel ? theme.primarySoft : theme.inputBg,
                                  borderColor: isSel ? theme.primary : theme.glassBorder,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  styles.optText,
                                  {
                                    color: isSel ? theme.primary : theme.textSecondary,
                                    textAlign: rtl ? 'right' : 'left',
                                    flex: 1,
                                  },
                                ]}
                              >
                                {opt}
                              </Text>
                              {isSel && <Check size={16} color={theme.primary} />}
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>
                );
              }}
            />

            <View style={styles.footer}>
              <View style={styles.dots}>
                {questions.map((q, i) => (
                  <View
                    key={q.id}
                    style={[
                      styles.dot,
                      {
                        width: i === surveyIdx ? 20 : 7,
                        backgroundColor:
                          answers[q.id] !== undefined || i === surveyIdx
                            ? theme.primary
                            : theme.textMuted,
                        opacity: i === surveyIdx ? 1 : answers[q.id] !== undefined ? 0.7 : 0.3,
                      },
                    ]}
                  />
                ))}
              </View>

              <Pressable
                onPress={handleFinishSurvey}
                disabled={!allAnswered}
                style={[
                  styles.nextBtn,
                  {
                    backgroundColor: allAnswered ? ctaBg : theme.glassBg,
                    opacity: allAnswered ? 1 : 0.65,
                    borderWidth: allAnswered ? 0 : 1,
                    borderColor: theme.glassBorder,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.nextBtnText,
                    { color: allAnswered ? '#FFFFFF' : theme.textMuted },
                  ]}
                >
                  {allAnswered
                    ? language === 'ku'
                      ? 'تەواوکردن و چوونە ژوورەوە'
                      : language === 'ar'
                      ? 'إنهاء والانتقال لتسجيل الدخول'
                      : 'Finish & Go to Login'
                    : language === 'ku'
                    ? `${questions.length - answeredCount} پرسیاری تر ماوە`
                    : language === 'ar'
                    ? `متبقي ${questions.length - answeredCount} أسئلة`
                    : `${questions.length - answeredCount} questions left`}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </SafeAreaView>
    </LiquidBackground>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  themeCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 26,
    borderWidth: 1,
  },
  flagItem: {
    borderRadius: 99,
    padding: 2,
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
    alignItems: 'center',
    gap: 18,
  },
  textBlock: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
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
    textAlign: 'center',
  },
  desc: {
    fontFamily: FONTS.regular,
    fontSize: 14.5,
    lineHeight: 24,
    textAlign: 'center',
    paddingHorizontal: 6,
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
  surveyHeader: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 10,
    gap: 8,
    maxWidth: 560,
    alignSelf: 'center',
    width: '100%',
  },
  surveyTitle: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    lineHeight: 25,
  },
  surveySub: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    textAlign: 'center',
  },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
    width: '100%',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  surveySlide: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  qCard: {
    borderRadius: 24,
    borderWidth: 1.2,
    padding: 18,
    gap: 14,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  qText: {
    fontFamily: FONTS.bold,
    fontSize: 14.5,
    lineHeight: 22,
  },
  optionsGrid: {
    gap: 8,
  },
  optBtn: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  optText: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    lineHeight: 20,
  },
});
