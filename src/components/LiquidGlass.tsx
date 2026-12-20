import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  LayoutAnimation,
  PanResponder,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  UIManager,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import Svg, { Path } from 'react-native-svg';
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
  const { width } = useWindowDimensions();
  const compact = width < 380;

  const orderedTabs = rtl ? [...tabs].reverse() : tabs;
  const maxSlot = orderedTabs.length; // 5 tabs -> 6 slots (0..5)
  const defaultSlot = 2; // Center notch by default (like the reference)

  // 6-slot dockable + button inside the SVG notched navigation bar
  const [fabSlot, setFabSlot] = useState<number>(defaultSlot);
  const fabSlotRef = useRef<number>(defaultSlot);
  const dragX = useState(() => new Animated.Value(0))[0];
  const didDragRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const barWidth = Math.min(width, 680);
  const slotWidth = barWidth / (maxSlot + 1);
  const bottomSafe = Math.max(insets.bottom, 10);
  const topBarH = 66;
  const barHeight = topBarH + bottomSafe;
  const barFill = themeMode === 'dark' ? '#1D1F24' : '#FFFFFF';
  const inactiveColor = themeMode === 'dark' ? '#BDBDBD' : '#828282';

  // Exact Frame 24 / Frame 33858 deep semicircular cradle with clean breathing gap around the orb
  const notchPath = (() => {
    const W = barWidth;
    const H = barHeight;
    const R = 24;
    const innerSlotW = (W - 16) / (maxSlot + 1);
    const nx = 8 + (fabSlot + 0.5) * innerSlotW;
    const nh = 54;
    const nd = 40;

    if (fabSlot === 0) {
      return [
        `M 0 ${R + 12}`,
        `C 4 ${nd}, ${nx - 22} ${nd}, ${nx} ${nd}`,
        `C ${nx + 28} ${nd}, ${nx + 30} 0, ${nx + nh} 0`,
        `L ${W - R} 0`,
        `Q ${W} 0 ${W} ${R}`,
        `L ${W} ${H}`,
        `L 0 ${H}`,
        `Z`,
      ].join(' ');
    }
    if (fabSlot === maxSlot) {
      return [
        `M 0 ${R}`,
        `Q 0 0 ${R} 0`,
        `L ${nx - nh} 0`,
        `C ${nx - 30} 0, ${nx - 28} ${nd}, ${nx} ${nd}`,
        `C ${nx + 22} ${nd}, ${W - 4} ${nd}, ${W} ${R + 12}`,
        `L ${W} ${H}`,
        `L 0 ${H}`,
        `Z`,
      ].join(' ');
    }
    return [
      `M 0 ${R}`,
      `Q 0 0 ${R} 0`,
      `L ${nx - nh} 0`,
      `C ${nx - 30} 0, ${nx - 28} ${nd}, ${nx} ${nd}`,
      `C ${nx + 28} ${nd}, ${nx + 30} 0, ${nx + nh} 0`,
      `L ${W - R} 0`,
      `Q ${W} 0 ${W} ${R}`,
      `L ${W} ${H}`,
      `L 0 ${H}`,
      `Z`,
    ].join(' ');
  })();

  useEffect(() => {
    AsyncStorage.getItem('@jzdanakam_fab_slot')
      .then((raw) => {
        if (raw === null) return;
        const parsed = parseInt(raw, 10);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= maxSlot) {
          fabSlotRef.current = parsed;
          setFabSlot(parsed);
        }
      })
      .catch(() => {});
  }, [maxSlot]);

  const slotWidthRef = useRef(slotWidth);
  const maxSlotRef = useRef(maxSlot);
  const onPressAddRef = useRef(onPressAdd);
  useEffect(() => {
    slotWidthRef.current = slotWidth;
    maxSlotRef.current = maxSlot;
    onPressAddRef.current = onPressAdd;
  }, [slotWidth, maxSlot, onPressAdd]);

  const [panHandlers, setPanHandlers] = useState<
    Partial<ReturnType<typeof PanResponder.create>['panHandlers']>
  >({});

  useEffect(() => {
    const pr = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        didDragRef.current = false;
        dragX.setValue(0);
      },
      onPanResponderMove: (_, g) => {
        if (!didDragRef.current && Math.abs(g.dx) > 6) {
          didDragRef.current = true;
          setDragging(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
        if (didDragRef.current) {
          dragX.setValue(g.dx);
        }
      },
      onPanResponderRelease: (_, g) => {
        setDragging(false);
        if (!didDragRef.current) {
          dragX.setValue(0);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onPressAddRef.current();
          return;
        }
        const slotDelta = Math.round(g.dx / Math.max(40, slotWidthRef.current));
        const nextSlot = Math.max(0, Math.min(maxSlotRef.current, fabSlotRef.current + slotDelta));
        dragX.setValue(0);
        if (nextSlot !== fabSlotRef.current) {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          fabSlotRef.current = nextSlot;
          setFabSlot(nextSlot);
          Haptics.selectionAsync().catch(() => {});
          AsyncStorage.setItem('@jzdanakam_fab_slot', String(nextSlot)).catch(() => {});
        }
      },
    });
    setPanHandlers(pr.panHandlers);
  }, [dragX]);

  const fabNode = (
    <View key="__fab_orb__" style={styles.fabSlotWrap}>
      <Animated.View
        {...panHandlers}
        style={[
          styles.fabOuter,
          {
            borderColor: barFill,
            shadowColor: theme.primary,
            transform: [
              { translateX: dragX },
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
  );

  // Build the 6-slot row: 5 tabs + 1 notched FAB orb at fabSlot
  const slotItems: React.ReactNode[] = [];
  for (let i = 0; i <= orderedTabs.length; i++) {
    if (i === fabSlot) {
      slotItems.push(fabNode);
    }
    const tab = orderedTabs[i];
    if (tab) {
      const active = tab.key === activeTab;
      const color = active ? theme.primary : inactiveColor;
      slotItems.push(
        <Pressable
          key={tab.key}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onSelect(tab.key);
          }}
          style={styles.tabButton}
        >
          {tab.icon(color, active)}
          {!compact && (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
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
    }
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarWrapper,
        { paddingHorizontal: 0, paddingBottom: 0 },
      ]}
    >
      <View
        style={[
          styles.tabBarRow,
          { width: barWidth, height: barHeight, alignSelf: 'center', position: 'relative' },
        ]}
      >
        <Svg
          width={barWidth}
          height={barHeight}
          viewBox={`0 0 ${barWidth} ${barHeight}`}
          style={StyleSheet.absoluteFill}
        >
          <Path
            d={notchPath}
            fill={barFill}
            stroke={themeMode === 'dark' ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)'}
            strokeWidth={1}
          />
        </Svg>

        <View style={[styles.tabPillBlur, { paddingBottom: bottomSafe, height: barHeight, paddingHorizontal: 8 }]}>
          {slotItems}
        </View>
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
    overflow: 'visible',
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
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    height: 68,
    overflow: 'visible',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 2,
    marginHorizontal: 2,
    borderRadius: 20,
    gap: 2,
  },
  tabLabel: {
    fontSize: 10.5,
    lineHeight: 15,
  },
  fabSlotWrap: {
    flex: 1,
    height: 68,
    alignItems: 'center',
    justifyContent: 'flex-start',
    overflow: 'visible',
  },
  fabOuter: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 4,
    marginTop: -30,
    overflow: 'hidden',
    zIndex: 40,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 14,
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
