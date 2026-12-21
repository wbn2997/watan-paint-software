import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deleteCustomerCustomMixRequest, listCustomerCustomMixesRequest } from '../api/catalogApi';
import { ApiError } from '../api/errors';
import {
  ConfirmDeleteModal,
  PersonalFormulaCard,
  PrimaryButton,
  ScreenBackground,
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
import type { CustomerCustomMix } from '../types/catalog';

type MixesNavigation = NativeStackNavigationProp<RootStackParamList, 'CustomMixes'>;

export function CustomMixesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<MixesNavigation>();
  const { workspaceWidth } = useResponsive();
  const { token, logout } = useAuth();
  const { removePersonalFormula } = useCustomerDataCache();
  const { clearSelection } = useTinterSelection();
  const [items, setItems] = useState<CustomerCustomMix[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CustomerCustomMix | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const response = await listCustomerCustomMixesRequest(token);
      setItems(response.items);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        await logout();
        return;
      }
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setLoading(false);
      setHasLoaded(true);
    }
  }, [logout, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteCustomerCustomMixRequest(token, deleteTarget.id);
      setItems((current) => current.filter((item) => item.id !== deleteTarget.id));
      removePersonalFormula(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setDeleting(false);
    }
  };

  const goHome = () => {
    if (deleting) return;
    clearSelection();
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.lg),
          },
        ]}
      >
        <View style={[styles.content, { width: workspaceWidth }]}>
          <WorkspaceHeader
            title={strings.myPersonalFormulas}
            onBack={() => navigation.goBack()}
            onHome={goHome}
            homeDisabled={deleting}
          />
          <Text style={styles.subtitle}>
            Your private custom mixes. Only visible to your account.
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
              <Pressable onPress={load} accessibilityRole="button">
                <Text style={styles.retry}>Retry</Text>
              </Pressable>
            </View>
          ) : null}

          {loading && !hasLoaded ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.skeletonCard} />
              <Skeleton style={styles.skeletonCard} />
              <Skeleton style={styles.skeletonCard} />
            </View>
          ) : null}

          {hasLoaded && !items.length && !error ? (
            <View style={styles.emptyCard}>
              <Ionicons name="flask-outline" size={28} color={colors.brightGreen} />
              <Text style={styles.emptyTitle}>No personal formulas yet</Text>
              <Text style={styles.empty}>
                Select multiple tinters to build and save your own workshop mixes. They stay private to your account.
              </Text>
              <PrimaryButton
                label="Create Custom Mix"
                onPress={() => {
                  clearSelection();
                  navigation.navigate('SelectTinters', { selectedTinterIds: [] });
                }}
              />
            </View>
          ) : null}

          <View style={styles.list}>
            {items.map((mix) => (
              <PersonalFormulaCard
                key={mix.id}
                formula={mix}
                mode="manage"
                disabled={deleting}
                onEdit={() =>
                  navigation.navigate('CustomMixBuilder', { selectedTinterIds: [], mixId: mix.id })
                }
                onDelete={() => {
                  setDeleteError('');
                  setDeleteTarget(mix);
                }}
              />
            ))}
          </View>

          {items.length > 0 ? (
            <PrimaryButton
              label="Create Custom Mix"
              onPress={() => {
                clearSelection();
                navigation.navigate('SelectTinters', { selectedTinterIds: [] });
              }}
            />
          ) : null}
        </View>
      </ScrollView>

      <ConfirmDeleteModal
        visible={Boolean(deleteTarget)}
        formulaName={deleteTarget?.name || ''}
        loading={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { gap: spacing.sm },
  subtitle: { color: colors.silver, ...typography.subtitle },
  errorBox: { gap: spacing.xs },
  error: { color: colors.error, ...typography.error },
  retry: { color: colors.brightGreen, ...typography.link },
  list: { gap: spacing.sm },
  emptyCard: {
    padding: spacing.md,
    gap: spacing.sm,
    alignItems: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  emptyTitle: { color: colors.white, ...typography.body, fontWeight: '600' },
  empty: { color: colors.silverMuted, textAlign: 'center', ...typography.subtitle },
  skeletonBlock: { gap: spacing.sm },
  skeletonCard: { height: 108, borderRadius: radii.md },
});
