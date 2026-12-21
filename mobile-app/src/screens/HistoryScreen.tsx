import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  PersonalFormulaCard,
  PrimaryButton,
  ScreenBackground,
  Skeleton,
  WorkspaceHeader,
} from '../components';
import { useCustomerDataCache } from '../context/CustomerDataCacheContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { CustomerTabParamList, RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';
import { formatDateTime, formatNumber } from '../utils/format';

type HistoryNav = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'History'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HistoryNav>();
  const { workspaceWidth } = useResponsive();
  const { clearSelection } = useTinterSelection();
  const {
    history: historyState,
    personalFormulas: personalState,
    ensureHistory,
    ensurePersonalFormulas,
  } = useCustomerDataCache();

  const items = historyState.data;
  const personalItems = personalState.data;
  const hasAny = items.length > 0 || personalItems.length > 0;
  const initialLoading =
    !hasAny &&
    ((!historyState.loaded && historyState.loading) ||
      (!personalState.loaded && personalState.loading));
  const refreshing = historyState.refreshing || personalState.refreshing;
  const error = historyState.error || personalState.error;

  const loadAll = useCallback(
    async (force = false) => {
      await Promise.all([
        ensureHistory({ force, background: historyState.loaded }),
        ensurePersonalFormulas({ force, background: personalState.loaded }),
      ]);
    },
    [ensureHistory, ensurePersonalFormulas, historyState.loaded, personalState.loaded],
  );

  useFocusEffect(
    useCallback(() => {
      void loadAll(false);
    }, [loadAll]),
  );

  const goHome = () => {
    clearSelection();
    navigation.navigate('Home');
  };

  const loaded = historyState.loaded && personalState.loaded;

  return (
    <ScreenBackground>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadAll(true)}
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
          <WorkspaceHeader title="Formula History" onHome={goHome} />
          <Text style={styles.subtitle}>
            Your created custom formulas and recently opened shades from your workshop sessions.
          </Text>

          {error ? (
            <View style={styles.errorCard}>
              <Text style={styles.error}>{error}</Text>
              <Pressable onPress={() => void loadAll(true)} accessibilityRole="button">
                <Text style={styles.retry}>Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {initialLoading ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.skeletonCard} />
              <Skeleton style={styles.skeletonCard} />
              <Skeleton style={styles.skeletonCard} />
            </View>
          ) : null}

          {loaded && !hasAny && !error ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="time-outline" size={28} color={colors.brightGreen} />
              </View>
              <Text style={styles.emptyTitle}>No formula history yet</Text>
              <Text style={styles.emptyCopy}>
                Custom formulas you create and shades you view will appear here so you can reopen them anytime.
              </Text>
              <PrimaryButton
                label="Search Shades"
                onPress={() => navigation.navigate('Search')}
              />
            </View>
          ) : null}

          {personalItems.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>
                MY CREATED FORMULAS ({personalItems.length})
              </Text>
              {personalItems.map((mix) => (
                <PersonalFormulaCard
                  key={mix.id}
                  formula={mix}
                  onPress={() => navigation.navigate('PersonalFormulaDetail', { mixId: mix.id })}
                />
              ))}
            </View>
          ) : null}

          {items.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>
                RECENTLY VIEWED SHADES ({items.length})
              </Text>
              {items.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    navigation.navigate('FormulaDetail', {
                      formulaId: item.formula.id,
                      targetVolume: item.target_volume,
                    })
                  }
                  style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${item.formula.car_brand} ${item.formula.color_name}`}
                >
                  <View style={styles.cardTop}>
                    <View
                      style={[
                        styles.swatch,
                        { backgroundColor: item.formula.color_hex || colors.brightGreen },
                      ]}
                    />
                    <View style={styles.titleBlock}>
                      <Text style={styles.brand}>{item.formula.car_brand}</Text>
                      <Text style={styles.name} numberOfLines={1}>
                        {item.formula.color_name}
                      </Text>
                      <View style={styles.codeRow}>
                        <Text style={styles.codeMeta}>
                          {item.formula.color_code} · v{item.formula.version}
                        </Text>
                        {item.formula.system_type ? (
                          <View style={styles.typeBadge}>
                            <Text style={styles.typeBadgeText}>{item.formula.system_type}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.silverMuted} />
                  </View>

                  <View style={styles.cardFooter}>
                    <View style={styles.footerItem}>
                      <Ionicons name="flask-outline" size={13} color={colors.brightGreen} />
                      <Text style={styles.footerLabel}>Volume:</Text>
                      <Text style={styles.footerValue}>{formatNumber(item.target_volume, 3)} L</Text>
                    </View>
                    <View style={styles.footerItem}>
                      <Ionicons name="time-outline" size={13} color={colors.silverMuted} />
                      <Text style={styles.footerTime}>{formatDateTime(item.viewed_at)}</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}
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
    gap: spacing.sm,
  },
  subtitle: {
    color: colors.silver,
    ...typography.subtitle,
  },
  sectionBlock: {
    gap: spacing.sm,
    marginTop: spacing.xxs,
  },
  sectionTitle: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  card: {
    padding: spacing.sm + 2,
    gap: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  cardPressed: {
    backgroundColor: colors.brightGreenSoft,
    borderColor: colors.brightGreen,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  swatch: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    borderColor: colors.greenBorder,
    flexShrink: 0,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  brand: {
    color: colors.brightGreen,
    textTransform: 'uppercase',
    ...typography.caption,
  },
  name: {
    color: colors.white,
    ...typography.body,
    fontSize: 16,
    fontWeight: '600',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 1,
  },
  codeMeta: {
    color: colors.silver,
    fontSize: 12,
    fontFamily: typography.subtitle.fontFamily,
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.sm,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.brightGreen,
  },
  typeBadgeText: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.greenBorder,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  footerLabel: {
    color: colors.silverMuted,
    fontSize: 12,
    fontFamily: typography.subtitle.fontFamily,
  },
  footerValue: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
    fontFamily: typography.body.fontFamily,
  },
  footerTime: {
    color: colors.silverMuted,
    fontSize: 12,
    fontFamily: typography.subtitle.fontFamily,
  },
  emptyCard: {
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
    marginTop: spacing.xs,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: colors.white,
    ...typography.body,
    fontSize: 16,
    fontWeight: '600',
  },
  emptyCopy: {
    color: colors.silverMuted,
    textAlign: 'center',
    ...typography.subtitle,
  },
  errorCard: {
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: 'rgba(255, 107, 107, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  error: {
    color: colors.error,
    ...typography.error,
  },
  retry: {
    color: colors.brightGreen,
    ...typography.link,
  },
  skeletonBlock: {
    gap: spacing.sm,
  },
  skeletonCard: {
    height: 110,
    borderRadius: radii.md,
  },
});
