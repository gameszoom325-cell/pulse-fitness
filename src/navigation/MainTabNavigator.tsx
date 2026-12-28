import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { ActivityScreen } from '../screens/activity/ActivityScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { ProgressScreen } from '../screens/progress/ProgressScreen';
import { WorkoutsScreen } from '../screens/workouts/WorkoutsScreen';
import { useTheme } from '../theme/ThemeContext';
import type { MainTabParamList } from '../types/navigation';

const Tab = createBottomTabNavigator<MainTabParamList>();

export const MainTabNavigator: React.FC = () => {
  const { colors, customization } = useTheme();
  const navMode = customization.navigationAppearance;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarShowLabel: navMode !== 'minimal',
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.divider,
          borderTopWidth: navMode === 'floating' ? 0 : StyleSheet.hairlineWidth,
          height: Platform.OS === 'ios' ? (navMode === 'minimal' ? 72 : 84) : navMode === 'minimal' ? 56 : 66,
          paddingBottom: Platform.OS === 'ios' ? 22 : 10,
          paddingTop: 8,
          position: 'absolute',
          ...(navMode === 'floating'
            ? {
                left: 16,
                right: 16,
                bottom: Platform.OS === 'ios' ? 14 : 10,
                borderRadius: 28,
                elevation: 8,
              }
            : {}),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarIcon: ({ focused, color, size }) => {
          let name: keyof typeof Ionicons.glyphMap = 'home';
          if (route.name === 'Home') name = focused ? 'home' : 'home-outline';
          else if (route.name === 'Activity') name = focused ? 'navigate' : 'navigate-outline';
          else if (route.name === 'Workouts') name = focused ? 'barbell' : 'barbell-outline';
          else if (route.name === 'Progress') name = focused ? 'stats-chart' : 'stats-chart-outline';
          else if (route.name === 'Profile') name = focused ? 'person' : 'person-outline';
          return <Ionicons name={name} size={size - 1} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Activity" component={ActivityScreen} />
      <Tab.Screen name="Workouts" component={WorkoutsScreen} />
      <Tab.Screen name="Progress" component={ProgressScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
};
