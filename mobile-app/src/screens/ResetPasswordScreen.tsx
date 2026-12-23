import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { resetPasswordRequest, validateResetTokenRequest } from '../api/authApi';
import { ApiError } from '../api/errors';
import {
  AppTextField,
  BackButton,
  BrandLockup,
  FieldIconButton,
  PrimaryButton,
  ScreenBackground,
} from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ResetPassword'>;

export function ResetPasswordScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isCompact, contentWidth } = useResponsive();
  const { user, logout } = useAuth();
  const token = (route.params?.token || '').trim();

  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setChecking(false);
      setTokenValid(false);
      setError('This password reset link is invalid or has expired. Please request a new one.');
      return;
    }
    validateResetTokenRequest(token)
      .then((res) => {
        if (cancelled) return;
        setTokenValid(Boolean(res.valid));
        if (!res.valid) {
          setError(res.message || 'This password reset link is invalid or has expired.');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setTokenValid(false);
        setError(err instanceof ApiError ? err.message : strings.genericError);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    const goToLogin = async () => {
    if (user) {
      await logout();
      return;
    }
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async () => {
    Keyboard.dismiss();
    setError('');
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const response = await resetPasswordRequest({
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccessMessage(
        response.message || 'Your password has been reset successfully. You can now sign in.',
      );
      setTokenValid(false);
      setNewPassword('');
      setConfirmPassword('');
      if (user) {
        await logout();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : strings.genericError);
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = async () => {
    if (user) {
      await logout();
      return;
    }
    navigation.reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
              paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable onPress={Keyboard.dismiss}>
            <View style={[styles.content, { width: contentWidth }]}>
              <BackButton onPress={() => void goToLogin()} />
              <BrandLockup compact={isCompact} />
              <Text style={styles.title}>Set New Password</Text>

              {checking ? (
                <View style={styles.loadingBlock}>
                  <ActivityIndicator color={colors.brightGreen} />
                  <Text style={styles.copy}>Verifying your reset link…</Text>
                </View>
              ) : successMessage ? (
                <View style={styles.form}>
                  <Text style={styles.message}>{successMessage}</Text>
                  <PrimaryButton
                    label="Back to Sign In"
                    onPress={() => void goToLogin()}
                  />
                </View>
              ) : tokenValid ? (
                <View style={styles.form}>
                  <Text style={styles.copy}>
                    Enter and confirm a new password for your WATAN account.
                  </Text>
                  <AppTextField
                    icon="lock-closed-outline"
                    placeholder="New Password (min 8 characters)"
                    value={newPassword}
                    onChangeText={(value) => {
                      setNewPassword(value);
                      if (error) setError('');
                    }}
                    secureTextEntry={!showNew}
                    rightAccessory={
                      <FieldIconButton
                        name={showNew ? 'eye-off-outline' : 'eye-outline'}
                        onPress={() => setShowNew((prev) => !prev)}
                        accessibilityLabel={showNew ? 'Hide password' : 'Show password'}
                      />
                    }
                  />
                  <AppTextField
                    icon="lock-closed-outline"
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChangeText={(value) => {
                      setConfirmPassword(value);
                      if (error) setError('');
                    }}
                    secureTextEntry={!showConfirm}
                    rightAccessory={
                      <FieldIconButton
                        name={showConfirm ? 'eye-off-outline' : 'eye-outline'}
                        onPress={() => setShowConfirm((prev) => !prev)}
                        accessibilityLabel={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      />
                    }
                  />
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <PrimaryButton
                    label="Reset Password"
                    onPress={() => void handleSubmit()}
                    loading={submitting}
                  />
                </View>
              ) : (
                <View style={styles.form}>
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <PrimaryButton
                    label="Request New Reset Link"
                    onPress={() => navigation.navigate('ForgotPassword')}
                  />
                </View>
              )}
            </View>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
  },
  title: {
    marginTop: spacing.lg,
    color: colors.white,
    textAlign: 'center',
    ...typography.title,
  },
  copy: {
    marginTop: spacing.xs,
    color: colors.silver,
    textAlign: 'center',
    ...typography.subtitle,
  },
  loadingBlock: {
    marginTop: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  form: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  message: {
    color: colors.brightGreen,
    textAlign: 'center',
    ...typography.link,
  },
  error: {
    color: colors.error,
    textAlign: 'center',
    ...typography.error,
  },
});
