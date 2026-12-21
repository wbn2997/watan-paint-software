import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

type AppTextFieldProps = TextInputProps & {
  icon: keyof typeof Ionicons.glyphMap;
  error?: string;
  rightAccessory?: ReactNode;
  compact?: boolean;
  variant?: 'dark' | 'light';
};

export function AppTextField({
  icon,
  error,
  rightAccessory,
  style,
  onFocus,
  onBlur,
  compact = false,
  variant = 'dark',
  ...inputProps
}: AppTextFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View>
      <View
        style={[
          styles.field,
          variant === 'light' ? styles.fieldLight : styles.fieldDark,
          compact && styles.fieldCompact,
          focused && (variant === 'light' ? styles.fieldFocusedLight : styles.fieldFocusedDark),
          Boolean(error) && styles.fieldError,
        ]}
      >
        <Ionicons
          name={icon}
          size={17}
          color={focused
            ? variant === 'light' ? colors.deepGreen : colors.brightGreen
            : colors.silverMuted}
          style={styles.leftIcon}
        />
        <TextInput
          placeholderTextColor={variant === 'light' ? colors.placeholder : colors.silverMuted}
          style={[
            styles.input,
            variant === 'light' ? styles.inputLight : styles.inputDark,
            compact && styles.inputCompact,
            style,
          ]}
          {...inputProps}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        {rightAccessory ? <View style={styles.right}>{rightAccessory}</View> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

type IconButtonProps = {
  name: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
  color?: string;
};

export function FieldIconButton({ name, onPress, accessibilityLabel, color = colors.silverMuted }: IconButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={styles.iconButton}
    >
      <Ionicons name={name} size={18} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    minHeight: 42,
    borderRadius: radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
  },
  fieldCompact: {
    minHeight: 42,
  },
  fieldDark: {
    backgroundColor: colors.inputDark,
    borderColor: colors.greenBorder,
  },
  fieldLight: {
    backgroundColor: colors.offWhite,
    borderColor: 'transparent',
  },
  fieldFocusedDark: {
    borderColor: colors.brightGreen,
    backgroundColor: colors.surfaceRaised,
  },
  fieldFocusedLight: {
    borderColor: colors.brightGreen,
    backgroundColor: colors.white,
  },
  fieldError: {
    borderColor: colors.error,
  },
  leftIcon: {
    marginRight: spacing.xs,
  },
  input: {
    flex: 1,
    paddingVertical: spacing.xs,
    ...typography.body,
  },
  inputDark: {
    color: colors.white,
  },
  inputLight: {
    color: colors.inputText,
  },
  inputCompact: {
    paddingVertical: spacing.xxs,
  },
  right: {
    marginLeft: spacing.xs,
  },
  iconButton: {
    padding: spacing.xxs,
  },
  error: {
    marginTop: spacing.xxs,
    marginLeft: spacing.xs,
    color: colors.error,
    ...typography.error,
  },
});
