/**
 * RUTA: App.js (raíz del proyecto)
 * REEMPLAZA el archivo existente.
 *
 * Añade la nueva pestaña "Social" y navega a ChallengesScreen.
 */
import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StatusBar } from 'react-native';
import { NavigationContainer }            from '@react-navigation/native';
import { createBottomTabNavigator }       from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator }     from '@react-navigation/native-stack';
import { Ionicons }                       from '@expo/vector-icons';
import AsyncStorage                       from '@react-native-async-storage/async-storage';
import { SafeAreaProvider }               from 'react-native-safe-area-context';
import * as Linking                       from 'expo-linking';

import { useThemeStore }                  from './src/store/useThemeStore';
import { initApiToken, setApiToken, clearApiToken } from './src/services/api';
import { PlayerProvider }                 from './src/music/PlayerContext';

// Auth
import WelcomeScreen    from './src/screens/WelcomeScreen';
import LoginScreen      from './src/screens/LoginScreen';
import RegisterScreen   from './src/screens/RegisterScreen';

// Tabs
import HomeScreen       from './src/screens/HomeScreen';
import TrackingScreen   from './src/screens/TrackingScreen';
import FeedScreen       from './src/screens/FeedScreen';
import SocialHubScreen  from './src/screens/SocialHubScreen';
import ProfileScreen    from './src/screens/ProfileScreen';

// Stack
import ActivityDetailScreen from './src/screens/ActivityDetailScreen';
import WorkoutBuilderScreen from './src/screens/WorkoutBuilderScreen';
import RouteMapScreen       from './src/screens/RouteMapScreen';
import SettingsScreen       from './src/screens/SettingsScreen';
import RankingScreen        from './src/screens/RankingScreen';
import ChallengesScreen     from './src/screens/ChallengesScreen';
import HistoryScreen        from './src/screens/HistoryScreen';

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
            Feed:    focused ? 'people'          : 'people-outline',
            Social:  focused ? 'sparkles'        : 'sparkles-outline',
            Profile: focused ? 'person'          : 'person-outline',
          };
          return <Ionicons name={icons[route.name] || 'ellipse'} size={focused ? size + 1 : size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home"    component={HomeScreen}      options={{ tabBarLabel: 'Inicio' }} />
      <Tab.Screen name="Track"   component={TrackingScreen}  options={{ tabBarLabel: 'Grabar' }} />
      <Tab.Screen name="Feed"    component={FeedScreen}      options={{ tabBarLabel: 'Feed' }} />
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
  const { theme, loadTheme }      = useThemeStore();

  useEffect(() => {
    const init = async () => {
      await loadTheme();
      await initApiToken();        // CRÍTICO: antes de renderizar
      try {
        const token = await AsyncStorage.getItem('token');
        setUserToken(token || null);
      } catch { setUserToken(null); }
      finally { setLoading(false); }
    };
    init();
  }, []);

  useEffect(() => {
    const handleUrl = ({ url }) => {
      console.log('DEEP LINK:', url);
      // Después de conectar Spotify no tocamos el token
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
    await AsyncStorage.multiRemove(['token', 'user']);
    setUserToken(null);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <PlayerProvider>
      <SafeAreaProvider>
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
                <Stack.Screen name="WorkoutBuilder"  component={WorkoutBuilderScreen} />
                <Stack.Screen name="RouteMap"        component={RouteMapScreen} />
                <Stack.Screen name="Settings"        component={SettingsScreen} />
                <Stack.Screen name="Ranking"         component={RankingScreen} />
                <Stack.Screen name="Challenges"      component={ChallengesScreen} />
                <Stack.Screen name="History"         component={HistoryScreen} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </PlayerProvider>
  );
}