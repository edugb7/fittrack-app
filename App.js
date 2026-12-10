import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StatusBar, AppState } from 'react-native';
import { NavigationContainer }            from '@react-navigation/native';
import { createBottomTabNavigator }       from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator }     from '@react-navigation/native-stack';
import { Ionicons }                       from '@expo/vector-icons';
import { SafeAreaProvider }               from 'react-native-safe-area-context';
import * as Linking                       from 'expo-linking';

import { useThemeStore }                  from './src/store/useThemeStore';
import { applyWebTheme, installScrollTagger } from './src/theme/webTheme';
import { useLanguageStore }               from './src/i18n';
import { initApiToken, setApiToken, clearApiToken, setSessionExpiredHandler } from './src/services/api';
import { readToken, clearSession } from './src/services/secureStorage';
import { useHomeStore } from './src/store/useHomeStore';
import { flushQueue } from './src/services/offlineQueue';
import { initHealthAutoSync } from './src/services/health/sync';
import { PlayerProvider }                 from './src/music/PlayerContext';
import { AppDialogProvider }              from './src/components/AppDialog';
import LocationPermissionPrompt          from './src/components/LocationPermissionPrompt';

// Auth
import WelcomeScreen    from './src/screens/WelcomeScreen';
import LoginScreen      from './src/screens/LoginScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import RegisterScreen   from './src/screens/RegisterScreen';
import ChangePasswordScreen from './src/screens/ChangePasswordScreen';

// Tabs
import HomeScreen       from './src/screens/HomeScreen';
import TrackingScreen   from './src/screens/TrackingScreen';
import CrossScreen      from './src/screens/CrossScreen';
import FeedScreen       from './src/screens/FeedScreen';
import SocialHubScreen  from './src/screens/SocialHubScreen';
import CreatorsScreen from './src/screens/CreatorsScreen';
import CreatorProfileScreen from './src/screens/CreatorProfileScreen';
import ProfileScreen    from './src/screens/ProfileScreen';
import AthleteProfileScreen from './src/screens/AthleteProfileScreen';

// Stack
import ActivityDetailScreen from './src/screens/ActivityDetailScreen';
import ActivityFeedScreen from './src/screens/ActivityFeedScreen';
import CrossfitTimerScreen from './src/screens/CrossfitTimerScreen';
import WorkoutBuilderScreen from './src/screens/WorkoutBuilderScreen';
import RouteMapScreen       from './src/screens/RouteMapScreen';
import SettingsScreen       from './src/screens/SettingsScreen';
import BiometricLockScreen  from './src/screens/BiometricLockScreen';
import { shouldLockOnStart } from './src/services/biometrics';
import RankingScreen        from './src/screens/RankingScreen';
import ChallengesScreen     from './src/screens/ChallengesScreen';
import HistoryScreen        from './src/screens/HistoryScreen';
import GoalsScreen          from './src/screens/GoalsScreen';
import AchievementsScreen   from './src/screens/AchievementsScreen';
import ClubsScreen          from './src/screens/ClubsScreen';
import NotificationsScreen  from './src/screens/NotificationsScreen';
import TrainingPlanScreen   from './src/screens/TrainingPlanScreen';
import WellnessScreen       from './src/screens/WellnessScreen';
import AnalysisScreen       from './src/screens/AnalysisScreen';
import HeatmapScreen        from './src/screens/HeatmapScreen';
import RouteDetailScreen    from './src/screens/RouteDetailScreen';
import NewsScreen           from './src/screens/NewsScreen';
import EventsScreen         from './src/screens/EventsScreen';
import ThemeScreen          from './src/screens/ThemeScreen';
import WorkoutImportScreen  from './src/screens/WorkoutImportScreen';
import ExerciseRecordsScreen from './src/screens/ExerciseRecordsScreen';
import MyWhooshScreen       from './src/screens/MyWhooshScreen';
import GuidedClassScreen    from './src/screens/GuidedClassScreen';
import GuidedVideoScreen    from './src/screens/GuidedVideoScreen';
import LiveActivityScreen   from './src/screens/LiveActivityScreen';

