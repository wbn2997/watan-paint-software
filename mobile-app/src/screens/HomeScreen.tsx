import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandLockup, PersonalFormulaCard, ScreenBackground, ShadeCard, Skeleton } from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useCustomerDataCache } from '../context/CustomerDataCacheContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { CustomerTabParamList, RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';

type HomeNav = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HomeNav>();
  const { workspaceWidth } = useResponsive();
  const { user, token } = useAuth();
  const { clearSelection } = useTinterSelection();
  const {
    dashboard: dashboardState,
    personalFormulas: personalState,
    ensureDashboard,
    ensurePersonalFormulas,
  } = useCustomerDataCache();

  const dashboard = dashboardState.data;
  const personalFormulas = personalState.data;
  const initialLoading = !dashboardState.loaded && dashboardState.loading;
  const refreshing = dashboardState.refreshing || personalState.refreshing;
  const error = dashboardState.error;
  const mixError = personalState.error;

  const load = useCallback(
    async (force = false) => {
      if (!token) return;
      await Promise.all([
        ensureDashboard({ force, background: dashboardState.loaded }),
        ensurePersonalFormulas({ force, background: personalState.loaded }),
      ]);
    },
    [dashboardState.loaded, ensureDashboard, ensurePersonalFormulas, personalState.loaded, token],
  );

  useFocusEffect(
    useCallback(() => {
      clearSelection();
      void load(false);
    }, [clearSelection, load]),
  );

  const openFormula = (formulaId: string) => {
    navigation.navigate('FormulaDetail', { formulaId });
  };

  const openPersonalFormula = (mixId: string) => {
    navigation.navigate('PersonalFormulaDetail', { mixId });
  };

  return (
    <ScreenBackground>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(true)}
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
          <View style={styles.topRow}>
            <BrandLockup compact dense />
            <View style={styles.notification} accessibilityLabel="Notifications">
              <Ionicons name="notifications-outline" size={20} color={colors.white} />
              <View style={styles.notificationDot} />
            </View>
          </View>
          {initialLoading ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.skeletonWelcome} />
              <Skeleton style={styles.skeletonSearch} />
              <View style={styles.quickRow}>
                <Skeleton style={[styles.quick, styles.skeletonQuick]} />
                <Skeleton style={[styles.quick, styles.skeletonQuick]} />
              </View>
              <Skeleton style={styles.skeletonSection} />
              <Skeleton style={styles.skeletonPersonal} />
              <Skeleton style={styles.skeletonSection} />
              <Skeleton style={styles.skeletonRecent} />
            </View>
          ) : (
            <>
              <View style={styles.welcomeBlock}>
                <Text style={styles.welcome}>{strings.homeWelcome},</Text>
                <Text style={styles.title}>{user?.full_name || dashboard?.welcome_name || ''}</Text>
              </View>
              {error ? (
                <View style={styles.errorRow}>
                  <Text style={styles.error}>{error}</Text>
                  <Pressable onPress={() => void load(true)} accessibilityRole="button">
                    <Text style={styles.retry}>Retry</Text>
                  </Pressable>
                </View>
              ) : null}
              <Pressable
                onPress={() => navigation.navigate('Search')}
                accessibilityRole="button"
                style={styles.searchAction}
              >
                <Ionicons name="search" size={18} color={colors.racingGreen} />
                <Text style={styles.searchActionText}>{strings.searchShade}</Text>
                <Ionicons name="arrow-forward" size={18} color={colors.racingGreen} />
              </Pressable>
              <View style={styles.quickRow}>
                <QuickAction
                  icon="bookmark-outline"
                  label={strings.savedFormulas}
                  count={dashboard?.favorite_count ?? 0}
                  onPress={() => navigation.navigate('Favorites')}
                />
                <QuickAction
                  icon="time-outline"
                  label={strings.formulaHistory}
                  count={dashboard?.history_count ?? 0}
                  onPress={() => navigation.navigate('History')}
                />
              </View>

              <SectionTitle
                title={strings.myPersonalFormulas}
                actionLabel="See All"
                onPress={() => navigation.navigate('CustomMixes')}
              />
              {mixError ? (
                <View style={styles.errorRow}>
                  <Text style={styles.error}>{mixError}</Text>
                  <Pressable onPress={() => void load(true)} accessibilityRole="button">
                    <Text style={styles.retry}>Retry</Text>
                  </Pressable>
                </View>
              ) : personalFormulas.length ? (
                personalFormulas.slice(0, 3).map((mix) => (
                  <PersonalFormulaCard
                    key={mix.id}
                    formula={mix}
                    onPress={() => openPersonalFormula(mix.id)}
                  />
                ))
              ) : (
                <View style={styles.emptyCard}>
                  <Text style={styles.empty}>{strings.noPersonalFormulas}</Text>
                  <Pressable
                    onPress={() => navigation.navigate('SelectTinters', { selectedTinterIds: [] })}
                    accessibilityRole="button"
                    style={styles.createPill}
                  >
                    <Ionicons name="add-circle-outline" size={16} color={colors.brightGreen} />
                    <Text style={styles.createPillText}>Create Custom Mix</Text>
                  </Pressable>
                </View>
              )}

              <SectionTitle
                title={strings.recentlyViewed}
                actionLabel="See All"
                onPress={() => navigation.navigate('History')}
              />
              {dashboard?.recent_formulas.length ? (
                dashboard.recent_formulas.map((shade) => (
                  <ShadeCard key={shade.id} shade={shade} onPress={() => openFormula(shade.id)} />
                ))
              ) : (
                <Text style={styles.empty}>{strings.noRecentFormulas}</Text>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

function SectionTitle({
  title,
  actionLabel,
  onPress,
}: {
  title: string;
  actionLabel?: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.sectionRow}>
      <Text style={styles.section}>{title}</Text>
      {actionLabel && onPress ? (
        <Pressable onPress={onPress} accessibilityRole="button">
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function QuickAction({
  icon,
  label,
  count,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  count: number;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.quick} accessibilityRole="button" accessibilityLabel={label}>
      <View style={styles.quickHeader}>
        <Ionicons name={icon} size={16} color={colors.brightGreen} />
        <Text style={styles.quickCount}>{count}</Text>
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    alignItems: 'stretch',
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  notification: {
    position: 'relative',
    padding: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  notificationDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.brightGreen,
  },
  welcomeBlock: {
    gap: 1,
  },
  welcome: {
    color: colors.silver,
    ...typography.subtitle,
  },
  title: {
    color: colors.white,
    textAlign: 'left',
    ...typography.title,
  },
  searchAction: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.brightGreen,
  },
  searchActionText: {
    flex: 1,
    color: colors.racingGreen,
    ...typography.button,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  error: {
    flex: 1,
    color: colors.error,
    ...typography.error,
  },
  retry: {
    color: colors.brightGreen,
    ...typography.link,
  },
  section: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  sectionRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionAction: {
    color: colors.brightGreen,
    ...typography.link,
  },
  emptyCard: {
    padding: spacing.sm,
    gap: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  empty: {
    color: colors.silverMuted,
    ...typography.subtitle,
  },
  createPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  createPillText: {
    color: colors.brightGreen,
    ...typography.link,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  quick: {
    flex: 1,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  quickCount: {
    color: colors.brightGreen,
    fontSize: 14,
    fontFamily: typography.title.fontFamily,
  },
  quickLabel: {
    color: colors.white,
    ...typography.caption,
  },
  quickHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  skeletonBlock: {
    gap: spacing.sm,
  },
  skeletonWelcome: {
    width: '72%',
    height: 34,
    borderRadius: radii.sm,
    alignSelf: 'flex-start',
  },
  skeletonSearch: {
    height: 42,
    borderRadius: radii.md,
  },
  skeletonQuick: {
    height: 76,
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.greenBorder,
  },
  skeletonSection: {
    width: '48%',
    height: 16,
    borderRadius: radii.sm,
    marginTop: spacing.xs,
  },
  skeletonPersonal: {
    height: 98,
    borderRadius: radii.md,
  },
  skeletonRecent: {
    height: 72,
    borderRadius: radii.md,
  },
});
