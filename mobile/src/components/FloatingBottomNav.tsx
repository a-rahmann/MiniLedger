import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { WalkthroughTarget } from './WalkthroughTarget';

export type NavTabKey = 'dashboard' | 'insights' | 'calculator' | 'history';

interface FloatingBottomNavProps {
  activeTab: NavTabKey;
  onSelectTab: (tab: NavTabKey) => void;
  onPressAdd: () => void;
}

interface TabItemConfig {
  key: NavTabKey;
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const TABS: TabItemConfig[] = [
  { key: 'dashboard', label: 'Home', activeIcon: 'grid', inactiveIcon: 'grid-outline' },
  { key: 'insights', label: 'Insights', activeIcon: 'bar-chart', inactiveIcon: 'bar-chart-outline' },
  { key: 'calculator', label: 'Calculator', activeIcon: 'calculator', inactiveIcon: 'calculator-outline' },
  { key: 'history', label: 'History', activeIcon: 'time', inactiveIcon: 'time-outline' }
];

export const FloatingBottomNav: React.FC<FloatingBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onPressAdd
}) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  // Capsule background color for active destination (solid surface to avoid Android elevation artifacts)
  const activeCapsuleBg = isDark ? colors.surfaceElevated : '#E5EEF6';
  const activeCapsuleBorder = isDark ? colors.border : '#D0E0F0';
  const activeIconColor = colors.primary;
  const activeTextColor = colors.text;
  const inactiveColor = isDark ? '#A9B8C7' : '#5A6E85';

  // Render a standard destination tab (icon with label directly below)
  const renderTab = (tab: TabItemConfig) => {
    const isActive = activeTab === tab.key;

    return (
      <TouchableOpacity
        key={tab.key}
        style={[
          styles.tabItem,
          isActive && [
            styles.activeCapsule,
            { backgroundColor: activeCapsuleBg, borderColor: activeCapsuleBorder }
          ]
        ]}
        onPress={() => onSelectTab(tab.key)}
        activeOpacity={0.75}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        accessibilityRole="button"
        accessibilityState={{ selected: isActive }}
        accessibilityLabel={`${tab.label} Tab`}
      >
        <Ionicons
          name={isActive ? tab.activeIcon : tab.inactiveIcon}
          size={19}
          color={isActive ? activeIconColor : inactiveColor}
        />
        <Text
          style={[
            styles.tabLabel,
            { color: isActive ? activeTextColor : inactiveColor },
            isActive && styles.activeTabLabel
          ]}
          numberOfLines={1}
        >
          {tab.label}
        </Text>
      </TouchableOpacity>
    );
  };

  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10);

  return (
    <View
      style={[
        styles.outerWrapper,
        { bottom: bottomInset }
      ]}
      pointerEvents="box-none"
    >
      <WalkthroughTarget
        id="bottom-nav-bar"
        style={[
          styles.pillContainer,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            shadowColor: colors.shadowColor
          }
        ]}
      >
        {/* 1. Home */}
        {renderTab(TABS[0])}

        {/* 2. Insights */}
        {renderTab(TABS[1])}

        {/* 3. Central Add Button */}
        <WalkthroughTarget
          id="nav-add-button"
          style={{ width: 44, height: 44, marginHorizontal: 4 }}
        >
          <TouchableOpacity
            style={[
              styles.centerAddButton,
              {
                backgroundColor: isDark ? colors.surfaceElevated : colors.cardSecondary,
                borderColor: colors.border,
                marginHorizontal: 0
              }
            ]}
            onPress={onPressAdd}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Add loan or repayment"
          >
            <Ionicons name="add" size={24} color={colors.primary} />
          </TouchableOpacity>
        </WalkthroughTarget>

        {/* 4. Calculator */}
        {renderTab(TABS[2])}

        {/* 5. History */}
        {renderTab(TABS[3])}
      </WalkthroughTarget>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 999
  },
  pillContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: 64,
    borderRadius: 9999, // 100% capsule-shaped floating pill
    borderWidth: 1,
    paddingHorizontal: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
    paddingHorizontal: 4,
    height: 48,
    borderRadius: 9999,
    marginHorizontal: 2
  },
  activeCapsule: {
    borderWidth: 1,
    borderRadius: 9999
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 3,
    letterSpacing: -0.2,
    backgroundColor: 'transparent'
  },
  activeTabLabel: {
    fontWeight: '700',
    backgroundColor: 'transparent'
  },
  centerAddButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3
  }
});
