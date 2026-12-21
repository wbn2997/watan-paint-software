import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { strings } from '../constants/strings';
import { colors, radii, spacing, typography } from '../theme';
import { BackButton } from './BackButton';

type WorkspaceHeaderProps = {
  title: string;
  onBack?: () => void;
  onHome?: () => void;
  homeDisabled?: boolean;
  onProfile?: () => void;
  onLogout?: () => void;
};

export function WorkspaceHeader({
  title,
  onBack,
  onHome,
  homeDisabled = false,
  onProfile,
  onLogout,
}: WorkspaceHeaderProps) {
  return (
    <View style={styles.wrap}>
      {onBack ? <BackButton onPress={onBack} /> : <View style={styles.sideSlot} />}
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.actions}>
        {onHome ? (
          <Pressable
            onPress={onHome}
            disabled={homeDisabled}
            accessibilityRole="button"
            accessibilityLabel="Go to Home"
            hitSlop={8}
            style={({ pressed }) => [
              styles.homeButton,
              pressed && styles.homeButtonPressed,
              homeDisabled && styles.disabled,
            ]}
          >
            <Ionicons name="home-outline" size={18} color={colors.brightGreen} />
          </Pressable>
        ) : null}
        {onProfile ? (
          <Pressable onPress={onProfile} accessibilityRole="button" accessibilityLabel={strings.profile}>
            <Ionicons name="person-circle-outline" size={26} color={colors.white} />
          </Pressable>
        ) : null}
        {onLogout ? (
          <Pressable onPress={onLogout} accessibilityRole="button" accessibilityLabel={strings.logout}>
            <Ionicons name="log-out-outline" size={24} color={colors.white} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xxs,
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    color: colors.white,
    textAlign: 'center',
    ...typography.caption,
  },
  sideSlot: {
    width: 36,
    height: 36,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: 36,
    justifyContent: 'flex-end',
  },
  homeButton: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeButtonPressed: {
    backgroundColor: colors.brightGreenSoft,
    borderColor: colors.brightGreen,
  },
  disabled: {
    opacity: 0.45,
  },
});
