import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { FavoritesScreen } from '../screens/FavoritesScreen';
import { SavedTintersScreen } from '../screens/SavedTintersScreen';
import { ForgotPasswordScreen } from '../screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '../screens/ResetPasswordScreen';
import { FormulaDetailScreen } from '../screens/FormulaDetailScreen';
import { FormulaReadyScreen } from '../screens/FormulaReadyScreen';
import { CustomMixBuilderScreen } from '../screens/CustomMixBuilderScreen';
import { CustomMixesScreen } from '../screens/CustomMixesScreen';
import { PersonalFormulaDetailScreen } from '../screens/PersonalFormulaDetailScreen';
import { LandingScreen } from '../screens/LandingScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { PendingApprovalScreen } from '../screens/PendingApprovalScreen';
import { SelectTintersScreen } from '../screens/SelectTintersScreen';
import { SignupScreen } from '../screens/SignupScreen';
import { colors } from '../theme';
import { CustomerTabs } from './CustomerTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { user, isReady } = useAuth();

  if (!isReady) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={colors.brightGreen} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: colors.racingGreen },
      }}
    >
      {user ? (
        <>
          <Stack.Screen name="MainTabs" component={CustomerTabs} />
          <Stack.Screen name="SelectTinters" component={SelectTintersScreen} />
          <Stack.Screen name="FormulaDetail" component={FormulaDetailScreen} />
          <Stack.Screen name="FormulaReady" component={FormulaReadyScreen} />
          <Stack.Screen name="Favorites" component={FavoritesScreen} />
          <Stack.Screen name="SavedTinters" component={SavedTintersScreen} />
          <Stack.Screen name="CustomMixBuilder" component={CustomMixBuilderScreen} />
          <Stack.Screen name="CustomMixes" component={CustomMixesScreen} />
          <Stack.Screen name="PersonalFormulaDetail" component={PersonalFormulaDetailScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Landing" component={LandingScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Signup" component={SignupScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
          <Stack.Screen name="PendingApproval" component={PendingApprovalScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.racingGreen,
  },
});
