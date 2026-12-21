import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryButton, ScreenBackground, SecondaryButton, Skeleton, WorkspaceHeader } from '../components';
import { useCustomerDataCache } from '../context/CustomerDataCacheContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';
import type { CustomerTinter } from '../types/catalog';
import { formatMoney, formatNumber } from '../utils/format';

type SavedTintersNav = NativeStackNavigationProp<RootStackParamList, 'SavedTinters'>;

function normalizeSystemType(value?: string | null): '1K' | '2K' | '' {
  const cleaned = (value || '').trim().toUpperCase();
  return cleaned === '1K' || cleaned === '2K' ? cleaned : '';
}

export function SavedTintersScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SavedTintersNav>();
  const { workspaceWidth } = useResponsive();
  const {
    favoriteTinters: favState,
    ensureFavoriteTinters,
    toggleFavoriteTinter,
  } = useCustomerDataCache();
  const { clearSelection, setSelection, registerTinters } = useTinterSelection();

  const [query, setQuery] = useState('');
  const [systemType, setSystemType] = useState<'' | '1K' | '2K'>('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [detailTinter, setDetailTinter] = useState<CustomerTinter | null>(null);

  useFocusEffect(
    useCallback(() => {
      void ensureFavoriteTinters({ force: false });
    }, [ensureFavoriteTinters]),
  );

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return favState.data.filter((item) => {
      if (systemType) {
        if (normalizeSystemType(item.system_type) !== systemType) {
          return false;
        }
      }
      if (needle) {
        return (
          item.code.toLowerCase().includes(needle) ||
          item.description.toLowerCase().includes(needle) ||
          (item.brand || '').toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [favState.data, query, systemType]);

  const handleUnsave = async (tinter: CustomerTinter) => {
    setBusyId(tinter.id);
    setActionError('');
    try {
      await toggleFavoriteTinter(tinter);
      if (detailTinter?.id === tinter.id) {
        setDetailTinter(null);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to remove saved tinter.');
    } finally {
      setBusyId('');
    }
  };

  const handleUseInMix = (tinter: CustomerTinter) => {
    setDetailTinter(null);
    registerTinters([tinter]);
    setSelection([tinter.id]);
    navigation.navigate('SelectTinters', { selectedTinterIds: [tinter.id] });
  };

  const goHome = () => {
    clearSelection();
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  const initialLoading = !favState.loaded && favState.loading;
  const error = actionError || favState.error;

  return (
    <ScreenBackground>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={favState.refreshing}
            onRefresh={() => void ensureFavoriteTinters({ force: true, background: true })}
            tintColor={colors.brightGreen}
          />
        }
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.lg),
          },
        ]}
      >
        <View style={[styles.content, { width: workspaceWidth }]}>
          <WorkspaceHeader title="Saved Tinters" onBack={() => navigation.goBack()} onHome={goHome} />
          <Text style={styles.subtitle}>
            Your bookmarked tinters for quick access and custom mixing.
          </Text>

          {favState.data.length > 0 ? (
            <>
              <View style={styles.searchField}>
                <Ionicons name="search" size={16} color={colors.placeholder} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search saved tinters by code, name, or brand..."
                  placeholderTextColor={colors.placeholder}
                  style={styles.search}
                  returnKeyType="search"
                  accessibilityLabel="Search saved tinters"
                />
              </View>

              <View style={styles.typeChips}>
                {(['', '1K', '2K'] as const).map((option) => {
                  const active = systemType === option;
                  return (
                    <Pressable
                      key={option || 'all'}
                      onPress={() => setSystemType(option)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.typeChip, active && styles.typeChipActive]}
                    >
                      <Text style={[styles.typeChipText, active && styles.typeChipTextActive]}>
                        {option ? `${option} System` : 'All Types'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.error}>{error}</Text>
              <Pressable onPress={() => void ensureFavoriteTinters({ force: true })} accessibilityRole="button">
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

          {favState.loaded && !favState.data.length && !error ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="bookmark-outline" size={26} color={colors.brightGreen} />
              </View>
              <Text style={styles.emptyTitle}>No saved tinters yet</Text>
              <Text style={styles.emptyCopy}>
                Tap the bookmark icon on any tinter in Search or Select Tinters to save it here.
              </Text>
              <PrimaryButton
                label="Browse Tinters"
                onPress={() => navigation.navigate('MainTabs', { screen: 'Search' })}
              />
            </View>
          ) : null}

          {favState.loaded && favState.data.length > 0 && !filteredItems.length ? (
            <Text style={styles.emptyCopy}>No saved tinters match your search or filter.</Text>
          ) : null}

          <View style={styles.list}>
            {filteredItems.map((tinter) => {
              const hasPrice =
                typeof tinter.selling_price_per_liter === 'number' &&
                Number.isFinite(tinter.selling_price_per_liter);
              return (
                <Pressable
                  key={tinter.id}
                  onPress={() => setDetailTinter(tinter)}
                  accessibilityRole="button"
                  accessibilityLabel={`View saved tinter ${tinter.code} ${tinter.description}`}
                  style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                >
                  <View style={styles.cardHead}>
                    <View style={styles.cardBody}>
                      <View style={styles.codeRow}>
                        <Text style={styles.code}>
                          {tinter.code}
                          {tinter.brand ? ` · ${tinter.brand}` : ''}
                        </Text>
                        {tinter.system_type ? (
                          <View style={styles.typeBadge}>
                            <Text style={styles.typeBadgeText}>{tinter.system_type}</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={styles.name}>{tinter.description}</Text>
                      <Text style={styles.meta}>
                        {tinter.unit} · {formatNumber(tinter.ltr, 2)} L · S.Gr {tinter.specific_gravity}
                      </Text>
                      <Text style={styles.price}>
                        {hasPrice ? `${formatMoney(tinter.selling_price_per_liter)} per litre` : 'Price unavailable'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={(event) => {
                        event.stopPropagation();
                        void handleUnsave(tinter);
                      }}
                      disabled={busyId === tinter.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${tinter.code} from saved tinters`}
                      hitSlop={8}
                      style={styles.bookmarkBtn}
                    >
                      <Ionicons name="bookmark" size={18} color={colors.brightGreen} />
                    </Pressable>
                  </View>

                  <View style={styles.cardFooter}>
                    <Pressable
                      onPress={(event) => {
                        event.stopPropagation();
                        handleUseInMix(tinter);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Use ${tinter.code} in custom mix`}
                      style={styles.useInMixBtn}
                    >
                      <Ionicons name="flask-outline" size={14} color={colors.brightGreen} />
                      <Text style={styles.useInMixText}>Use in Custom Mix</Text>
                    </Pressable>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={Boolean(detailTinter)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTinter(null)}
      >
        <View style={styles.modalBackdrop}>
          {detailTinter ? (
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.codeRow}>
                  <Text style={styles.code}>
                    {detailTinter.code}
                    {detailTinter.brand ? ` · ${detailTinter.brand}` : ''}
                  </Text>
                  {detailTinter.system_type ? (
                    <View style={styles.typeBadge}>
                      <Text style={styles.typeBadgeText}>{detailTinter.system_type}</Text>
                    </View>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => setDetailTinter(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Close tinter details"
                  hitSlop={8}
                >
                  <Ionicons name="close" size={20} color={colors.silver} />
                </Pressable>
              </View>
              <Text style={styles.modalTitle}>{detailTinter.description}</Text>
              <View style={styles.detailGrid}>
                <DetailRow label="Brand" value={detailTinter.brand || 'WATAN'} />
                <DetailRow label="System Type" value={detailTinter.system_type || 'Unclassified'} />
                <DetailRow label="Unit / Pack" value={`${detailTinter.unit} · ${formatNumber(detailTinter.ltr, 2)} L`} />
                <DetailRow label="Specific Gravity" value={formatNumber(detailTinter.specific_gravity, 4)} />
                <DetailRow
                  label="Price per Litre"
                  value={formatMoney(detailTinter.selling_price_per_liter)}
                />
              </View>
              <View style={styles.modalActions}>
                <PrimaryButton label="Use in Custom Mix" onPress={() => handleUseInMix(detailTinter)} />
                <SecondaryButton
                  label="Remove from Saved"
                  onPress={() => void handleUnsave(detailTinter)}
                  disabled={busyId === detailTinter.id}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </ScreenBackground>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { gap: spacing.sm },
  subtitle: { color: colors.silver, ...typography.subtitle },
  searchField: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.offWhite,
  },
  search: {
    flex: 1,
    minHeight: 36,
    padding: 0,
    color: colors.inputText,
    ...typography.link,
  },
  typeChips: { flexDirection: 'row', gap: spacing.xs },
  typeChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  typeChipActive: {
    borderColor: colors.brightGreen,
    backgroundColor: colors.brightGreen,
  },
  typeChipText: { color: colors.silver, ...typography.link },
  typeChipTextActive: { color: colors.racingGreen, fontWeight: '700' },
  list: { gap: spacing.sm },
  card: {
    padding: spacing.sm,
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  cardPressed: {
    backgroundColor: colors.brightGreenSoft,
    borderColor: colors.brightGreen,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  cardBody: {
    flex: 1,
    gap: 2,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  code: { color: colors.brightGreen, ...typography.caption },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.sm,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.brightGreen,
  },
  typeBadgeText: { color: colors.brightGreen, ...typography.caption },
  name: { color: colors.white, ...typography.body, fontWeight: '600' },
  meta: { color: colors.silver, ...typography.link },
  price: { color: colors.silverMuted, ...typography.link },
  bookmarkBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.brightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardFooter: {
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.greenBorder,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  useInMixBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  useInMixText: {
    color: colors.brightGreen,
    ...typography.link,
  },
  emptyCard: {
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  emptyIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { color: colors.white, ...typography.body, fontWeight: '600' },
  emptyCopy: { color: colors.silverMuted, textAlign: 'center', ...typography.subtitle },
  errorBox: { gap: spacing.xs },
  error: { color: colors.error, ...typography.error },
  retry: { color: colors.brightGreen, ...typography.link },
  skeletonBlock: { gap: spacing.sm },
  skeletonCard: { height: 112, borderRadius: radii.md },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 18, 9, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    gap: spacing.sm,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: colors.white,
    ...typography.title,
    fontSize: 18,
  },
  detailGrid: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.greenBorder,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  detailLabel: { color: colors.silverMuted, ...typography.link },
  detailValue: { color: colors.white, ...typography.link, fontWeight: '600' },
  modalActions: { gap: spacing.xs, marginTop: spacing.xs },
});
