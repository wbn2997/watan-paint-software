import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';

type SecondaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  compact?: boolean;
};

export function SecondaryButton({
  label,
  onPress,
  disabled = false,
  compact = false,
}: SecondaryButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        compact && styles.buttonCompact,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    minHeight: 46,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.silver,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  buttonCompact: {
    minHeight: 44,
  },
  pressed: {
    backgroundColor: colors.brightGreenSoft,
  },
  disabled: {
    opacity: 0.7,
  },
  label: {
    color: colors.white,
    ...typography.button,
  },
});
