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
import { Moon, Sun } from 'lucide-react-native';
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
  title: string;
  desc: string;
}

const recolorSvg = (xml: string, accent: string) =>
  xml.replace(/#(92E3A9|BA68C8)/gi, accent);

const SLIDE_COPY: Record<Language, Array<{ title: string; desc: string }>> = {
  ku: [
    {
      title: 'حیسابات و خەرجییەکانت بە وردی ڕێکبخە',
      desc: 'بزانە ڕۆژانە و مانگانە چەندت خەرج کردووە، چەند داهاتت هەبووە و چی شتێکت کڕیوە بە پۆلێن و تێبینی درێژ لەسەر مۆبایلەکەت.',
    },
    {
      title: 'هەموو جزدانەکان لە یەک شوێندا',
      desc: 'باڵانسی کاش، FIB، FastPay، Qi Card و AsiaPay بەیەکەوە بەڕێوەببە و لە ڕێکخستن هەڵبژێرە کامانە دەرکەون.',
    },
    {
      title: 'قەرز، بیرخەرەوە و پلانی زیرەک',
      desc: 'بزانە چەند قەرزت لای خەڵکە و چەند قەرزت لەسەرە، لەگەڵ تایمەر و بیرخەرەوەی جەڕەس و پلانی مانگانە و ساڵانە.',
    },
    {
      title: 'ڕاپۆرت، وێنەی پسوولە و گووگڵ درایڤ',
      desc: 'هێڵکاری وردی دارایی ببینە، وێنەی پسوولە دابنێ، نرخەکان بشارەوە و داتاکانت لە گووگڵ درایڤ یان JSON پاشەکەوت بکە.',
    },
  ],
  ar: [
    {
      title: 'نظّم مصاريفك ودخلك بدقة وسهولة',
      desc: 'تعرّف على مصاريفك اليومية والشهرية ومشترياتك مع تصنيفات مرنة وملاحظات مفصلة على جهازك.',
    },
    {
      title: 'جميع محافظك الإلكترونية في مكان واحد',
      desc: 'تابع أرصدة الكاش و FIB و FastPay و Qi Card و AsiaPay مع إمكانية إظهار أو إخفاء أي محفظة.',
    },
    {
      title: 'الديون والتذكيرات والخطط المالية',
      desc: 'سجّل الديون لك وعليك، واضبط تذكيرات بمؤقت وإشعارات، وأنشئ خططاً شهرية وسنوية.',
    },
    {
      title: 'التقارير، صور الفواتير وجوجل درايف',
      desc: 'تصفح التقارير والرسوم البيانية، أرفق صور الفواتير، واحفظ نسخاً احتياطية على Google Drive أو JSON.',
    },
  ],
  en: [
    {
      title: 'Track Your Income & Expenses Effortlessly',
      desc: 'See exactly how much you spend and earn every day with custom categories and detailed notes on your device.',
    },
    {
      title: 'All Your Wallets in One Clean Dashboard',
      desc: 'Manage Cash, FIB, FastPay, Qi Card, and AsiaPay balances together and customize visible wallets anytime.',
    },
    {
      title: 'Debts, Smart Reminders & Yearly Plans',
      desc: 'Track money owed to you or by you, schedule timer reminders, and organize monthly & yearly plans.',
    },
    {
      title: 'Visual Charts, Receipt Photos & Drive Sync',
      desc: 'Inspect daily & custom charts, attach receipt photos, hide amounts in public, and back up to Google Drive or JSON.',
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
                  <SvgXml xml={recolorSvg(item.svg, theme.primary)} width="88%" height="88%" />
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
