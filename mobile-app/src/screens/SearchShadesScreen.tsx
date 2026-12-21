import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { CompositeNavigationProp, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { requireOptionalNativeModule } from 'expo';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listCustomerTintersRequest, searchShadesRequest } from '../api/catalogApi';
import { AppTextField, FieldIconButton, ScreenBackground, ShadeCard, Skeleton, WorkspaceHeader } from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { CustomerTabParamList, RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';
import type { CustomerTinter, ShadeSummary } from '../types/catalog';
import { formatMoney } from '../utils/format';

type SearchNav = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, 'Search'>,
  NativeStackNavigationProp<RootStackParamList>
>;
type SearchRoute = RouteProp<CustomerTabParamList, 'Search'>;
type SpeechRecognitionModule = typeof import('expo-speech-recognition').ExpoSpeechRecognitionModule;

const speechRecognitionModule: SpeechRecognitionModule | null =
  Platform.OS === 'web'
    ? require('expo-speech-recognition').ExpoSpeechRecognitionModule
    : requireOptionalNativeModule<SpeechRecognitionModule>('ExpoSpeechRecognition');

export function SearchShadesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SearchNav>();
  const route = useRoute<SearchRoute>();
  const { workspaceWidth } = useResponsive();
  const { token } = useAuth();
  const [query, setQuery] = useState(route.params?.query || '');
  const [brand, setBrand] = useState(route.params?.brand || '');
  const [systemType, setSystemType] = useState<'' | '1K' | '2K'>('');
  const [brands, setBrands] = useState<string[]>([]);
  const [items, setItems] = useState<ShadeSummary[]>([]);
  const [tinters, setTinters] = useState<CustomerTinter[]>([]);
  const [tinterTotal, setTinterTotal] = useState(0);
  const [tinterPage, setTinterPage] = useState(1);
  const [loadingMoreTinters, setLoadingMoreTinters] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedSearchKey, setLoadedSearchKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const requestSeqRef = useRef(0);
  const { selectedIds, registerTinters, toggleTinter: toggleSharedTinter, clearSelection } = useTinterSelection();
  const [listening, setListening] = useState(false);
  const [searchLanguage, setSearchLanguage] = useState<'en-US' | 'ur-PK'>('en-US');
  const [activeTab, setActiveTab] = useState<'shades' | 'tinters'>('shades');
  const searchKey = `${query.trim()}\u0000${brand}\u0000${systemType}`;

  const load = useCallback(
    async (isRefresh = false) => {
      if (!token) {
        return;
      }
      const seq = ++requestSeqRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const [payload, catalogue] = await Promise.all([
          searchShadesRequest(token, {
            search: query.trim() || undefined,
            brand: brand || undefined,
            page_size: 50,
          }),
          listCustomerTintersRequest(token, {
            search: query.trim() || undefined,
            system_type: systemType || undefined,
            page: 1,
            page_size: 200,
          }),
        ]);
        if (seq !== requestSeqRef.current) {
          return;
        }
        setItems(payload.items);
        setTotal(payload.total);
        setBrands(payload.brands);
        setTinters(catalogue.items);
        setTinterTotal(catalogue.total);
        setTinterPage(catalogue.page);
        registerTinters(catalogue.items);
        setLoadedSearchKey(searchKey);
      } catch (err) {
        if (seq !== requestSeqRef.current) {
          return;
        }
        setError(err instanceof Error ? err.message : strings.genericError);
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [brand, query, registerTinters, searchKey, systemType, token],
  );

  const loadMoreTinters = async () => {
    if (!token || loadingMoreTinters || tinters.length >= tinterTotal) return;
    const seq = requestSeqRef.current;
    setLoadingMoreTinters(true);
    setError('');
    try {
      const next = await listCustomerTintersRequest(token, {
        search: query.trim() || undefined,
        system_type: systemType || undefined,
        page: tinterPage + 1,
        page_size: 200,
      });
      if (seq !== requestSeqRef.current) {
        return;
      }
      setTinters((current) => {
        const existing = new Set(current.map((item) => item.id));
        return [...current, ...next.items.filter((item) => !existing.has(item.id))];
      });
      registerTinters(next.items);
      setTinterPage(next.page);
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(err instanceof Error ? err.message : strings.genericError);
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoadingMoreTinters(false);
      }
    }
  };

  const visibleTinters = useMemo(() => {
    if (!systemType) return tinters;
    const target = systemType.trim().toUpperCase();
    return tinters.filter(
      (item) => (item.system_type || '').trim().toUpperCase() === target,
    );
  }, [systemType, tinters]);

  useEffect(() => {
    if (!token) return;
    if (loadedSearchKey === searchKey) return;
    const handle = setTimeout(() => {
      void load(false);
    }, loadedSearchKey === null ? 0 : 180);
    return () => clearTimeout(handle);
  }, [load, loadedSearchKey, searchKey, token]);

  useFocusEffect(
    useCallback(() => () => {
      speechRecognitionModule?.stop();
      setListening(false);
    }, []),
  );

  useEffect(() => {
    if (!speechRecognitionModule) return;
    const resultSubscription = speechRecognitionModule.addListener('result', (event) => {
      if (event.isFinal) {
        const transcript = event.results[0]?.transcript?.trim();
        if (transcript) setQuery(transcript);
        setListening(false);
      }
    });
    const endSubscription = speechRecognitionModule.addListener('end', () => setListening(false));
    const errorSubscription = speechRecognitionModule.addListener('error', (event) => {
      setListening(false);
      setError(
        event.error === 'not-allowed'
          ? 'Microphone or speech recognition permission was denied. You can still search by typing.'
          : `Voice search failed (${event.error}). Please type your search instead.`,
      );
    });
    return () => {
      resultSubscription.remove();
      endSubscription.remove();
      errorSubscription.remove();
    };
  }, []);

  const toggleVoiceSearch = async () => {
    if (listening) {
      speechRecognitionModule?.stop();
      setListening(false);
      return;
    }
    if (!speechRecognitionModule) {
      setError('Voice search requires the WATAN development build. Typing search is still available in Expo Go.');
      return;
    }
    if (!speechRecognitionModule.isRecognitionAvailable()) {
      setError('Voice recognition is unavailable on this device. Search by typing instead.');
      return;
    }
    try {
      const permission = await speechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setError('Microphone or speech recognition permission was denied. Search by typing instead.');
        return;
      }
      Keyboard.dismiss();
      setError('');
      setListening(true);
      speechRecognitionModule.start({
        lang: searchLanguage,
        interimResults: true,
        continuous: false,
      });
    } catch (err) {
      setListening(false);
      setError(err instanceof Error ? err.message : 'Voice search could not start. Search by typing instead.');
    }
  };

  const toggleTinter = (tinter: CustomerTinter) => {
    const result = toggleSharedTinter(tinter);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError('');
  };

  const goHome = () => {
    clearSelection();
    navigation.navigate('Home');
  };

  return (
    <ScreenBackground>
      <View style={styles.page}>
        <ScrollView
          style={styles.body}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.brightGreen} />
          }
          contentContainerStyle={[
            styles.scroll,
            {
              paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
              paddingBottom: selectedIds.length ? 112 : spacing.md,
            },
          ]}
        >
          <View style={[styles.content, { width: workspaceWidth }]}>
            <WorkspaceHeader title={strings.searchShade} onHome={goHome} />
            <AppTextField
              icon="search"
              placeholder={strings.searchPlaceholder}
              value={query}
              compact
              variant="light"
              onChangeText={setQuery}
              autoCapitalize="none"
              returnKeyType="search"
              onSubmitEditing={() => load()}
              rightAccessory={
                <View style={styles.voiceActions}>
                  <Pressable
                    onPress={() => setSearchLanguage((current) => current === 'en-US' ? 'ur-PK' : 'en-US')}
                    accessibilityRole="button"
                    accessibilityLabel={`Voice search language: ${searchLanguage === 'en-US' ? 'English' : 'Urdu'}`}
                  >
                    <Ionicons name="globe-outline" size={14} color={colors.silverMuted} />
                  </Pressable>
                  <FieldIconButton
                    name={listening ? 'stop-circle' : 'mic-outline'}
                    onPress={toggleVoiceSearch}
                    accessibilityLabel={listening ? 'Stop voice search' : 'Start voice search'}
                    color={colors.brightGreen}
                  />
                </View>
              }
            />
            {listening ? (
              <View style={styles.listeningPanel}>
                <Ionicons name="mic" size={19} color={colors.brightGreen} />
                <Text style={styles.listening}>Listening… say a shade or tinter code.</Text>
              </View>
            ) : null}
            {activeTab === 'shades' ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <BrandChip label={strings.allBrands} active={!brand} onPress={() => setBrand('')} />
                {brands.map((item) => (
                  <BrandChip key={item} label={item} active={brand === item} onPress={() => setBrand(item)} />
                ))}
              </ScrollView>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <BrandChip label="All Types" active={!systemType} onPress={() => setSystemType('')} />
                <BrandChip label="1K System" active={systemType === '1K'} onPress={() => setSystemType('1K')} />
                <BrandChip label="2K System" active={systemType === '2K'} onPress={() => setSystemType('2K')} />
              </ScrollView>
            )}
            {error ? (
              <View style={styles.errorRow}>
                <Text style={styles.error}>{error}</Text>
                <Pressable onPress={() => load()} accessibilityRole="button">
                  <Text style={styles.retry}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            {loading && loadedSearchKey === null ? (
              <View style={styles.skeletonBlock}>
                <Skeleton style={styles.skeletonTabs} />
                <Skeleton style={styles.skeletonCard} />
                <Skeleton style={styles.skeletonCard} />
              </View>
            ) : (
              <>
                <View style={styles.resultTabs}>
                  <Pressable
                    onPress={() => setActiveTab('shades')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: activeTab === 'shades' }}
                    style={[styles.resultTab, activeTab === 'shades' && styles.resultTabActive]}
                  >
                    <Text style={[styles.resultTabText, activeTab === 'shades' && styles.resultTabTextActive]}>
                      Shades ({total})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setActiveTab('tinters')}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: activeTab === 'tinters' }}
                    style={[styles.resultTab, activeTab === 'tinters' && styles.resultTabActive]}
                  >
                    <Text style={[styles.resultTabText, activeTab === 'tinters' && styles.resultTabTextActive]}>
                      Tinters ({tinterTotal})
                    </Text>
                  </Pressable>
                </View>
                {activeTab === 'shades' ? (
                  <>
                    {!items.length ? <Text style={styles.empty}>{strings.noShades}</Text> : null}
                    {items.map((shade) => (
                      <ShadeCard
                        key={shade.id}
                        shade={shade}
                        onPress={() => navigation.navigate('FormulaDetail', { formulaId: shade.id })}
                      />
                    ))}
                  </>
                ) : (
                  <>
                    <Text style={styles.count}>
                      {visibleTinters.length} of{' '}
                      {loadedSearchKey === searchKey ? tinterTotal : visibleTinters.length} active tinters
                    </Text>
                    {!visibleTinters.length ? <Text style={styles.empty}>{strings.noTinters}</Text> : null}
                    {visibleTinters.map((tinter) => {
                      const selected = selectedIds.includes(tinter.id);
                      const sellingPrice = tinter.selling_price_per_liter;
                      const priceAvailable =
                        typeof sellingPrice === 'number' && Number.isFinite(sellingPrice);
                      const formattedPrice = formatMoney(sellingPrice);
                      return (
                        <Pressable
                          key={tinter.id}
                          onPress={() => toggleTinter(tinter)}
                          disabled={!priceAvailable}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: selected, disabled: !priceAvailable }}
                          style={[styles.tinter, selected && styles.tinterSelected]}
                        >
                          <View style={styles.tinterContent}>
                            <View style={styles.tinterBody}>
                              <View style={styles.tinterCodeRow}>
                                <Text style={styles.tinterCode}>
                                  {tinter.code}
                                  {tinter.brand ? ` · ${tinter.brand}` : ''}
                                </Text>
                                {tinter.system_type ? (
                                  <View style={styles.typeBadge}>
                                    <Text style={styles.typeBadgeText}>{tinter.system_type}</Text>
                                  </View>
                                ) : null}
                              </View>
                              <Text style={styles.tinterName} numberOfLines={2} ellipsizeMode="tail">
                                {tinter.description}
                              </Text>
                              <Text style={styles.tinterMeta} numberOfLines={1}>
                                {tinter.unit} · {tinter.ltr.toFixed(2)} L · S.Gr {tinter.specific_gravity}
                              </Text>
                              <Text
                                style={[styles.tinterPrice, !priceAvailable && styles.tinterPriceUnavailable]}
                                numberOfLines={1}
                              >
                                {priceAvailable
                                  ? `${formattedPrice} per litre`
                                  : 'Price unavailable. Refresh or restart the API.'}
                              </Text>
                            </View>
                            <View style={[styles.tinterAction, selected && styles.tinterActionSelected]}>
                              <Ionicons
                                name={selected ? 'checkmark' : 'add'}
                                size={18}
                                color={selected ? colors.racingGreen : colors.silver}
                              />
                            </View>
                          </View>
                        </Pressable>
                      );
                    })}
                    {loadedSearchKey === searchKey && tinters.length < tinterTotal ? (
                      <Pressable onPress={loadMoreTinters} disabled={loadingMoreTinters} accessibilityRole="button">
                        <Text style={styles.retry}>
                          {loadingMoreTinters ? 'Loading…' : 'Load more active tinters'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </>
                )}
              </>
            )}
          </View>
        </ScrollView>
        {selectedIds.length ? (
          <View style={[styles.selectionBar, { width: workspaceWidth }]}>
            <Text style={styles.selectionCount}>{selectedIds.length} ingredients selected</Text>
            <View style={styles.selectionActions}>
              <Pressable onPress={clearSelection} accessibilityRole="button">
                <Text style={styles.clearSelection}>Clear</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('SelectTinters', { selectedTinterIds: selectedIds })}
                style={styles.continueButton}
                accessibilityRole="button"
              >
                <Text style={styles.continueText}>Continue</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </ScreenBackground>
  );
}

function BrandChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: 'center',
  },
  body: {
    width: '100%',
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    gap: spacing.xs,
  },
  chips: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  resultTabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.greenBorder,
  },
  resultTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  resultTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.brightGreen,
  },
  resultTabText: {
    color: colors.silver,
    ...typography.link,
  },
  resultTabTextActive: {
    color: colors.brightGreen,
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.brightGreen,
    borderColor: colors.brightGreen,
  },
  chipLabel: {
    color: colors.white,
    ...typography.link,
  },
  chipLabelActive: {
    color: colors.racingGreen,
  },
  count: {
    color: colors.silver,
    ...typography.link,
  },
  error: {
    color: colors.error,
    ...typography.error,
  },
  empty: {
    color: colors.silverMuted,
    ...typography.subtitle,
  },
  tinter: {
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  tinterSelected: {
    borderColor: colors.brightGreen,
    backgroundColor: colors.brightGreenSoft,
  },
  tinterContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tinterBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  tinterAction: {
    width: 28,
    height: 28,
    flexShrink: 0,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.silverMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tinterActionSelected: {
    borderColor: colors.brightGreen,
    backgroundColor: colors.brightGreen,
  },
  tinterRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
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
  tinterPrice: {
    color: colors.silverMuted,
    ...typography.link,
  },
  tinterPriceUnavailable: {
    color: colors.error,
  },
  voiceActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  listening: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  listeningPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  errorRow: {
    gap: spacing.xs,
  },
  retry: {
    color: colors.brightGreen,
    ...typography.link,
  },
  selectionBar: {
    padding: spacing.sm,
    marginBottom: spacing.xxs,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  selectionCount: {
    color: colors.white,
    ...typography.link,
  },
  selectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearSelection: {
    color: colors.silver,
    ...typography.link,
  },
  continueButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.brightGreen,
  },
  continueText: {
    color: colors.racingGreen,
    ...typography.link,
  },
  tinterCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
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
  tinterCode: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  tinterName: {
    color: colors.white,
    ...typography.body,
  },
  tinterMeta: {
    color: colors.silver,
    ...typography.link,
  },
  skeletonBlock: {
    gap: spacing.sm,
  },
  skeletonTabs: {
    height: 34,
    borderRadius: radii.sm,
  },
  skeletonCard: {
    height: 96,
    borderRadius: radii.md,
  },
});
