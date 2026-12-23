import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import { NavigationContainer, DarkTheme, type LinkingOptions } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from './src/context/AuthContext';
import { CustomerDataCacheProvider } from './src/context/CustomerDataCacheContext';
import { TinterSelectionProvider } from './src/context/TinterSelectionContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import type { RootStackParamList } from './src/navigation/types';
import { colors } from './src/theme';

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [
    'watanpaint://',
    'watan://',
    'exp://192.168.1.6:8081/--/',
    'exp://',
    'https://watan-paint-software.onrender.com',
  ],
  config: {
    screens: {
      Login: 'login',
      ForgotPassword: 'forgot-password',
      ResetPassword: {
        path: 'reset-password',
        parse: {
          token: (token: string) => String(token || '').trim(),
        },
      },
    },
  },
};

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.racingGreen,
    card: colors.racingGreen,
    primary: colors.brightGreen,
    text: colors.white,
    border: colors.greenBorder,
  },
};

export default function App() {
  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={colors.brightGreen} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <AuthProvider>
          <CustomerDataCacheProvider>
            <TinterSelectionProvider>
              <NavigationContainer theme={navigationTheme} linking={linking}>
                <StatusBar style="light" />
                <RootNavigator />
              </NavigationContainer>
            </TinterSelectionProvider>
          </CustomerDataCacheProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.racingGreen,
  },
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.racingGreen,
  },
});
