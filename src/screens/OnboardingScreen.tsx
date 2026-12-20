import React, { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Camera,
  Cloud,
  CreditCard,
  Moon,
  ShieldCheck,
  Sun,
  Wallet,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { GlassCard, LiquidBackground } from '../components/LiquidGlass';
import { FONTS } from '../theme/theme';
import { Language } from '../types';

interface SlideData {
  key: string;
  gradient: [string, string];
  icon: React.ReactNode;
  title: string;
  desc: string;
  badges: string[];
}

export const OnboardingScreen: React.FC = () => {
  const { theme, themeMode, toggleTheme, language, setLanguage, t, completeOnboarding, rtl } =
    useApp();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<SlideData>>(null);
  const [index, setIndex] = useState(0);

  const slides: SlideData[] = [
    {
      key: '1',
      gradient: ['#007AFF', '#38BDF8'],
      icon: <Wallet size={54} color="#FFFFFF" strokeWidth={1.8} />,
      title: t('onboard1Title'),
      desc: t('onboard1Desc'),
      badges: [t('expense'), t('income'), t('tabHistory')],
    },
    {
      key: '2',
      gradient: ['#10B981', '#0D9488'],
      icon: <CreditCard size={54} color="#FFFFFF" strokeWidth={1.8} />,
      title: t('onboard2Title'),
      desc: t('onboard2Desc'),
      badges: ['FIB', 'FastPay', 'Qi Card'],
    },
    {
      key: '3',
      gradient: ['#6366F1', '#EC4899'],
      icon: (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Camera size={40} color="#FFFFFF" strokeWidth={1.8} />
          <Cloud size={40} color="#FFFFFF" strokeWidth={1.8} />
        </View>
      ),
      title: t('onboard3Title'),
      desc: t('onboard3Desc'),
      badges: [t('attachPhoto'), 'Google Drive', 'SQLite'],
    },
  ];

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
              {themeMode === 'dark' ? (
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

        {/* 3 Slides */}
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
            <View style={[styles.slide, { width }]}>
              <GlassCard style={styles.card} strong>
                <LinearGradient
                  colors={item.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.iconCircle}
                >
                  {item.icon}
                </LinearGradient>

                <Text style={[styles.title, { color: theme.text }]}>{item.title}</Text>
                <Text style={[styles.desc, { color: theme.textSecondary }]}>{item.desc}</Text>

                <View style={styles.badgeRow}>
                  {item.badges.map((b) => (
                    <View
                      key={b}
                      style={[
                        styles.badge,
                        { backgroundColor: theme.primarySoft, borderColor: theme.glassBorder },
                      ]}
                    >
                      <ShieldCheck size={13} color={theme.primary} />
                      <Text style={[styles.badgeText, { color: theme.primary }]}>{b}</Text>
                    </View>
                  ))}
                </View>
              </GlassCard>
            </View>
          )}
        />

        {/* Pagination & Next/Get Started */}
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
                    opacity: i === index ? 1 : 0.4,
                  },
                ]}
              />
            ))}
          </View>

          <Pressable onPress={handleNext} style={styles.nextBtnWrap}>
            <LinearGradient
              colors={themeMode === 'dark' ? ['#38BDF8', '#2563EB'] : ['#007AFF', '#2563EB']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.nextBtn}
            >
              <Text style={styles.nextBtnText}>
                {index === slides.length - 1 ? t('getStarted') : t('next')}
              </Text>
            </LinearGradient>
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
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  card: {
    maxWidth: 520,
    alignSelf: 'center',
    width: '100%',
  },
  iconCircle: {
    width: 112,
    height: 112,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 24,
    marginTop: 8,
  },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 23,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 33,
  },
  desc: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 22,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 26,
    gap: 18,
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
  nextBtnWrap: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  nextBtn: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
});
