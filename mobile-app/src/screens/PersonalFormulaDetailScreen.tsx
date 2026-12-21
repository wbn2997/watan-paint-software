import { Ionicons } from '@expo/vector-icons';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  customerCustomMixRequest,
  deleteCustomerCustomMixRequest,
  favoriteCustomMixRequest,
  unfavoriteCustomMixRequest,
} from '../api/catalogApi';
import { ApiError } from '../api/errors';
import {
  ConfirmDeleteModal,
  PrimaryButton,
  ScreenBackground,
  SecondaryButton,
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
import { formatDateTime, formatMoney, formatNumber } from '../utils/format';
import { downloadCustomMixPdf, shareCustomMix } from '../utils/formulaFiles';

type DetailRoute = RouteProp<RootStackParamList, 'PersonalFormulaDetail'>;
type DetailNavigation = NativeStackNavigationProp<RootStackParamList, 'PersonalFormulaDetail'>;

export function PersonalFormulaDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DetailNavigation>();
  const route = useRoute<DetailRoute>();
  const { workspaceWidth } = useResponsive();
  const { token, logout } = useAuth();
  const { upsertPersonalFormula, removePersonalFormula, invalidateDashboard } = useCustomerDataCache();
  const { clearSelection } = useTinterSelection();
  const [mix, setMix] = useState<CustomerCustomMix | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const payload = await customerCustomMixRequest(token, route.params.mixId);
      setMix(payload);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        await logout();
        return;
      }
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setLoading(false);
    }
  }, [logout, route.params.mixId, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleEdit = () => {
    if (!mix) return;
    navigation.navigate('CustomMixBuilder', { selectedTinterIds: [], mixId: mix.id });
  };

  const handleDownloadPdf = async () => {
    if (!token || !mix) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await downloadCustomMixPdf(token, mix);
      setNotice('Personal formula PDF is ready.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate the PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!mix) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await shareCustomMix(mix);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share this formula.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleFavorite = async () => {
    if (!token || !mix) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = mix.is_favorite
        ? await unfavoriteCustomMixRequest(token, mix.id)
        : await favoriteCustomMixRequest(token, mix.id);
      setMix(updated);
      upsertPersonalFormula(updated);
      invalidateDashboard();
      setNotice(updated.is_favorite ? 'Saved to Saved Formulas.' : 'Removed from Saved Formulas.');
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!token || !mix) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteCustomerCustomMixRequest(token, mix.id);
      removePersonalFormula(mix.id);
      setConfirmDelete(false);
      navigation.goBack();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setDeleting(false);
    }
  };

  const goHome = () => {
    if (busy || deleting) return;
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
            title="Personal Formula"
            onBack={() => navigation.goBack()}
            onHome={goHome}
            homeDisabled={busy || deleting}
          />

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
              <Pressable onPress={load} accessibilityRole="button">
                <Text style={styles.retry}>Retry</Text>
              </Pressable>
            </View>
          ) : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}

          {loading ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.skeletonHeader} />
              <Skeleton style={styles.skeletonIngredient} />
              <Skeleton style={styles.skeletonIngredient} />
              <Skeleton style={styles.skeletonSummary} />
              <Skeleton style={styles.skeletonButton} />
            </View>
          ) : mix ? (
            <>
              <View style={styles.heroCard}>
                <View style={styles.heroRow}>
                  <View style={styles.heroIcon}>
                    <Ionicons name="flask" size={22} color={colors.brightGreen} />
                  </View>
                  <View style={styles.heroText}>
                    <Text style={styles.badgeText}>
                      PERSONAL FORMULA{mix.system_type ? ` · ${mix.system_type} SYSTEM` : ' · PRIVATE'}
                    </Text>
                    <Text style={styles.formulaName}>{mix.name}</Text>
                    <Text style={styles.meta}>
                      {mix.lines.length} {mix.lines.length === 1 ? 'tinter' : 'tinters'} · Updated{' '}
                      {formatDateTime(mix.updated_at)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => void handleToggleFavorite()}
                    disabled={busy || deleting}
                    accessibilityRole="button"
                    accessibilityLabel={
                      mix.is_favorite ? 'Remove from Saved Formulas' : 'Save to Saved Formulas'
                    }
                    hitSlop={8}
                    style={[styles.bookmarkBtn, mix.is_favorite && styles.bookmarkBtnActive]}
                  >
                    <Ionicons
                      name={mix.is_favorite ? 'bookmark' : 'bookmark-outline'}
                      size={20}
                      color={mix.is_favorite ? colors.brightGreen : colors.silver}
                    />
                  </Pressable>
                </View>
              </View>

              <Text style={styles.sectionTitle}>SELECTED TINTERS</Text>
              {mix.lines.map((line) => (
                <View key={line.tinter_id} style={styles.ingredientCard}>
                  <View style={styles.ingredientHead}>
                    <View style={styles.ingredientTitleBlock}>
                      <View style={styles.codeRow}>
                        <Text style={styles.tinterCode}>{line.tinter_code}</Text>
                        {line.system_type ? (
                          <View style={styles.typePill}>
                            <Text style={styles.typePillText}>{line.system_type}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.tinterDescription}>{line.tinter_description}</Text>
                    </View>
                    <Text style={styles.lineAmount}>{formatMoney(line.estimated_cost)}</Text>
                  </View>
                  <Text style={styles.ingredientSubMeta}>
                    {line.unit} · {formatNumber(line.ltr, 2)} L · {formatMoney(line.selling_price_per_liter)} / L
                  </Text>
                  <View style={styles.ingredientMetrics}>
                    <View style={styles.metricCell}>
                      <Text style={styles.metricLabel}>Quantity</Text>
                      <Text style={styles.metricValue}>{formatNumber(line.weight_g, 2)} g</Text>
                    </View>
                    <View style={styles.metricDivider} />
                    <View style={styles.metricCell}>
                      <Text style={styles.metricLabel}>Specific Gravity</Text>
                      <Text style={styles.metricValue}>{formatNumber(line.specific_gravity, 4)}</Text>
                    </View>
                    <View style={styles.metricDivider} />
                    <View style={styles.metricCell}>
                      <Text style={styles.metricLabel}>Volume</Text>
                      <Text style={styles.metricValue}>{formatNumber(line.volume_l, 4)} L</Text>
                    </View>
                  </View>
                </View>
              ))}

              <View style={styles.summaryCard}>
                <SummaryRow icon="scale-outline" label="Total Weight" value={`${formatNumber(mix.total_weight, 2)} g`} />
                <SummaryRow icon="flask-outline" label="Total Volume" value={`${formatNumber(mix.total_volume, 4)} L`} />
                <SummaryRow
                  icon="pricetag-outline"
                  label="Estimated Selling Amount"
                  value={formatMoney(mix.estimated_cost)}
                  highlight
                />
              </View>

              <View style={styles.actions}>
                <PrimaryButton label="Edit Formula" onPress={handleEdit} disabled={busy || deleting} />
                <SecondaryButton
                  label={mix.is_favorite ? 'Saved in Saved Formulas' : 'Save to Saved Formulas'}
                  onPress={() => void handleToggleFavorite()}
                  disabled={busy || deleting}
                />
                <SecondaryButton label="Download PDF" onPress={handleDownloadPdf} disabled={busy || deleting} />
                <SecondaryButton label="Share via WhatsApp" onPress={handleShare} disabled={busy || deleting} />
                <SecondaryButton
                  label="My Personal Formulas"
                  onPress={() => navigation.navigate('CustomMixes')}
                  disabled={busy || deleting}
                />
                <Pressable
                  onPress={() => {
                    setDeleteError('');
                    setConfirmDelete(true);
                  }}
                  disabled={busy || deleting}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${mix.name}`}
                  style={styles.deleteButton}
                >
                  <Ionicons name="trash-outline" size={16} color={colors.error} />
                  <Text style={styles.deleteButtonText}>Delete Personal Formula</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>

      <ConfirmDeleteModal
        visible={confirmDelete}
        formulaName={mix?.name || ''}
        loading={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) {
            setConfirmDelete(false);
            setDeleteError('');
          }
        }}
        onConfirm={() => void handleDelete()}
      />
    </ScreenBackground>
  );
}

function SummaryRow({
  icon,
  label,
  value,
  highlight = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <View style={styles.summaryLabelRow}>
        <Ionicons name={icon} size={16} color={highlight ? colors.brightGreen : colors.silverMuted} />
        <Text style={styles.summaryLabel}>{label}</Text>
      </View>
      <Text style={[styles.summaryValue, highlight && styles.summaryHighlight]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { gap: spacing.sm },
  errorBox: { gap: spacing.xs },
  error: { color: colors.error, ...typography.error },
  retry: { color: colors.brightGreen, ...typography.link },
  notice: { color: colors.brightGreen, ...typography.link },
  skeletonBlock: { gap: spacing.sm },
  skeletonHeader: { height: 84, borderRadius: radii.md },
  skeletonIngredient: { height: 112, borderRadius: radii.md },
  skeletonSummary: { height: 104, borderRadius: radii.md },
  skeletonButton: { height: 44, borderRadius: radii.md },
  heroCard: {
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  heroIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.brightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    flex: 1,
    gap: 2,
  },
  bookmarkBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkBtnActive: {
    backgroundColor: colors.brightGreenSoft,
    borderColor: colors.brightGreen,
  },
  badgeText: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  formulaName: {
    color: colors.white,
    ...typography.title,
    fontSize: 18,
  },
  meta: {
    color: colors.silver,
    ...typography.link,
  },
  sectionTitle: {
    color: colors.brightGreen,
    marginTop: spacing.xs,
    ...typography.caption,
  },
  ingredientCard: {
    padding: spacing.sm,
    gap: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  ingredientHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  ingredientTitleBlock: {
    flex: 1,
    gap: 2,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  typePill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.sm,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.brightGreen,
  },
  typePillText: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  tinterCode: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  tinterDescription: {
    color: colors.white,
    ...typography.body,
    fontWeight: '600',
  },
  lineAmount: {
    color: colors.brightGreen,
    ...typography.link,
  },
  ingredientSubMeta: {
    color: colors.silverMuted,
    ...typography.link,
  },
  ingredientMetrics: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.greenBorder,
  },
  metricCell: {
    flex: 1,
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.greenBorder,
    marginHorizontal: spacing.xs,
  },
  metricLabel: {
    color: colors.silverMuted,
    ...typography.caption,
  },
  metricValue: {
    color: colors.white,
    ...typography.link,
  },
  summaryCard: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  summaryLabel: {
    color: colors.silver,
    ...typography.subtitle,
  },
  summaryValue: {
    color: colors.white,
    ...typography.body,
    fontWeight: '600',
  },
  summaryHighlight: {
    color: colors.brightGreen,
  },
  actions: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  deleteButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.45)',
    backgroundColor: 'rgba(255, 107, 107, 0.08)',
  },
  deleteButtonText: {
    color: colors.error,
    ...typography.button,
    fontSize: 14,
  },
  confirmCard: {
    padding: spacing.sm,
    gap: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.45)',
  },
  confirmText: {
    color: colors.white,
    ...typography.subtitle,
  },
  confirmActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.lg,
  },
  cancelText: {
    color: colors.silver,
    ...typography.link,
  },
  deleteConfirmText: {
    color: colors.error,
    ...typography.link,
  },
});
