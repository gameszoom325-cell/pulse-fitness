import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { PulseLogo } from '../components/PulseLogo';
import { useAuth } from '../context/AuthContext';
import { AuthScreen } from '../screens/auth/AuthScreen';
import { AboutPulseScreen } from '../screens/profile/AboutPulseScreen';
import { CameraCalibrationScreen } from '../screens/camera/CameraCalibrationScreen';
import { ExerciseSelectionScreen } from '../screens/camera/ExerciseSelectionScreen';
import { LiveCameraWorkoutScreen } from '../screens/camera/LiveCameraWorkoutScreen';
import { LivePoseTrackingScreen } from '../screens/camera/LivePoseTrackingScreen';
import { CoopHistoryScreen } from '../screens/coop/CoopHistoryScreen';
import { CoopLobbyScreen } from '../screens/coop/CoopLobbyScreen';
import { CoopResultsScreen } from '../screens/coop/CoopResultsScreen';
import { CreateRoomScreen } from '../screens/coop/CreateRoomScreen';
import { JoinRoomScreen } from '../screens/coop/JoinRoomScreen';
import { LiveCoopWorkoutScreen } from '../screens/coop/LiveCoopWorkoutScreen';
import { CustomizationScreen } from '../screens/profile/CustomizationScreen';
import { LegalScreen } from '../screens/profile/LegalScreen';
import { RemindersScreen } from '../screens/profile/RemindersScreen';
import { SafetyScreen } from '../screens/profile/SafetyScreen';
import { AvatarPetScreen } from '../screens/gamification/AvatarPetScreen';
import { GamificationScreen } from '../screens/gamification/GamificationScreen';
import { MonthlyWrappedScreen } from '../screens/gamification/MonthlyWrappedScreen';
import { TerritoryStoryScreen } from '../screens/gamification/TerritoryStoryScreen';
import { FriendsScreen } from '../screens/social/FriendsScreen';
import { GroupsScreen } from '../screens/social/GroupsScreen';
import { LeaderboardScreen } from '../screens/social/LeaderboardScreen';
import { SocialHubScreen } from '../screens/social/SocialHubScreen';
import { ExerciseDetailScreen } from '../screens/workouts/ExerciseDetailScreen';
import { LiveWorkoutScreen } from '../screens/workouts/LiveWorkoutScreen';
import { RoutineBuilderScreen } from '../screens/workouts/RoutineBuilderScreen';
import { WorkoutSummaryScreen } from '../screens/workouts/WorkoutSummaryScreen';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../types/navigation';
import { MainTabNavigator } from './MainTabNavigator';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { user, loading } = useAuth();
  const { colors } = useTheme();

  if (loading) {
    return (
      <View style={[styles.loader, { backgroundColor: '#07080D' }]}>
        <PulseLogo size={112} showWordmark showTagline style={{ flexDirection: 'column', gap: 12 }} />
        <ActivityIndicator size="small" color={colors.accent} style={{ marginTop: 24 }} />
      </View>
    );
  }

  const navTheme = {
    ...(colors.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(colors.isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.backgroundSecondary,
      text: colors.text,
      border: colors.divider,
      primary: colors.accent,
    },
  };

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="MainTabs" component={MainTabNavigator} />
        <Stack.Screen
          name="LiveWorkout"
          component={LiveWorkoutScreen}
          options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
        />
        <Stack.Screen name="ExerciseDetail" component={ExerciseDetailScreen} />
        <Stack.Screen
          name="RoutineBuilder"
          component={RoutineBuilderScreen}
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="Reminders" component={RemindersScreen} />
        <Stack.Screen
          name="WorkoutSummary"
          component={WorkoutSummaryScreen}
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="SocialHub" component={SocialHubScreen} />
        <Stack.Screen name="Friends" component={FriendsScreen} />
        <Stack.Screen name="Groups" component={GroupsScreen} />
        <Stack.Screen name="Leaderboards" component={LeaderboardScreen} />
        <Stack.Screen name="Gamification" component={GamificationScreen} />
        <Stack.Screen name="AvatarPet" component={AvatarPetScreen} />
        <Stack.Screen name="TerritoryStory" component={TerritoryStoryScreen} />
        <Stack.Screen name="MonthlyWrapped" component={MonthlyWrappedScreen} />
        <Stack.Screen name="Customization" component={CustomizationScreen} />
        <Stack.Screen name="Safety" component={SafetyScreen} />
        <Stack.Screen name="Legal" component={LegalScreen} />
        <Stack.Screen name="LiveCameraWorkout" component={LiveCameraWorkoutScreen} />
        <Stack.Screen name="ExerciseSelection" component={ExerciseSelectionScreen} />
        <Stack.Screen name="CameraCalibration" component={CameraCalibrationScreen} />
        <Stack.Screen name="LivePoseTracking" component={LivePoseTrackingScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="CoopLobby" component={CoopLobbyScreen} />
        <Stack.Screen name="CreateRoom" component={CreateRoomScreen} />
        <Stack.Screen name="JoinRoom" component={JoinRoomScreen} />
        <Stack.Screen name="LiveCoopWorkout" component={LiveCoopWorkoutScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="CoopResults" component={CoopResultsScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="CoopHistory" component={CoopHistoryScreen} />
        <Stack.Screen name="AboutPulse" component={AboutPulseScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
