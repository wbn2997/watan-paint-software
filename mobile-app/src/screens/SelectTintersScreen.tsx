import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listCustomerTintersRequest } from '../api/catalogApi';
import { ScreenBackground, Skeleton, WorkspaceHeader } from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';
import type { CustomerTinter } from '../types/catalog';
import { formatMoney } from '../utils/format';

type SelectNavigation = NativeStackNavigationProp<RootStackParamList, 'SelectTinters'>;
type SelectRoute = RouteProp<RootStackParamList, 'SelectTinters'>;

export function SelectTintersScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SelectNavigation>();
  const route = useRoute<SelectRoute>();
  const { workspaceWidth } = useResponsive();
  const { token } = useAuth();
  const [query, setQuery] = useState('');
  const [systemType, setSystemType] = useState<'' | '1K' | '2K'>('');
  const [items, setItems] = useState<CustomerTinter[]>([]);
  const requestSeqRef = useRef(0);
  const {
    selectedIds,
    selectedTintersById,
    registerTinters,
    toggleTinter: toggleSharedTinter,
    setSelection,
    clearSelection,
  } = useTinterSelection();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (route.params.selectedTinterIds.length > 0 && selectedIds.length === 0) {
      setSelection(route.params.selectedTinterIds);
    }
  }, [route.params.selectedTinterIds, selectedIds.length, setSelection]);

  useEffect(() => {
    let cancelled = false;
    const seq = ++requestSeqRef.current;
    const timer = setTimeout(async () => {
      if (!token) return;
      setLoading(true);
      setError('');
      try {
        const response = await listCustomerTintersRequest(token, {
          search: query.trim() || undefined,
          system_type: systemType || undefined,
          page: 1,
          page_size: 100,
        });
        if (!cancelled && seq === requestSeqRef.current) {
          setItems(response.items);
          setTotal(response.total);
          setPage(response.page);
          registerTinters(response.items);
          setHasLoadedOnce(true);
        }
      } catch (err) {
        if (!cancelled && seq === requestSeqRef.current) {
          setError(err instanceof Error ? err.message : strings.genericError);
        }
      } finally {
        if (!cancelled && seq === requestSeqRef.current) setLoading(false);
      }
    }, hasLoadedOnce ? 180 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasLoadedOnce, query, registerTinters, reloadCount, systemType, token]);

  const loadMore = async () => {
    if (!token || loadingMore || items.length >= total) return;
    const seq = requestSeqRef.current;
    setLoadingMore(true);
    setError('');
    try {
      const response = await listCustomerTintersRequest(token, {
        search: query.trim() || undefined,
        system_type: systemType || undefined,
        page: page + 1,
        page_size: 100,
      });
      if (seq !== requestSeqRef.current) return;
      setItems((current) => [
        ...current,
        ...response.items.filter((next) => !current.some((item) => item.id === next.id)),
      ]);
      registerTinters(response.items);
      setPage(response.page);
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(err instanceof Error ? err.message : strings.genericError);
      }
    } finally {
      if (seq === requestSeqRef.current) setLoadingMore(false);
    }
  };

  const { selectedList, availableList } = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    const itemsById = new Map<string, CustomerTinter>();
    for (const item of items) {
      itemsById.set(item.id, item);
    }

    const needle = query.trim().toLowerCase();
    const matchesSearch = (tinter: CustomerTinter) => {
      if (!needle) return true;
      return (
        tinter.code.toLowerCase().includes(needle) ||
        tinter.description.toLowerCase().includes(needle) ||
        (tinter.brand || '').toLowerCase().includes(needle)
      );
    };
    const targetType = systemType ? systemType.trim().toUpperCase() : '';
    const matchesSystemType = (tinter: CustomerTinter) => {
      if (!targetType) return true;
      return (tinter.system_type || '').trim().toUpperCase() === targetType;
    };

    const selectedItems: CustomerTinter[] = [];
    for (const id of selectedIds) {
      const tinter = itemsById.get(id) ?? selectedTintersById[id];
      if (tinter && matchesSearch(tinter)) {
        selectedItems.push(tinter);
      }
    }

    const availableItems = items.filter(
      (item) => !selectedSet.has(item.id) && matchesSystemType(item),
    );
    return { selectedList: selectedItems, availableList: availableItems };
  }, [items, query, selectedIds, selectedTintersById, systemType]);

  const toggle = (tinter: CustomerTinter) => {
    const result = toggleSharedTinter(tinter);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError('');
  };

  const goHome = () => {
    clearSelection();
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  const continueToBuilder = () => {
    navigation.navigate('CustomMixBuilder', { selectedTinterIds: selectedIds });
  };

  const renderTinterCard = (tinter: CustomerTinter, selected: boolean) => {
    const hasPrice =
      typeof tinter.selling_price_per_liter === 'number' &&
      Number.isFinite(tinter.selling_price_per_liter);
    return (
      <Pressable
        key={tinter.id}
        onPress={() => toggle(tinter)}
        disabled={!hasPrice}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected, disabled: !hasPrice }}
        style={[styles.card, selected && styles.cardSelected]}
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
          </View>
          <View style={[styles.checkbox, selected && styles.checkboxSelected]}>
            {selected ? <Text style={styles.check}>✓</Text> : null}
          </View>
        </View>
        <Text style={styles.meta}>
          {tinter.unit} · {tinter.ltr.toFixed(2)} L · S.Gr {tinter.specific_gravity}
        </Text>
        <Text style={[styles.price, !hasPrice && styles.priceUnavailable]}>
          {hasPrice
            ? `${formatMoney(tinter.selling_price_per_liter)} per litre`
            : 'Price unavailable. Refresh or restart the API.'}
        </Text>
      </Pressable>
    );
  };

  return (
    <ScreenBackground>
      <View style={styles.page}>
        <ScrollView
          style={styles.body}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
              paddingBottom: 112 + Math.max(insets.bottom, spacing.xs),
            },
          ]}
        >
          <View style={[styles.content, { width: workspaceWidth }]}>
            <WorkspaceHeader title="Select Tinters" onBack={() => navigation.goBack()} onHome={goHome} />
            <Text style={styles.subtitle}>Choose multiple tinters to create a custom mix.</Text>
            <View style={styles.searchField}>
              <Ionicons name="search" size={16} color={colors.placeholder} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search tinter by code or name..."
                placeholderTextColor={colors.placeholder}
                style={styles.search}
                returnKeyType="search"
                accessibilityLabel="Search active tinters"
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
            {error ? (
              <View style={styles.errorRow}>
                <Text style={styles.error}>{error}</Text>
                <Pressable onPress={() => setReloadCount((current) => current + 1)} accessibilityRole="button">
                  <Text style={styles.retry}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            {loading && !hasLoadedOnce ? (
              <View style={styles.skeletonList}>
                <Skeleton style={styles.skeleton} />
                <Skeleton style={styles.skeleton} />
                <Skeleton style={styles.skeleton} />
              </View>
            ) : (
              <>
                {selectedList.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <View style={styles.sectionHeader}>
                      <Text style={styles.sectionTitle}>
                        SELECTED TINTERS ({selectedIds.length})
                      </Text>
                    </View>
                    {selectedList.map((tinter) => renderTinterCard(tinter, true))}
                  </View>
                ) : null}

                <View style={styles.sectionBlock}>
                  {selectedList.length > 0 ? (
                    <View style={styles.sectionHeader}>
                      <Text style={styles.sectionTitleMuted}>AVAILABLE TINTERS</Text>
                    </View>
                  ) : null}
                  {!availableList.length && !selectedList.length ? (
                    <Text style={styles.empty}>{strings.noTinters}</Text>
                  ) : null}
                  {availableList.map((tinter) => renderTinterCard(tinter, false))}
                </View>

                {items.length < total ? (
                  <Pressable
                    onPress={loadMore}
                    disabled={loadingMore}
                    accessibilityRole="button"
                    style={styles.loadMore}
                  >
                    <Text style={styles.retry}>{loadingMore ? 'Loading…' : 'Load more active tinters'}</Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
        <View
          style={[
            styles.selectionBar,
            { width: workspaceWidth, marginBottom: Math.max(insets.bottom, spacing.xs) },
          ]}
        >
          <View style={styles.selectionHeader}>
            <Text style={styles.selectionCount}>{selectedIds.length} selected</Text>
            <Pressable onPress={clearSelection} accessibilityRole="button">
              <Text style={styles.clear}>Clear</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={continueToBuilder}
            disabled={!selectedIds.length}
            accessibilityRole="button"
            style={[styles.continueButton, !selectedIds.length && styles.disabled]}
          >
            <Text style={styles.continueText}>Continue</Text>
          </Pressable>
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center' },
  body: { width: '100%' },
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { gap: spacing.sm },
  subtitle: { color: colors.silver, ...typography.link },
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
  sectionBlock: {
    gap: spacing.xs,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xxs,
  },
  sectionTitle: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  sectionTitleMuted: {
    color: colors.silverMuted,
    ...typography.caption,
  },
  card: {
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
    gap: 2,
  },
  cardSelected: { borderColor: colors.brightGreen, backgroundColor: colors.brightGreenSoft },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cardBody: { flex: 1, gap: 2 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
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
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.sm,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.brightGreen,
  },
  typeBadgeText: { color: colors.brightGreen, ...typography.caption },
  code: { color: colors.brightGreen, ...typography.caption },
  name: { color: colors.white, ...typography.body },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.silverMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: { borderColor: colors.brightGreen, backgroundColor: colors.brightGreen },
  check: { color: colors.racingGreen, fontWeight: '700' },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  bookmarkBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkBtnActive: {
    borderColor: colors.brightGreen,
    backgroundColor: colors.brightGreenSoft,
  },
  meta: { color: colors.silver, ...typography.link },
  price: { color: colors.silverMuted, ...typography.link },
  priceUnavailable: { color: colors.error },
  empty: { color: colors.silverMuted, ...typography.subtitle },
  errorRow: { gap: spacing.xs },
  error: { color: colors.error, ...typography.error },
  retry: { color: colors.brightGreen, ...typography.link },
  loadMore: { alignItems: 'center', paddingVertical: spacing.sm },
  skeletonList: { gap: spacing.sm },
  skeleton: { height: 100, borderRadius: radii.md },
  selectionBar: {
    padding: spacing.sm,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
  },
  selectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  selectionCount: { color: colors.brightGreen, ...typography.link },
  clear: { color: colors.silver, ...typography.link },
  continueButton: {
    minHeight: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brightGreen,
  },
  disabled: { opacity: 0.45 },
  continueText: { color: colors.racingGreen, ...typography.button },
});
