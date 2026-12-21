import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HistoryScreen } from '../screens/HistoryScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { SearchShadesScreen } from '../screens/SearchShadesScreen';
import { colors } from '../theme';
import type { CustomerTabParamList } from './types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();

const ICONS: Record<keyof CustomerTabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  Search: 'search',
  History: 'time-outline',
  Profile: 'person-outline',
};

const ACTIVE_ICONS: Record<keyof CustomerTabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  Search: 'search',
  History: 'time',
  Profile: 'person',
};

export function CustomerTabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.brightGreen,
        tabBarInactiveTintColor: colors.silverMuted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600', marginBottom: 1 },
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: '#E3E9E4',
          height: 54 + bottomPad,
          paddingTop: 4,
          paddingBottom: bottomPad,
        },
        tabBarIcon: ({ color, focused }) => (
          <Ionicons
            name={focused ? ACTIVE_ICONS[route.name] : ICONS[route.name]}
            size={18}
            color={color}
          />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen name="Search" component={SearchShadesScreen} options={{ tabBarLabel: 'Search' }} />
      <Tab.Screen name="History" component={HistoryScreen} options={{ tabBarLabel: 'History' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarLabel: 'Profile' }} />
    </Tab.Navigator>
  );
}
