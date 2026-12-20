import React from 'react';
import {
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { FONTS } from '../theme/theme';

export const LiquidBackground: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, themeMode } = useApp();

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={theme.bgGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Ambient Liquid Orbs */}
      <View
        pointerEvents="none"
        style={[
          styles.orb,
          styles.orbTopRight,
          {
            backgroundColor:
              themeMode === 'dark' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(0, 122, 255, 0.14)',
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.orb,
          styles.orbMiddleLeft,
          {
            backgroundColor:
              themeMode === 'dark' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(16, 185, 129, 0.11)',
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.orb,
          styles.orbBottomRight,
          {
            backgroundColor:
              themeMode === 'dark' ? 'rgba(129, 140, 248, 0.14)' : 'rgba(99, 102, 241, 0.11)',
          },
        ]}
      />
      {children}
    </View>
  );
};

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  strong?: boolean;
  onPress?: () => void;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  style,
  intensity = 42,
  strong = false,
  onPress,
}) => {
  const { theme, themeMode } = useApp();

  const content = (
    <View
      style={[
        styles.glassCardOuter,
        {
          borderColor: theme.glassBorder,
          shadowColor: theme.shadowColor,
        },
        style,
      ]}
    >
      <BlurView
        intensity={intensity}
        tint={themeMode === 'dark' ? 'dark' : 'light'}
        style={[
          styles.glassBlur,
          {
            backgroundColor: strong ? theme.glassBgStrong : theme.glassBg,
          },
        ]}
      >
        <View
          pointerEvents="none"
          style={[styles.specularTop, { backgroundColor: theme.glassHighlight }]}
        />
        {children}
      </BlurView>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onPress();
        }}
        style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
      >
        {content}
      </Pressable>
    );
  }

  return content;
};

export const ResponsiveContainer: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ children, style }) => {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;
  return (
    <View
      style={[
        styles.responsive,
        isTablet && { maxWidth: 720, alignSelf: 'center', width: '100%' },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export interface TabItem {
  key: string;
  label: string;
  icon: (color: string, active: boolean) => React.ReactNode;
}

interface GlassTabBarProps {
  tabs: TabItem[];
  activeTab: string;
  onSelect: (key: string) => void;
  onPressAdd: () => void;
  addIcon: React.ReactNode;
}

export const GlassTabBar: React.FC<GlassTabBarProps> = ({
  tabs,
  activeTab,
  onSelect,
  onPressAdd,
  addIcon,
}) => {
  const { theme, themeMode, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;

  const orderedTabs = rtl ? [...tabs].reverse() : tabs;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarWrapper,
        {
          paddingBottom: Math.max(insets.bottom, 12),
        },
      ]}
    >
      <View
        style={[
          styles.tabBarRow,
          { maxWidth: 660, alignSelf: 'center', width: '100%' },
        ]}
      >
        <View
          style={[
            styles.tabPillOuter,
            {
              borderColor: theme.glassBorder,
              shadowColor: theme.shadowColor,
            },
          ]}
        >
          <BlurView
            intensity={65}
            tint={themeMode === 'dark' ? 'dark' : 'light'}
            style={[
              styles.tabPillBlur,
              { backgroundColor: theme.glassBgStrong },
            ]}
          >
            <View
              pointerEvents="none"
              style={[styles.specularTop, { backgroundColor: theme.glassHighlight }]}
            />
            {orderedTabs.map((tab) => {
              const active = tab.key === activeTab;
              const color = active ? theme.primary : theme.textMuted;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    onSelect(tab.key);
                  }}
                  style={[
                    styles.tabButton,
                    active && {
                      backgroundColor: theme.primarySoft,
                      borderColor: theme.glassBorder,
                      borderWidth: 1,
                    },
                  ]}
                >
                  {tab.icon(color, active)}
                  {!compact && (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.tabLabel,
                        {
                          color,
                          fontFamily: active ? FONTS.bold : FONTS.regular,
                        },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </BlurView>
        </View>

        {/* Liquid Glass Floating Action Orb */}
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            onPressAdd();
          }}
          style={({ pressed }) => [
            styles.fabOuter,
            {
              shadowColor: theme.primary,
              transform: [{ scale: pressed ? 0.92 : 1 }],
            },
          ]}
        >
          <LinearGradient
            colors={themeMode === 'dark' ? ['#38BDF8', '#2563EB'] : ['#007AFF', '#2563EB']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fabGradient}
          >
            {addIcon}
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTopRight: {
    width: 280,
    height: 280,
    top: -60,
    right: -70,
  },
  orbMiddleLeft: {
    width: 240,
    height: 240,
    top: '36%',
    left: -90,
  },
  orbBottomRight: {
    width: 260,
    height: 260,
    bottom: -70,
    right: -60,
  },
  glassCardOuter: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.16,
        shadowRadius: 20,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  glassBlur: {
    width: '100%',
    padding: 16,
    overflow: 'hidden',
  },
  specularTop: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 1,
    opacity: 0.55,
  },
  responsive: {
    flex: 1,
  },
  tabBarWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 14,
  },
  tabBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tabPillOuter: {
    flex: 1,
    borderRadius: 32,
    borderWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.22,
        shadowRadius: 22,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  tabPillBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 24,
    gap: 2,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 16,
  },
  fabOuter: {
    width: 58,
    height: 58,
    borderRadius: 29,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.38,
    shadowRadius: 16,
    elevation: 10,
  },
  fabGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
