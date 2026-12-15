// Bottom navigation bar for the signed-in tabs (Home, Ranks, Races, Profile).


import { ComponentProps } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, sizes } from '../theme/tokens';

export type MainTab = 'home' | 'ranks' | 'races' | 'profile';

type BottomTabBarProps = {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
};

const tabs: {
  key: MainTab;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
}[] = [
  {
    key: 'home',
    label: 'HOME',
    icon: 'map-outline',
  },
  {
    key: 'ranks',
    label: 'RANKS',
    icon: 'stats-chart-outline',
  },
  {
    key: 'races',
    label: 'RACES',
    icon: 'flag-outline',
  },
  {
    key: 'profile',
    label: 'PROFILE',
    icon: 'person-outline',
  },
];

export default function BottomTabBar({
  activeTab,
  onTabChange,
}: BottomTabBarProps) {
  // 16 dp below the icons, or the system inset if that is bigger.
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 16);

  return (
    <View
      style={[
        styles.container,
        { height: sizes.tabBarHeight - 16 + bottom, paddingBottom: bottom },
      ]}
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.key;

        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            onPress={() => onTabChange(tab.key)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
          >
            <Ionicons
              name={tab.icon}
              size={24}
              color={active ? colors.volt : colors.text2}
            />

            <Text
              style={[
                styles.label,
                active && styles.activeLabel,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Board .tabbar: 78 high, surface, 1 px top border, items centred.
  container: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    paddingTop: 8,
    paddingHorizontal: 6,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 48,
  },
  label: {
    color: colors.text2,
    fontFamily: fonts.bodySemi,
    fontSize: 10,
    letterSpacing: 0.6, // .06em
  },
  activeLabel: {
    color: colors.volt,
  },
});
