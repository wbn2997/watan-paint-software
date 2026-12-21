import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/errors';
import {
  AppTextField,
  BrandLockup,
  PasswordField,
  PrimaryButton,
  SecondaryButton,
  ScreenBackground,
} from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';
import type { LoginFormErrors } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { contentWidth, isShort } = useResponsive();
  const { login } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginFormErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 480,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 480,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [fade, rise]);

  const validate = () => {
    const nextErrors: LoginFormErrors = {};
    if (!identifier.trim()) {
      nextErrors.identifier = strings.identifierRequired;
    }
    if (!password) {
      nextErrors.password = strings.passwordRequired;
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleLogin = async () => {
    Keyboard.dismiss();
    setFormError('');
    if (!validate() || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      await login(identifier, password, rememberMe);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'ACCOUNT_PENDING') {
          navigation.navigate('PendingApproval', {
            businessName: error.businessName || 'Your workshop',
          });
          return;
        }
        setFormError(error.message);
      } else {
        setFormError(strings.genericError);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            <Pressable style={styles.flex} onPress={Keyboard.dismiss}>
              <Animated.View
                style={[
                  styles.content,
                  {
                    width: contentWidth,
                    opacity: fade,
                    transform: [{ translateY: rise }],
                  },
                ]}
              >
                <BrandLockup compact dense />
                <View style={styles.heading}>
                  <Text style={styles.title}>Welcome Back</Text>
                  <Text style={styles.subtitle}>Sign in to your WATAN account</Text>
                </View>
                <View style={[styles.spacer, isShort && styles.spacerShort]} />
                <View style={styles.form}>
                  <AppTextField
                    icon="mail-outline"
                    placeholder={strings.emailPlaceholder}
                    value={identifier}
                    compact
                    onChangeText={(value) => {
                      setIdentifier(value);
                      if (errors.identifier) {
                        setErrors((current) => ({ ...current, identifier: undefined }));
                      }
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    textContentType="username"
                    error={errors.identifier}
                  />
                  <PasswordField
                    placeholder={strings.passwordPlaceholder}
                    value={password}
                    compact
                    onChangeText={(value) => {
                      setPassword(value);
                      if (errors.password) {
                        setErrors((current) => ({ ...current, password: undefined }));
                      }
                    }}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                    error={errors.password}
                  />
                  {formError ? <Text style={styles.formError}>{formError}</Text> : null}
                  <View style={styles.formOptions}>
                    <Pressable
                      onPress={() => setRememberMe((current) => !current)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: rememberMe }}
                      style={styles.remember}
                      hitSlop={4}
                    >
                      <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                        {rememberMe ? <Text style={styles.checkmark}>✓</Text> : null}
                      </View>
                      <Text style={styles.rememberText}>Remember me</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        Keyboard.dismiss();
                        navigation.navigate('ForgotPassword');
                      }}
                      accessibilityRole="button"
                      style={styles.forgotTouchTarget}
                      hitSlop={4}
                    >
                      <Text style={styles.forgot}>{strings.forgotPassword}</Text>
                    </Pressable>
                  </View>
                  <View style={styles.actionFooter}>
                    <PrimaryButton
                      label={strings.login}
                      compact
                      onPress={handleLogin}
                      loading={submitting}
                    />
                    <View style={styles.orRow}>
                      <View style={styles.separator} />
                      <Text style={styles.or}>or</Text>
                      <View style={styles.separator} />
                    </View>
                    <SecondaryButton
                      label="Create New Account"
                      compact
                      onPress={() => navigation.navigate('Signup')}
                    />
                  </View>
                </View>
              </Animated.View>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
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
    paddingBottom: spacing.lg,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
  spacer: {
    flexGrow: 1,
    minHeight: spacing.xs,
    maxHeight: 112,
  },
  spacerShort: {
    maxHeight: 48,
  },
  form: {
    width: '100%',
    flexGrow: 1,
    gap: spacing.sm,
  },
  actionFooter: {
    marginTop: 'auto',
    gap: spacing.sm,
  },
  heading: {
    width: '100%',
    marginTop: spacing.sm,
    gap: spacing.xs,
    alignItems: 'center',
  },
  title: {
    color: colors.white,
    textAlign: 'center',
    ...typography.title,
  },
  subtitle: {
    color: colors.silver,
    textAlign: 'center',
    ...typography.subtitle,
  },
  formOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  remember: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  forgotTouchTarget: {
    minHeight: 40,
    justifyContent: 'center',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.silverMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.brightGreen,
    borderColor: colors.brightGreen,
  },
  checkmark: {
    color: colors.racingGreen,
    fontSize: 13,
    fontWeight: '700',
  },
  rememberText: {
    color: colors.white,
    ...typography.link,
  },
  forgot: {
    color: colors.brightGreen,
    ...typography.link,
  },
  or: {
    color: colors.silverMuted,
    ...typography.link,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginVertical: -spacing.xxs,
  },
  separator: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.greenBorder,
  },
  formError: {
    color: colors.error,
    textAlign: 'center',
    ...typography.error,
  },
});
