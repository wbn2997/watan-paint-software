import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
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

import { forgotPasswordRequest } from '../api/authApi';
import { ApiError } from '../api/errors';
import {
  AppTextField,
  BackButton,
  BrandLockup,
  PrimaryButton,
  ScreenBackground,
} from '../components';
import { strings } from '../constants/strings';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';
import { isValidEmail } from '../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isCompact, contentWidth } = useResponsive();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    Keyboard.dismiss();
    setMessage('');
    if (!email.trim()) {
      setError(strings.emailRequired);
      return;
    }
    if (!isValidEmail(email)) {
      setError(strings.emailInvalid);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const response = await forgotPasswordRequest(email.trim().toLowerCase());
      setMessage(response.message || strings.resetSent);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : strings.genericError);
    } finally {
      setSubmitting(false);
    }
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
              <BackButton onPress={() => navigation.goBack()} />
              <BrandLockup compact={isCompact} />
              <Text style={styles.title}>{strings.forgotPasswordTitle}</Text>
              <Text style={styles.copy}>{strings.forgotPasswordCopy}</Text>
              <View style={styles.form}>
                <AppTextField
                  icon="mail-outline"
                  placeholder={strings.emailAddressPlaceholder}
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value);
                    if (error) {
                      setError('');
                    }
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  error={error}
                />
                {message ? <Text style={styles.message}>{message}</Text> : null}
                <PrimaryButton
                  label={strings.sendReset}
                  onPress={handleSubmit}
                  loading={submitting}
                />
              </View>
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
    marginTop: spacing.sm,
    color: colors.silver,
    textAlign: 'center',
    ...typography.subtitle,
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
});
