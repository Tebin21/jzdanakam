import React, { useEffect, useState } from 'react';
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
  const { theme, themeMode, rtl, language } = useApp();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const compact = width < 380;

  const TAB_ORDER_KEY = '@jzdanakam_tab_order';
  const FAB_SLOT_KEY = '@jzdanakam_fab_slot';

  const defaultKeys = tabs.map((t) => t.key);
  const [customOrder, setCustomOrder] = useState<string[] | null>(null);
  const [customFabSlot, setCustomFabSlot] = useState<number | null>(null);
  const [selectedMoveKey, setSelectedMoveKey] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [rawOrder, rawFab] = await Promise.all([
          AsyncStorage.getItem(TAB_ORDER_KEY),
          AsyncStorage.getItem(FAB_SLOT_KEY),
        ]);
        if (rawOrder) {
          const parsed = JSON.parse(rawOrder) as string[];
          if (Array.isArray(parsed) && parsed.length > 0) setCustomOrder(parsed);
        }
        if (rawFab !== null) {
          const n = parseInt(rawFab, 10);
          if (!Number.isNaN(n)) setCustomFabSlot(n);
        }
      } catch {}
    })();
  }, []);

  const orderedTabs = (() => {
    const base = rtl ? [...tabs].reverse() : tabs;
    if (!customOrder) return base;
    const byKey = new Map(tabs.map((t) => [t.key, t]));
    const result: TabItem[] = [];
    for (const k of customOrder) {
      const found = byKey.get(k);
      if (found) {
        result.push(found);
        byKey.delete(k);
      }
    }
    for (const rem of base) {
      if (byKey.has(rem.key)) result.push(rem);
    }
    return result;
  })();

  const maxSlot = orderedTabs.length;
  const fabSlot =
    customFabSlot !== null
      ? Math.max(0, Math.min(maxSlot, customFabSlot))
      : Math.floor(orderedTabs.length / 2);

  const saveTabOrder = (nextKeys: string[]) => {
    setCustomOrder(nextKeys);
    AsyncStorage.setItem(TAB_ORDER_KEY, JSON.stringify(nextKeys)).catch(() => {});
  };

  const saveFabSlot = (nextSlot: number) => {
    const clamped = Math.max(0, Math.min(maxSlot, nextSlot));
    setCustomFabSlot(clamped);
    AsyncStorage.setItem(FAB_SLOT_KEY, String(clamped)).catch(() => {});
  };

  const handleLongPressItem = (key: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    setSelectedMoveKey(key);
  };

  const handleTapWhileMoving = (targetKey: string, targetSlotIndex: number) => {
    if (!selectedMoveKey) return;
    Haptics.selectionAsync().catch(() => {});

    if (selectedMoveKey === targetKey) {
      setSelectedMoveKey(null);
      return;
    }

    if (selectedMoveKey === '__fab__') {
      // Move + button to targetSlotIndex (or right after if target is to the right of current fabSlot)
      const nextSlot = targetSlotIndex < fabSlot ? targetSlotIndex : targetSlotIndex + 1;
      saveFabSlot(Math.min(maxSlot, nextSlot));
      setSelectedMoveKey(null);
      return;
    }

    if (targetKey === '__fab__') {
      const currentKeys = orderedTabs.map((t) => t.key);
      const fromIdx = currentKeys.indexOf(selectedMoveKey);
      if (fromIdx !== -1) {
        const nextSlot = fromIdx < fabSlot ? fromIdx : fromIdx + 1;
        saveFabSlot(Math.min(maxSlot, nextSlot));
      }
      setSelectedMoveKey(null);
      return;
    }

    // Swap two tab icons
    const currentKeys = orderedTabs.map((t) => t.key);
    const idxA = currentKeys.indexOf(selectedMoveKey);
    const idxB = currentKeys.indexOf(targetKey);
    if (idxA !== -1 && idxB !== -1) {
      const next = [...currentKeys];
      [next[idxA], next[idxB]] = [next[idxB], next[idxA]];
      saveTabOrder(next);
    }
    setSelectedMoveKey(null);
  };

  const barWidth = Math.min(width, 680);
  const bottomSafe = Math.max(insets.bottom, 10);
  const topBarH = 66;
  const barHeight = topBarH + bottomSafe;
  const barFill = themeMode === 'dark' ? '#1D1F24' : '#FFFFFF';
  const inactiveColor = themeMode === 'dark' ? '#BDBDBD' : '#828282';

  // Curved semicircular cradle centered at fabSlot
  const notchPath = (() => {
    const W = barWidth;
    const H = barHeight;
    const R = 24;
    const innerSlotW = (W - 16) / (maxSlot + 1);
    const rawNx = 8 + (fabSlot + 0.5) * innerSlotW;
    const nh = 54;
    const nd = 40;
    const nx = Math.max(R + nh, Math.min(W - R - nh, rawNx));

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

  const fabSelected = selectedMoveKey === '__fab__';

  const fabNode = (
    <View key="__fab_orb__" style={styles.fabSlotWrap}>
      <Pressable
        onPress={() => {
          if (selectedMoveKey) {
            handleTapWhileMoving('__fab__', fabSlot);
            return;
          }
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          onPressAdd();
        }}
        onLongPress={() => handleLongPressItem('__fab__')}
        delayLongPress={320}
        style={({ pressed }) => [
          styles.fabOuter,
          {
            borderColor: fabSelected ? theme.warning : barFill,
            shadowColor: theme.primary,
            transform: [{ scale: fabSelected ? 1.12 : pressed ? 0.94 : 1 }],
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
      </Pressable>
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
      const isMoveSelected = selectedMoveKey === tab.key;
      const color = isMoveSelected ? theme.warning : active ? theme.primary : inactiveColor;
      slotItems.push(
        <Pressable
          key={tab.key}
          onPress={() => {
            if (selectedMoveKey) {
              handleTapWhileMoving(tab.key, i);
              return;
            }
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onSelect(tab.key);
          }}
          onLongPress={() => handleLongPressItem(tab.key)}
          delayLongPress={320}
          style={[
            styles.tabButton,
            isMoveSelected && {
              backgroundColor: theme.primarySoft,
              borderRadius: 16,
              transform: [{ scale: 1.08 }],
            },
            selectedMoveKey && !isMoveSelected && { opacity: 0.78 },
          ]}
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
                  fontFamily: active || isMoveSelected ? FONTS.bold : FONTS.regular,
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

  const moveHintText =
    language === 'ku'
      ? 'شوێنێکی تر هەڵبژێرە بۆ گۆڕینەوە'
      : language === 'ar'
      ? 'اختر موقعاً آخر للتبديل'
      : 'Tap another icon to swap';
  const doneText = language === 'ku' ? 'تەواو' : language === 'ar' ? 'تم' : 'Done';
  const resetText = language === 'ku' ? 'سەرەتایی' : language === 'ar' ? 'افتراضي' : 'Reset';

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarWrapper,
        { paddingHorizontal: 0, paddingBottom: 0 },
      ]}
    >
      {selectedMoveKey && (
        <View
          style={[
            styles.moveHintPill,
            {
              backgroundColor: themeMode === 'dark' ? '#1E293B' : '#FFFFFF',
              borderColor: theme.primary,
            },
          ]}
        >
          <Text style={[styles.moveHintText, { color: theme.text }]}>{moveHintText}</Text>
          <Pressable
            onPress={() => {
              setCustomOrder(defaultKeys);
              setCustomFabSlot(Math.floor(defaultKeys.length / 2));
              AsyncStorage.multiRemove([TAB_ORDER_KEY, FAB_SLOT_KEY]).catch(() => {});
              setSelectedMoveKey(null);
            }}
            style={[styles.moveHintBtn, { backgroundColor: theme.inputBg }]}
          >
            <Text style={[styles.moveHintBtnTxt, { color: theme.textSecondary }]}>{resetText}</Text>
          </Pressable>
          <Pressable
            onPress={() => setSelectedMoveKey(null)}
            style={[styles.moveHintBtn, { backgroundColor: theme.primary }]}
          >
            <Text style={[styles.moveHintBtnTxt, { color: '#FFFFFF' }]}>✓ {doneText}</Text>
          </Pressable>
        </View>
      )}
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
  moveHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  moveHintText: {
    fontFamily: FONTS.bold,
    fontSize: 12,
  },
  moveHintBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  moveHintBtnTxt: {
    fontFamily: FONTS.bold,
    fontSize: 11,
  },
});
