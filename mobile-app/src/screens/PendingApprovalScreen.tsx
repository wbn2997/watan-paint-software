import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLockup, PrimaryButton, ScreenBackground, SecondaryButton } from '../components';
import { strings } from '../constants/strings';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PendingApproval'>;

export function PendingApprovalScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { isCompact, contentWidth } = useResponsive();

  const contactSupport = () => {
    Linking.openURL(`mailto:${strings.supportEmail}?subject=WATAN%20account%20support`);
  };

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, spacing.md) + spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.content, { width: contentWidth }]}>
          <BrandLockup compact={isCompact} />
          <View style={styles.iconWrap}>
            <Ionicons name="hourglass-outline" size={42} color={colors.brightGreen} />
          </View>
          <Text style={styles.title}>{strings.pendingTitle}</Text>
          <Text style={styles.message}>{strings.pendingMessage}</Text>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Registered business</Text>
            <Text style={styles.cardValue}>{route.params.businessName}</Text>
          </View>
          <View style={styles.actions}>
            <PrimaryButton label={strings.contactSupport} onPress={contactSupport} />
            <SecondaryButton
              label={strings.backToLogin}
              onPress={() => navigation.navigate('Login')}
            />
          </View>
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
  },
  iconWrap: {
    marginTop: spacing.lg,
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  title: {
    marginTop: spacing.lg,
    color: colors.white,
    textAlign: 'center',
    ...typography.title,
  },
  message: {
    marginTop: spacing.sm,
    color: colors.silver,
    textAlign: 'center',
    ...typography.subtitle,
  },
  card: {
    width: '100%',
    marginTop: spacing.md,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  cardLabel: {
    color: colors.silverMuted,
    ...typography.caption,
  },
  cardValue: {
    marginTop: spacing.xs,
    color: colors.white,
    fontFamily: typography.button.fontFamily,
    fontSize: 18,
  },
  actions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
});
