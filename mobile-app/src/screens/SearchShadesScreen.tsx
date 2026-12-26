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
  const [allItems, setAllItems] = useState<ShadeSummary[]>([]);
  const [allTinters, setAllTinters] = useState<CustomerTinter[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const requestSeqRef = useRef(0);
  const { selectedIds, registerTinters, toggleTinter: toggleSharedTinter, clearSelection } = useTinterSelection();
  const [listening, setListening] = useState(false);
  const [searchLanguage, setSearchLanguage] = useState<'en-US' | 'ur-PK'>('en-US');
  const [activeTab, setActiveTab] = useState<'shades' | 'tinters'>('shades');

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
        const SHADE_PAGE_SIZE = 100;
        const TINTER_PAGE_SIZE = 200;

        const [firstShades, firstTinters] = await Promise.all([
          searchShadesRequest(token, { page: 1, page_size: SHADE_PAGE_SIZE }),
          listCustomerTintersRequest(token, { page: 1, page_size: TINTER_PAGE_SIZE }),
        ]);

        const shadePages = Math.ceil((firstShades.total || 0) / SHADE_PAGE_SIZE);
        const tinterPages = Math.ceil((firstTinters.total || 0) / TINTER_PAGE_SIZE);

        const [restShades, restTinters] = await Promise.all([
          shadePages > 1
            ? Promise.all(
                Array.from({ length: shadePages - 1 }, (_, idx) =>
                  searchShadesRequest(token, { page: idx + 2, page_size: SHADE_PAGE_SIZE }),
                ),
              )
            : Promise.resolve([]),
          tinterPages > 1
            ? Promise.all(
                Array.from({ length: tinterPages - 1 }, (_, idx) =>
                  listCustomerTintersRequest(token, { page: idx + 2, page_size: TINTER_PAGE_SIZE }),
                ),
              )
            : Promise.resolve([]),
        ]);

        if (seq !== requestSeqRef.current) {
          return;
        }

        const combinedShades = [
          ...firstShades.items,
          ...restShades.flatMap((res) => res.items),
        ];
        const combinedTinters = [
          ...firstTinters.items,
          ...restTinters.flatMap((res) => res.items),
        ];

        setAllItems(combinedShades);
        setBrands(firstShades.brands);
        setAllTinters(combinedTinters);
        registerTinters(combinedTinters);
        setHasLoaded(true);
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
    [registerTinters, token],
  );

  useEffect(() => {
    if (!token || hasLoaded) return;
    void load(false);
  }, [hasLoaded, load, token]);

  const items = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return allItems.filter((shade) => {
      if (brand && shade.car_brand.toLowerCase() !== brand.toLowerCase()) {
        return false;
      }
      if (!needle) return true;
      return (
        shade.car_brand.toLowerCase().includes(needle) ||
        shade.color_name.toLowerCase().includes(needle) ||
        shade.color_code.toLowerCase().includes(needle) ||
        shade.name.toLowerCase().includes(needle) ||
        (shade.color_description || '').toLowerCase().includes(needle)
      );
    });
  }, [allItems, brand, query]);

  const visibleTinters = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const target = systemType ? systemType.trim().toUpperCase() : '';
    return allTinters.filter((tinter) => {
      if (target && (tinter.system_type || '').trim().toUpperCase() !== target) {
        return false;
      }
      if (!needle) return true;
      return (
        tinter.code.toLowerCase().includes(needle) ||
        tinter.description.toLowerCase().includes(needle) ||
        (tinter.brand || '').toLowerCase().includes(needle)
      );
    });
  }, [allTinters, query, systemType]);

  const total = items.length;
  const tinterTotal = visibleTinters.length;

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
                  {query.length > 0 ? (
                    <FieldIconButton
                      name="close-circle"
                      onPress={() => setQuery('')}
                      accessibilityLabel="Clear search"
                      color={colors.silverMuted}
                    />
                  ) : null}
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
            {loading && !hasLoaded ? (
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
                      {visibleTinters.length} active {visibleTinters.length === 1 ? 'tinter' : 'tinters'}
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
