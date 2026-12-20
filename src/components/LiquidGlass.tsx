import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { FONTS } from '../theme/theme';

export const LiquidBackground: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme } = useApp();

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={theme.bgGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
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

  const innerSheen = (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={
          themeMode === 'dark'
            ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.00)']
            : ['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.08)']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[styles.specularTop, { backgroundColor: theme.glassHighlight }]}
      />
      {children}
    </>
  );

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
      {Platform.OS === 'ios' ? (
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
          {innerSheen}
        </BlurView>
      ) : (
        <View
          style={[
            styles.glassBlur,
            {
              backgroundColor: strong ? theme.glassBgStrong : theme.glassBg,
            },
          ]}
        >
          {innerSheen}
        </View>
      )}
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

interface ModalHeaderBarProps {
  title: string;
  onClose: () => void;
  leftAction?: React.ReactNode;
}

export const ModalHeaderBar: React.FC<ModalHeaderBarProps> = ({
  title,
  onClose,
  leftAction,
}) => {
  const { theme, rtl } = useApp();
  const insets = useSafeAreaInsets();
  const topMargin = Platform.OS === 'android' ? Math.max(insets.top + 6, 14) : 12;

  return (
    <View style={{ paddingHorizontal: 14, paddingTop: topMargin, paddingBottom: 8 }}>
      <View
        style={[
          styles.modalBarOuter,
          {
            backgroundColor: theme.glassBgStrong,
            borderColor: theme.glassBorder,
            shadowColor: theme.shadowColor,
            flexDirection: rtl ? 'row-reverse' : 'row',
          },
        ]}
      >
        <View style={styles.modalBarSide}>
          {leftAction ?? <View style={styles.modalBarPlaceholder} />}
        </View>

        <Text numberOfLines={1} style={[styles.modalBarTitle, { color: theme.text }]}>
          {title}
        </Text>

        <View style={[styles.modalBarSide, { alignItems: rtl ? 'flex-start' : 'flex-end' }]}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onClose();
            }}
            hitSlop={10}
            style={[
              styles.modalBarClose,
              { backgroundColor: theme.inputBg, borderColor: theme.glassBorder },
            ]}
          >
            <X size={18} color={theme.text} />
          </Pressable>
        </View>
      </View>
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
  const { width, height } = useWindowDimensions();
  const compact = width < 380;

  const orderedTabs = rtl ? [...tabs].reverse() : tabs;

  // Freely draggable + button (persisted position, never moves the tab pill)
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const offsetRef = useRef({ x: 0, y: 0 });
  const didDragRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('@jzdanakam_fab_offset')
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as { x: number; y: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          offsetRef.current = parsed;
          pan.setValue(parsed);
        }
      })
      .catch(() => {});
  }, [pan]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        didDragRef.current = false;
        pan.setOffset(offsetRef.current);
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, g) => {
        if (!didDragRef.current && (Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6)) {
          didDragRef.current = true;
          setDragging(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        if (didDragRef.current) {
          pan.setValue({ x: g.dx, y: g.dy });
        }
      },
      onPanResponderRelease: (_, g) => {
        pan.flattenOffset();
        setDragging(false);
        if (!didDragRef.current) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onPressAdd();
          return;
        }
        const minX = -(width - 96);
        const maxX = 12;
        const minY = -(height - 160);
        const maxY = 12;
        const clampedX = Math.max(minX, Math.min(maxX, offsetRef.current.x + g.dx));
        const clampedY = Math.max(minY, Math.min(maxY, offsetRef.current.y + g.dy));
        offsetRef.current = { x: clampedX, y: clampedY };
        Animated.spring(pan, {
          toValue: offsetRef.current,
          useNativeDriver: false,
          friction: 7,
        }).start();
        AsyncStorage.setItem('@jzdanakam_fab_offset', JSON.stringify(offsetRef.current)).catch(() => {});
      },
    })
  ).current;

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
          {(() => {
            const tabInner = (
              <>
                <LinearGradient
                  pointerEvents="none"
                  colors={
                    themeMode === 'dark'
                      ? ['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.01)']
                      : ['rgba(255,255,255,0.65)', 'rgba(255,255,255,0.12)']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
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
              </>
            );

            return Platform.OS === 'ios' ? (
              <BlurView
                intensity={75}
                tint={themeMode === 'dark' ? 'dark' : 'light'}
                style={[styles.tabPillBlur, { backgroundColor: theme.glassBgStrong }]}
              >
                {tabInner}
              </BlurView>
            ) : (
              <View style={[styles.tabPillBlur, { backgroundColor: theme.glassBgStrong }]}>
                {tabInner}
              </View>
            );
          })()}
        </View>

        {/* Liquid Glass Draggable Floating Action Orb */}
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.fabOuter,
            {
              shadowColor: theme.primary,
              transform: [
                ...pan.getTranslateTransform(),
                { scale: dragging ? 1.08 : 1 },
              ],
            },
          ]}
        >
          <LinearGradient
            colors={[theme.primary, theme.primary]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fabGradient}
          >
            {addIcon}
          </LinearGradient>
        </Animated.View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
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
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    zIndex: 40,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.38,
    shadowRadius: 16,
    elevation: 12,
  },
  fabGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBarOuter: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 28,
    borderWidth: 1,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.16,
        shadowRadius: 16,
      },
      android: {
        elevation: 0,
      },
    }),
  },
  modalBarSide: {
    minWidth: 40,
    justifyContent: 'center',
  },
  modalBarPlaceholder: {
    width: 38,
    height: 38,
  },
  modalBarTitle: {
    flex: 1,
    fontFamily: FONTS.bold,
    fontSize: 18,
    textAlign: 'center',
  },
  modalBarClose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
