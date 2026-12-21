import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  favoritesRequest,
  removeFavoriteRequest,
  unfavoriteCustomMixRequest,
} from '../api/catalogApi';
import {
  PersonalFormulaCard,
  ScreenBackground,
  ShadeCard,
  Skeleton,
  WorkspaceHeader,
} from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useCustomerDataCache } from '../context/CustomerDataCacheContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';
import type { ShadeSummary } from '../types/catalog';

type FavoritesNav = NativeStackNavigationProp<RootStackParamList, 'Favorites'>;

export function FavoritesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<FavoritesNav>();
  const { workspaceWidth } = useResponsive();
  const { token } = useAuth();
  const { clearSelection } = useTinterSelection();
  const {
    personalFormulas: personalState,
    ensurePersonalFormulas,
    upsertPersonalFormula,
    invalidateDashboard,
  } = useCustomerDataCache();

  const [items, setItems] = useState<ShadeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const [removingId, setRemovingId] = useState('');

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [payload] = await Promise.all([
        favoritesRequest(token),
        ensurePersonalFormulas({ force: false }),
      ]);
      setItems(payload.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [ensurePersonalFormulas, token]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const savedPersonalFormulas = useMemo(
    () => personalState.data.filter((mix) => mix.is_favorite),
    [personalState.data],
  );

  const removeFavorite = async (formulaId: string) => {
    if (!token) return;
    setRemovingId(formulaId);
    setError('');
    try {
      await removeFavoriteRequest(token, formulaId);
      setItems((current) => current.filter((item) => item.id !== formulaId));
      invalidateDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setRemovingId('');
    }
  };

  const removePersonalFavorite = async (mixId: string) => {
    if (!token) return;
    setRemovingId(mixId);
    setError('');
    try {
      const updated = await unfavoriteCustomMixRequest(token, mixId);
      upsertPersonalFormula(updated);
      invalidateDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setRemovingId('');
    }
  };

  const goHome = () => {
    clearSelection();
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  const totalSaved = items.length + savedPersonalFormulas.length;

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md,
          },
        ]}
      >
        <View style={[styles.content, { width: workspaceWidth }]}>
          <WorkspaceHeader title={strings.savedFormulas} onBack={() => navigation.goBack()} onHome={goHome} />
          {loading && !hasLoaded ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.skeletonCard} />
              <Skeleton style={styles.skeletonCard} />
              <Skeleton style={styles.skeletonCard} />
            </View>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {error ? (
            <Pressable onPress={load} accessibilityRole="button">
              <Text style={styles.retry}>Retry</Text>
            </Pressable>
          ) : null}
          {hasLoaded && totalSaved === 0 ? (
            <Text style={styles.empty}>{strings.noSavedFormulas}</Text>
          ) : null}

          {savedPersonalFormulas.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>PERSONAL FORMULAS ({savedPersonalFormulas.length})</Text>
              {savedPersonalFormulas.map((mix) => (
                <View key={mix.id} style={styles.item}>
                  <PersonalFormulaCard
                    formula={mix}
                    onPress={() => navigation.navigate('PersonalFormulaDetail', { mixId: mix.id })}
                  />
                  <Pressable
                    onPress={() => void removePersonalFavorite(mix.id)}
                    disabled={removingId === mix.id}
                    style={styles.remove}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${mix.name} from saved formulas`}
                  >
                    <Text style={styles.removeText}>
                      {removingId === mix.id ? 'Removing…' : 'Remove favorite'}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          {items.length > 0 ? (
            <View style={styles.sectionBlock}>
              {savedPersonalFormulas.length > 0 ? (
                <Text style={styles.sectionTitle}>PUBLISHED FORMULAS ({items.length})</Text>
              ) : null}
              {items.map((shade) => (
                <View key={shade.id} style={styles.item}>
                  <ShadeCard
                    shade={shade}
                    onPress={() => navigation.navigate('FormulaDetail', { formulaId: shade.id })}
                  />
                  <Pressable
                    onPress={() => void removeFavorite(shade.id)}
                    disabled={removingId === shade.id}
                    style={styles.remove}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${shade.color_name} from favorites`}
                  >
                    <Text style={styles.removeText}>
                      {removingId === shade.id ? 'Removing…' : 'Remove favorite'}
                    </Text>
                  </Pressable>
                </View>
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
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionTitle: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  error: {
    color: colors.error,
    ...typography.error,
  },
  empty: {
    color: colors.silverMuted,
    ...typography.subtitle,
  },
  item: {
    gap: spacing.xs,
  },
  remove: {
    alignSelf: 'flex-end',
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.error,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  removeText: {
    color: colors.error,
    ...typography.link,
  },
  skeletonBlock: {
    gap: spacing.sm,
  },
  skeletonCard: {
    height: 92,
    borderRadius: radii.md,
  },
  retry: {
    color: colors.brightGreen,
    ...typography.link,
  },
});