const Tab   = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs({ setUserToken }) {
  const theme = useThemeStore((s) => s.theme);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.tabBar,
          borderTopColor:  theme.tabBarBorder,
          borderTopWidth:  1,
          height: 84,
          paddingBottom: 24,
          paddingTop: 10,
        },
        tabBarActiveTintColor:   theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
        tabBarIcon: ({ color, size, focused }) => {
          const icons = {
            Home:    focused ? 'home'            : 'home-outline',
            Track:   focused ? 'radio-button-on' : 'radio-button-off',
            Cross:   focused ? 'barbell'         : 'barbell-outline',
            Training: focused ? 'fitness'        : 'fitness-outline',
            Social:  focused ? 'sparkles'        : 'sparkles-outline',
            Profile: focused ? 'person'          : 'person-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse'} size={focused ? size + 1 : size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home"    component={HomeScreen}      options={{ tabBarLabel: 'Inicio' }} />
      <Tab.Screen name="Track"   component={TrackingScreen}  options={{ tabBarLabel: 'Grabar' }} />
      <Tab.Screen name="Cross"   component={CrossScreen}     options={{ tabBarLabel: 'Cross' }} />
      {/* Entrenamientos takes the slot the community feed used to occupy: the
          feed is read on Home, and this is a screen the athlete opens daily. */}
      <Tab.Screen name="Training" options={{ tabBarLabel: 'Entrenamientos' }}>
        {(props) => <WorkoutBuilderScreen {...props} asTab />}
      </Tab.Screen>
      <Tab.Screen name="Social"  component={SocialHubScreen} options={{ tabBarLabel: 'Social' }} />
      <Tab.Screen name="Profile" options={{ tabBarLabel: 'Perfil' }}>
        {(props) => <ProfileScreen {...props} setUserToken={setUserToken} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

export default function App() {
  const [loading, setLoading]     = useState(true);
  const [userToken, setUserToken] = useState(null);
  // The app starts locked when the athlete enabled biometric unlock: the
  // token is already in the keychain, but nothing renders until they verify.
  const [locked, setLocked]       = useState(false);
  const { theme, loadTheme }      = useThemeStore();
  const loadLanguage              = useLanguageStore((s) => s.loadLanguage);

  useEffect(() => {
    const init = async () => {
      // Everything below is independent, so it is resolved in a single round
      // instead of six awaits in series: the serial version delayed the first
      // frame by the sum of the slowest storage and native calls.
      const [token, lockEnabled] = await Promise.all([
        readToken().catch(() => null),
        shouldLockOnStart().catch(() => false),
        loadTheme().catch(() => {}),
        loadLanguage().catch(() => {}),
        initApiToken().catch(() => {}),
      ]);

      setUserToken(token || null);
      // Only lock a session that actually exists: showing the lock to someone
      // who is not signed in would be a dead end.
      setLocked(Boolean(token) && lockEnabled);
      setLoading(false);

      // Offline queue replay is not needed for the first frame.
      if (token) flushQueue().catch(() => {});
    };
    init();
  }, []);

  // Keep browser-native input chrome (autofill background, focus ring) in
  // sync with the active palette. No-op on native platforms.
  useEffect(() => { applyWebTheme(theme); }, [theme]);

  // Import Apple Watch workouts in the background without user action.
  useEffect(() => {
    if (!userToken) return undefined;
    // Deferred past the first frame: HealthKit enumeration is expensive and
    // used to compete with the initial render on cold starts.
    const timer = setTimeout(() => { initHealthAutoSync(); }, 2500);
    return () => clearTimeout(timer);
  }, [userToken]);

  // Re-lock on return from the background, so handing an unlocked phone to
  // someone else does not expose the session. A short grace period keeps the
  // lock from firing every time the athlete glances at a notification.
  useEffect(() => {
    if (!userToken) return undefined;

    const LOCK_AFTER_MS = 60 * 1000;
    let hiddenAt = null;

    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background' || next === 'inactive') {
        if (hiddenAt === null) hiddenAt = Date.now();
        return;
      }
      if (next !== 'active' || hiddenAt === null) return;
      const away = Date.now() - hiddenAt;
      hiddenAt = null;
      if (away < LOCK_AFTER_MS) return;
      shouldLockOnStart()
        .then((on) => { if (on) setLocked(true); })
        .catch(() => {});
    });

    return () => sub.remove();
  }, [userToken]);

  // A dead refresh token must send the user back to the login screen instead
  // of leaving them on a screen where every request fails.
  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearApiToken();
      useHomeStore.getState().clear();
      setUserToken(null);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  // Touch-scroll hints for every ScrollView rendered by react-native-web.
  useEffect(() => { installScrollTagger(); }, []);

  useEffect(() => {
    const handleUrl = ({ url }) => {
      // Never log the full URL: deep links can carry tokens or user identifiers.
      console.log('DEEP LINK recibido:', String(url).split('?')[0]);
    };
    const sub = Linking.addEventListener('url', handleUrl);
    Linking.getInitialURL().then((url) => { if (url) handleUrl({ url }); });
    return () => sub.remove();
  }, []);

  const handleSetUserToken = (token) => {
    setApiToken(token);
    setUserToken(token);
  };

  const handleLogout = async () => {
    clearApiToken();
    await clearSession();
    // Drop cached feed data so the next account never sees the previous one.
    useHomeStore.getState().clear();
    setUserToken(null);
    // A lock over the login screen would be a dead end.
    setLocked(false);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  // The lock sits in front of the whole navigator, so no screen mounts and no
  // request fires until the athlete is verified.
  if (locked) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
        <BiometricLockScreen
          onUnlock={() => setLocked(false)}
          onSignOut={handleLogout}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <PlayerProvider>
      <SafeAreaProvider>
        <AppDialogProvider>
          <LocationPermissionPrompt enabled={Boolean(userToken) && !locked} />
          <StatusBar
            barStyle={theme.isDark ? 'light-content' : 'dark-content'}
            backgroundColor={theme.background}
          />
          <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
            {userToken == null ? (
              <>
                <Stack.Screen name="Welcome"  component={WelcomeScreen} />
                <Stack.Screen name="Login">
                  {(props) => <LoginScreen  {...props} setUserToken={handleSetUserToken} />}
                </Stack.Screen>
                <Stack.Screen name="Register">
                  {(props) => <RegisterScreen {...props} setUserToken={handleSetUserToken} />}
                </Stack.Screen>
                <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              </>
            ) : (
              <>
                <Stack.Screen name="Main">
                  {(props) => (
                    <MainTabs {...props} setUserToken={(t) => {
                      if (!t) handleLogout(); else handleSetUserToken(t);
                    }} />
                  )}
                </Stack.Screen>
                <Stack.Screen name="ActivityDetail"  component={ActivityDetailScreen} />
                <Stack.Screen name="ActivityFeed"    component={ActivityFeedScreen} />
                <Stack.Screen name="Feed"            component={FeedScreen} />
                <Stack.Screen name="CrossfitTimer"   component={CrossfitTimerScreen} />
                <Stack.Screen name="WorkoutBuilder"  component={WorkoutBuilderScreen} />
                <Stack.Screen name="RouteMap"        component={RouteMapScreen} />
                <Stack.Screen name="Settings"        component={SettingsScreen} />
                <Stack.Screen name="Creators"        component={CreatorsScreen} />
                <Stack.Screen name="CreatorProfile"  component={CreatorProfileScreen} />
                <Stack.Screen name="AthleteProfile"  component={AthleteProfileScreen} />
                <Stack.Screen name="ChangePassword"  component={ChangePasswordScreen} />
                <Stack.Screen name="Ranking"         component={RankingScreen} />
                <Stack.Screen name="Challenges"      component={ChallengesScreen} />
                <Stack.Screen name="History"         component={HistoryScreen} />
                <Stack.Screen name="Goals"           component={GoalsScreen} />
                <Stack.Screen name="Achievements"    component={AchievementsScreen} />
                <Stack.Screen name="Clubs"           component={ClubsScreen} />
                <Stack.Screen name="Notifications"   component={NotificationsScreen} />
                <Stack.Screen name="TrainingPlan"    component={TrainingPlanScreen} />
                <Stack.Screen name="Wellness"        component={WellnessScreen} />
                <Stack.Screen name="Analysis"        component={AnalysisScreen} />
                <Stack.Screen name="Heatmap"         component={HeatmapScreen} />
                <Stack.Screen name="RouteDetail"     component={RouteDetailScreen} />
                <Stack.Screen name="News"            component={NewsScreen} />
                <Stack.Screen name="Events"          component={EventsScreen} />
                <Stack.Screen name="Theme"           component={ThemeScreen} />
                <Stack.Screen name="WorkoutImport"   component={WorkoutImportScreen} />
                <Stack.Screen name="ExerciseRecords"  component={ExerciseRecordsScreen} />
                <Stack.Screen name="MyWhoosh"        component={MyWhooshScreen} />
                <Stack.Screen name="GuidedClass"     component={GuidedClassScreen} />
                <Stack.Screen name="GuidedVideo"     component={GuidedVideoScreen} />
                <Stack.Screen
                  name="LiveActivity"
                  component={LiveActivityScreen}
                  options={{ animation: 'slide_from_bottom' }}
                />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
        </AppDialogProvider>
      </SafeAreaProvider>
    </PlayerProvider>
  );
}