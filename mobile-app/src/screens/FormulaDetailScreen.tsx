import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  addFavoriteRequest,
  customerFormulaRequest,
  removeFavoriteRequest,
} from '../api/catalogApi';
import {
  FormulaTable,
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
import type { CustomerFormula } from '../types/catalog';
import { formatMoney, formatNumber } from '../utils/format';
import { clampVolume, scaleFormula } from '../utils/formulaMath';

type FormulaNav = NativeStackNavigationProp<RootStackParamList, 'FormulaDetail'>;
type FormulaRoute = RouteProp<RootStackParamList, 'FormulaDetail'>;

export function FormulaDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<FormulaNav>();
  const route = useRoute<FormulaRoute>();
  const { workspaceWidth } = useResponsive();
  const { token } = useAuth();
  const { invalidateDashboard, invalidateHistory } = useCustomerDataCache();
  const { clearSelection } = useTinterSelection();
  const [baseFormula, setBaseFormula] = useState<CustomerFormula | null>(null);
  const [volumeText, setVolumeText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'formula' | 'calculator'>('formula');

  const load = useCallback(async () => {
    if (!token) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payload = await customerFormulaRequest(token, route.params.formulaId);
      setBaseFormula(payload);
      setVolumeText(String(route.params.targetVolume || payload.original_volume));
      invalidateHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setLoading(false);
    }
  }, [invalidateHistory, route.params.formulaId, route.params.targetVolume, token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const targetVolume = Number(volumeText);
  const hasCurrentFormula = baseFormula?.id === route.params.formulaId;
  const scaled = useMemo(() => {
    if (!baseFormula || baseFormula.id !== route.params.formulaId) {
      return null;
    }
    if (!Number.isFinite(targetVolume) || targetVolume <= 0) {
      return baseFormula;
    }
    return scaleFormula(baseFormula, targetVolume);
  }, [baseFormula, route.params.formulaId, targetVolume]);

  const adjustVolume = (delta: number) => {
    const current = Number.isFinite(targetVolume) ? targetVolume : baseFormula?.original_volume || 1;
    const next = clampVolume(Number((current + delta).toFixed(6)));
    setVolumeText(String(next));
    setError('');
  };

  const toggleFavorite = async () => {
    if (!token || !baseFormula) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = baseFormula.is_favorite
        ? await removeFavoriteRequest(token, baseFormula.id)
        : await addFavoriteRequest(token, baseFormula.id);
      setBaseFormula({ ...baseFormula, is_favorite: result.is_favorite });
      invalidateDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setBusy(false);
    }
  };

  const goHome = () => {
    clearSelection();
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  return (
    <ScreenBackground>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, spacing.md) + spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.md,
          },
        ]}
      >
        <View style={[styles.content, { width: workspaceWidth }]}>
          <WorkspaceHeader title={strings.formulaDetails} onBack={() => navigation.goBack()} onHome={goHome} />
          {loading && !hasCurrentFormula ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.skeletonHero} />
              <Skeleton style={styles.skeletonCard} />
              <Skeleton style={styles.skeletonCard} />
            </View>
          ) : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {scaled ? (
            <>
              <View style={styles.hero}>
                <View style={[styles.swatch, { backgroundColor: scaled.color_hex }]} />
                <View style={styles.heroBody}>
                  <Text style={styles.brand}>{scaled.car_brand}</Text>
                  <Text style={styles.title}>{scaled.color_name}</Text>
                  <Text style={styles.meta}>
                    {scaled.color_code} · v{scaled.version} · {scaled.version_date}
                  </Text>
                </View>
                <Pressable
                  onPress={toggleFavorite}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={scaled.is_favorite ? 'Remove from Favorites' : 'Save to Favorites'}
                >
                  <Ionicons
                    name={scaled.is_favorite ? 'heart' : 'heart-outline'}
                    size={24}
                    color={colors.brightGreen}
                  />
                </Pressable>
              </View>
              {scaled.color_description ? <Text style={styles.copy}>{scaled.color_description}</Text> : null}
              <View style={styles.tabs}>
                <Pressable
                  onPress={() => setActiveTab('formula')}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === 'formula' }}
                  style={[styles.tab, activeTab === 'formula' && styles.tabActive]}
                >
                  <Text style={[styles.tabText, activeTab === 'formula' && styles.tabTextActive]}>Formula</Text>
                </Pressable>
                <Pressable
                  onPress={() => setActiveTab('calculator')}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: activeTab === 'calculator' }}
                  style={[styles.tab, activeTab === 'calculator' && styles.tabActive]}
                >
                  <Text style={[styles.tabText, activeTab === 'calculator' && styles.tabTextActive]}>Calculator</Text>
                </Pressable>
              </View>
              {activeTab === 'calculator' ? (
                <View style={styles.card}>
                  <Text style={styles.section}>{strings.mixingCalculator}</Text>
                  <InfoRow label={strings.originalVolume} value={`${formatNumber(scaled.original_volume, 3)} L`} />
                  <Text style={styles.label}>{strings.targetVolume}</Text>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() => adjustVolume(-0.1)}
                      style={styles.stepBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Decrease volume"
                    >
                      <Text style={styles.stepLabel}>−</Text>
                    </Pressable>
                    <TextInput
                      value={volumeText}
                      onChangeText={(value) => {
                        setVolumeText(value);
                        const next = Number(value);
                        setError(
                          value.trim() && (!Number.isFinite(next) || next < 0.1 || next > 100)
                            ? strings.volumeInvalid
                            : '',
                        );
                      }}
                      keyboardType="decimal-pad"
                      style={styles.volumeInput}
                      placeholder="1.0"
                      placeholderTextColor={colors.placeholder}
                    />
                    <Pressable
                      onPress={() => adjustVolume(0.1)}
                      style={styles.stepBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Increase volume"
                    >
                      <Text style={styles.stepLabel}>+</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
              <FormulaTable lines={scaled.lines} />
              <View style={styles.card}>
                <InfoRow label={strings.totalWeight} value={`${formatNumber(scaled.total_weight, 2)} g`} />
                <InfoRow label={strings.volumeLiters} value={`${formatNumber(scaled.total_volume, 4)} L`} />
                <InfoRow label={strings.salePrice} value={formatMoney(scaled.costing?.selling_price)} />
              </View>
              {activeTab === 'formula' ? (
                <PrimaryButton label="Mixing Calculator →" onPress={() => setActiveTab('calculator')} />
              ) : (
                <PrimaryButton
                  label="Formula Ready"
                  onPress={() => {
                    if (!Number.isFinite(targetVolume) || targetVolume < 0.1 || targetVolume > 100) {
                      setError(strings.volumeInvalid);
                      return;
                    }
                    navigation.navigate('FormulaReady', {
                      formulaId: scaled.id,
                      targetVolume,
                    });
                  }}
                />
              )}
            </>
          ) : null}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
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
  hero: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  heroBody: {
    flex: 1,
  },
  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.greenBorder,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.brightGreen,
  },
  tabText: {
    color: colors.silver,
    ...typography.link,
  },
  tabTextActive: {
    color: colors.brightGreen,
  },
  brand: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  title: {
    color: colors.white,
    ...typography.title,
    fontSize: 18,
  },
  meta: {
    color: colors.silver,
    ...typography.link,
  },
  copy: {
    color: colors.silver,
    ...typography.subtitle,
  },
  card: {
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    gap: spacing.xs,
  },
  section: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  label: {
    color: colors.silver,
    ...typography.link,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.md,
    backgroundColor: colors.brightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: {
    color: colors.racingGreen,
    fontSize: 22,
    lineHeight: 24,
  },
  volumeInput: {
    flex: 1,
    minHeight: 36,
    borderRadius: radii.md,
    backgroundColor: colors.offWhite,
    color: colors.inputText,
    textAlign: 'center',
    ...typography.body,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowLabel: {
    color: colors.silverMuted,
    ...typography.link,
  },
  rowValue: {
    color: colors.white,
    ...typography.body,
  },
  error: {
    color: colors.error,
    ...typography.error,
  },
  skeletonBlock: {
    gap: spacing.sm,
  },
  skeletonHero: {
    height: 96,
    borderRadius: radii.md,
  },
  skeletonCard: {
    height: 150,
    borderRadius: radii.md,
  },
});
