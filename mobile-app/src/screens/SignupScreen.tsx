import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { registerRequest } from '../api/authApi';
import { ApiError } from '../api/errors';
import {
  AppTextField,
  BackButton,
  BrandLockup,
  PasswordField,
  PrimaryButton,
  ScreenBackground,
} from '../components';
import { strings } from '../constants/strings';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, typography } from '../theme';
import type { SignupFormErrors, SignupFormValues } from '../types';
import { isValidEmail, isValidMobile } from '../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'Signup'>;

const INITIAL_VALUES: SignupFormValues = {
  fullName: '',
  businessName: '',
  mobile: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function SignupScreen({ navigation }: Props) {
  const { isCompact, isShort, contentWidth } = useResponsive();
  const [values, setValues] = useState<SignupFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<SignupFormErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const dense = isCompact || isShort;
  const scrollRef = useRef<ScrollViewInstance>(null);

  const revealSubmit = () => {
    const scroll = () => {
      scrollRef.current?.scrollToEnd({ animated: true });
    };
    requestAnimationFrame(scroll);
    setTimeout(scroll, 120);
  };

  const updateField = (field: keyof SignupFormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) {
      setErrors((current) => ({ ...current, [field]: undefined }));
    }
  };

  const validate = () => {
    const nextErrors: SignupFormErrors = {};
    if (values.fullName.trim().length < 2) {
      nextErrors.fullName = strings.fullNameRequired;
    }
    if (values.businessName.trim().length < 2) {
      nextErrors.businessName = strings.businessNameRequired;
    }
    if (!values.mobile.trim()) {
      nextErrors.mobile = strings.mobileRequired;
    } else if (!isValidMobile(values.mobile)) {
      nextErrors.mobile = strings.mobileInvalid;
    }
    if (!values.email.trim()) {
      nextErrors.email = strings.emailRequired;
    } else if (!isValidEmail(values.email)) {
      nextErrors.email = strings.emailInvalid;
    }
    if (!values.password) {
      nextErrors.password = strings.passwordRequired;
    } else if (values.password.length < 8) {
      nextErrors.password = strings.passwordMin;
    }
    if (!values.confirmPassword) {
      nextErrors.confirmPassword = strings.passwordRequired;
    } else if (values.password !== values.confirmPassword) {
      nextErrors.confirmPassword = strings.passwordMismatch;
    }
    setErrors(nextErrors);
    if (!acceptedTerms) {
      setFormError('Please agree to the Terms & Conditions and Privacy Policy.');
      return false;
    }
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();
    setFormError('');
    if (!validate() || submitting) {
      return;
    }

    setSubmitting(true);
    try {
      const created = await registerRequest({
        full_name: values.fullName.trim(),
        business_name: values.businessName.trim(),
        mobile: values.mobile.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        confirm_password: values.confirmPassword,
      });
      navigation.replace('PendingApproval', { businessName: created.business_name });
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : strings.genericError);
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
            ref={scrollRef}
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            <Pressable style={styles.flex} onPress={Keyboard.dismiss}>
              <View style={[styles.content, { width: contentWidth }]}>
                <BackButton onPress={() => navigation.goBack()} />
                <BrandLockup compact dense />
                <Text style={[styles.heading, dense && styles.headingDense]}>
                  {strings.createAccount}
                </Text>
                <View style={[styles.form, dense && styles.formDense]}>
                  <AppTextField
                    icon="person-outline"
                    placeholder={strings.fullNamePlaceholder}
                    value={values.fullName}
                    compact={dense}
                    onChangeText={(value) => updateField('fullName', value)}
                    autoCapitalize="words"
                    returnKeyType="next"
                    error={errors.fullName}
                  />
                  <AppTextField
                    icon="business-outline"
                    placeholder={strings.businessNamePlaceholder}
                    value={values.businessName}
                    compact={dense}
                    onChangeText={(value) => updateField('businessName', value)}
                    autoCapitalize="words"
                    returnKeyType="next"
                    error={errors.businessName}
                  />
                  <AppTextField
                    icon="call-outline"
                    placeholder={strings.mobilePlaceholder}
                    value={values.mobile}
                    compact={dense}
                    onChangeText={(value) => updateField('mobile', value)}
                    keyboardType="phone-pad"
                    error={errors.mobile}
                  />
                  <AppTextField
                    icon="mail-outline"
                    placeholder={strings.emailAddressPlaceholder}
                    value={values.email}
                    compact={dense}
                    onChangeText={(value) => updateField('email', value)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    returnKeyType="next"
                    error={errors.email}
                  />
                  <PasswordField
                    placeholder={strings.passwordPlaceholder}
                    value={values.password}
                    compact={dense}
                    onChangeText={(value) => updateField('password', value)}
                    returnKeyType="next"
                    onFocus={revealSubmit}
                    error={errors.password}
                  />
                  <PasswordField
                    placeholder={strings.confirmPasswordPlaceholder}
                    value={values.confirmPassword}
                    compact={dense}
                    onChangeText={(value) => updateField('confirmPassword', value)}
                    returnKeyType="done"
                    onFocus={revealSubmit}
                    onSubmitEditing={handleSubmit}
                    error={errors.confirmPassword}
                  />
                  <View style={styles.termsRow}>
                    <Pressable
                      onPress={() => {
                        setAcceptedTerms((current) => !current);
                        setFormError('');
                      }}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: acceptedTerms }}
                      style={[styles.termsCheckbox, acceptedTerms && styles.termsCheckboxChecked]}
                      hitSlop={8}
                    >
                      {acceptedTerms ? <Text style={styles.termsCheckmark}>✓</Text> : null}
                    </Pressable>
                    <Text style={styles.termsText}>
                      I agree to the{' '}
                      <Text
                        style={styles.termsLink}
                        onPress={() => Alert.alert(
                          'Terms & Conditions',
                          `Please contact ${strings.supportEmail} to review the current terms.`,
                        )}
                      >
                        Terms & Conditions
                      </Text>
                      {' '}and{' '}
                      <Text
                        style={styles.termsLink}
                        onPress={() => Alert.alert(
                          'Privacy Policy',
                          `Please contact ${strings.supportEmail} to review the current privacy policy.`,
                        )}
                      >
                        Privacy Policy
                      </Text>
                    </Text>
                  </View>
                  {formError ? <Text style={styles.formError}>{formError}</Text> : null}
                  <View style={styles.actionFooter}>
                    <PrimaryButton
                      label={strings.createAccount}
                      compact={dense}
                      onPress={handleSubmit}
                      loading={submitting}
                    />
                  </View>
                </View>
              </View>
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
    paddingBottom: spacing.xl,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
  heading: {
    marginTop: spacing.sm,
    color: colors.white,
    ...typography.title,
  },
  headingDense: {
    marginTop: spacing.sm,
    fontSize: 22,
  },
  form: {
    width: '100%',
    flexGrow: 1,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  formDense: {
    gap: spacing.sm,
  },
  formError: {
    color: colors.error,
    textAlign: 'center',
    ...typography.error,
  },
  actionFooter: {
    marginTop: 'auto',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  termsCheckbox: {
    width: 18,
    height: 18,
    marginTop: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.silverMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  termsCheckboxChecked: {
    backgroundColor: colors.brightGreen,
    borderColor: colors.brightGreen,
  },
  termsCheckmark: {
    color: colors.racingGreen,
    fontSize: 13,
    fontWeight: '700',
  },
  termsText: {
    flex: 1,
    color: colors.silver,
    ...typography.link,
  },
  termsLink: {
    color: colors.brightGreen,
    textDecorationLine: 'underline',
  },
});
