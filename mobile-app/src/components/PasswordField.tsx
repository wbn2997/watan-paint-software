import { useState } from 'react';
import { TextInputProps } from 'react-native';

import { AppTextField, FieldIconButton } from './AppTextField';

type PasswordFieldProps = Omit<TextInputProps, 'secureTextEntry'> & {
  error?: string;
  compact?: boolean;
  variant?: 'dark' | 'light';
};

export function PasswordField({ error, compact, variant, ...inputProps }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <AppTextField
      icon="lock-closed-outline"
      error={error}
      compact={compact}
      variant={variant}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      textContentType="password"
      rightAccessory={
        <FieldIconButton
          name={visible ? 'eye-off-outline' : 'eye-outline'}
          onPress={() => setVisible((current) => !current)}
          accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        />
      }
      {...inputProps}
    />
  );
}
