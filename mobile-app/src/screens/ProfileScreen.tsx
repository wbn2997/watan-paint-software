import { Ionicons } from '@expo/vector-icons';
import { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';

import { ScreenBackground, Skeleton, WorkspaceHeader } from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useCustomerDataCache } from '../context/CustomerDataCacheContext';
import { useResponsive } from '../hooks/useResponsive';
import { colors, radii, spacing, typography } from '../theme';

export function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { workspaceWidth } = useResponsive();
  const { user, logout } = useAuth();
  const { profile: profileState, ensureProfile } = useCustomerDataCache();

  const visibleProfile = profileState.data ?? user;
  const initialLoading = !profileState.loaded && profileState.loading && !visibleProfile;
  const error = profileState.error;

  useFocusEffect(
    useCallback(() => {
      void ensureProfile({ force: false });
    }, [ensureProfile]),
  );

  return (
    <ScreenBackground>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={profileState.refreshing}
            onRefresh={() => void ensureProfile({ force: true, background: true })}
            tintColor={colors.brightGreen}
          />
        }
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
            paddingBottom: spacing.lg,
          },
        ]}
      >
        <View style={[styles.content, { width: workspaceWidth }]}>
          <WorkspaceHeader title={strings.profile} />
          {initialLoading ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.avatarSkeleton} />
              <Skeleton style={styles.cardSkeleton} />
            </View>
          ) : (
            <View style={styles.identity}>
              <View style={styles.avatar}>
                <Ionicons name="person" size={38} color={colors.white} />
              </View>
              <View style={styles.identityText}>
                <Text style={styles.name}>{visibleProfile?.full_name || strings.customerName}</Text>
                <Text style={styles.business}>{visibleProfile?.business_name || ''}</Text>
              </View>
            </View>
          )}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {visibleProfile ? <View style={styles.card}>
            <ProfileRow icon="business-outline" label={strings.workshopName} value={visibleProfile.business_name} />
            <ProfileRow icon="mail-outline" label="Email" value={visibleProfile.email} />
            <ProfileRow icon="call-outline" label={strings.mobileNumber} value={visibleProfile.mobile} />
            <View style={styles.statusRow}>
              <View style={styles.statusLabel}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.silverMuted} />
                <Text style={styles.rowLabel}>{strings.accountStatus}</Text>
              </View>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>{visibleProfile.status || '—'}</Text>
              </View>
            </View>
          </View> : null}
          {error ? (
            <Pressable onPress={() => void ensureProfile({ force: true })} accessibilityRole="button">
              <Text style={styles.retry}>Retry</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => void logout()}
            accessibilityRole="button"
            style={styles.logout}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.error} />
            <Text style={styles.logoutText}>{strings.logout}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

function ProfileRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string | null;
}) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={16} color={colors.silverMuted} />
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value || '—'}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    gap: spacing.sm,
  },
  card: {
    width: '100%',
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowLabel: {
    color: colors.silverMuted,
    ...typography.caption,
  },
  rowValue: {
    color: colors.white,
    ...typography.body,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(225,235,227,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
  },
  name: {
    color: colors.white,
    ...typography.title,
    fontSize: 18,
  },
  business: {
    color: colors.silver,
    ...typography.link,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.pill,
    backgroundColor: colors.brightGreen,
  },
  statusLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusText: {
    color: colors.racingGreen,
    textTransform: 'capitalize',
    ...typography.caption,
  },
  logout: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.error,
  },
  logoutText: {
    color: colors.error,
    ...typography.button,
  },
  skeletonBlock: {
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarSkeleton: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  cardSkeleton: {
    width: '100%',
    height: 144,
    borderRadius: radii.md,
  },
  retry: {
    color: colors.brightGreen,
    ...typography.link,
  },
  error: {
    color: colors.error,
    ...typography.error,
  },
});
