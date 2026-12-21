import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  customerCustomMixRequest,
  listCustomerTintersRequest,
  saveCustomerCustomMixRequest,
} from '../api/catalogApi';
import { PrimaryButton, ScreenBackground, SecondaryButton, Skeleton, WorkspaceHeader } from '../components';
import { strings } from '../constants/strings';
import { useAuth } from '../context/AuthContext';
import { useCustomerDataCache } from '../context/CustomerDataCacheContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';
import type { CustomerCustomMix, CustomerTinter } from '../types/catalog';
import { formatMoney, formatNumber } from '../utils/format';
import { downloadCustomMixPdf, shareCustomMix } from '../utils/formulaFiles';

type BuilderRoute = RouteProp<RootStackParamList, 'CustomMixBuilder'>;
type BuilderNavigation = NativeStackNavigationProp<RootStackParamList, 'CustomMixBuilder'>;

type IngredientDraft = {
  tinter: Pick<
    CustomerTinter,
    'id' | 'code' | 'description' | 'system_type' | 'unit' | 'ltr' | 'specific_gravity' | 'selling_price_per_liter'
  >;
  weightText: string;
};

export function CustomMixBuilderScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<BuilderNavigation>();
  const route = useRoute<BuilderRoute>();
  const { workspaceWidth } = useResponsive();
  const { token } = useAuth();
  const { upsertPersonalFormula } = useCustomerDataCache();
  const { clearSelection } = useTinterSelection();
  const [mixId, setMixId] = useState(route.params.mixId || '');
  const [name, setName] = useState('Custom mix');
  const [ingredients, setIngredients] = useState<IngredientDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedMix, setSavedMix] = useState<CustomerCustomMix | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!token) return;
      setLoading(true);
      setError('');
      try {
        if (route.params.mixId) {
          const mix = await customerCustomMixRequest(token, route.params.mixId);
          if (!cancelled) {
            setSavedMix(mix);
            setMixId(mix.id);
            setName(mix.name);
            setIngredients(
              mix.lines.map((line) => ({
                tinter: {
                  id: line.tinter_id,
                  code: line.tinter_code,
                  description: line.tinter_description,
                  system_type: line.system_type,
                  unit: line.unit,
                  ltr: line.ltr,
                  specific_gravity: line.specific_gravity,
                  selling_price_per_liter: line.selling_price_per_liter,
                },
                weightText: String(line.weight_g),
              })),
            );
          }
        } else {
          const catalogue = await listCustomerTintersRequest(token, { page_size: 200 });
          const selected = new Set(route.params.selectedTinterIds);
          const matches = catalogue.items.filter((item) => selected.has(item.id));
          if (matches.length !== selected.size) {
            throw new Error('Some selected ingredients are no longer active. Refresh Search and select active tinters.');
          }
          if (matches.some((tinter) =>
            typeof tinter.selling_price_per_liter !== 'number' ||
            !Number.isFinite(tinter.selling_price_per_liter)
          )) {
            throw new Error('Tinter pricing is unavailable. Restart the API and select the ingredients again.');
          }
          if (!cancelled) {
            setIngredients(matches.map((tinter) => ({ tinter, weightText: '' })));
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : strings.genericError);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [route.params.mixId, route.params.selectedTinterIds, token]);

  const totals = useMemo(() => {
    let weight = 0;
    let volume = 0;
    let cost = 0;
    const errors: string[] = [];
    const priceErrors: string[] = [];
    for (const ingredient of ingredients) {
      const currentWeight = Number(ingredient.weightText);
      if (!Number.isFinite(currentWeight) || currentWeight <= 0) {
        errors.push(ingredient.tinter.code);
        continue;
      }
      const currentVolume = currentWeight / (ingredient.tinter.specific_gravity * 1000);
      weight += currentWeight;
      volume += currentVolume;
      const sellingPrice = ingredient.tinter.selling_price_per_liter;
      if (typeof sellingPrice !== 'number' || !Number.isFinite(sellingPrice)) {
        priceErrors.push(ingredient.tinter.code);
      } else {
        cost += currentVolume * sellingPrice;
      }
    }
    const systemTypes = new Set(
      ingredients
        .map((item) => item.tinter.system_type)
        .filter((type): type is '1K' | '2K' => type === '1K' || type === '2K'),
    );
    const hasIncompatibleTypes = systemTypes.size > 1;
    const mixSystemType = systemTypes.size === 1 ? Array.from(systemTypes)[0] : null;
    return { weight, volume, cost, errors, priceErrors, hasIncompatibleTypes, mixSystemType };
  }, [ingredients]);

  const updateWeight = (tinterId: string, value: string) => {
    setIngredients((current) =>
      current.map((item) => (item.tinter.id === tinterId ? { ...item, weightText: value } : item)),
    );
    setSavedMix(null);
    setNotice('');
  };

  const adjustWeight = (tinterId: string, delta: number) => {
    const currentText = ingredients.find((item) => item.tinter.id === tinterId)?.weightText || '';
    const current = Number(currentText);
    const next = Math.max(0, (Number.isFinite(current) ? current : 0) + delta);
    updateWeight(tinterId, next === 0 ? '' : next.toFixed(2));
  };

  const removeIngredient = (tinterId: string) => {
    setIngredients((current) => current.filter((item) => item.tinter.id !== tinterId));
    setSavedMix(null);
  };

  const save = async () => {
    if (!token) return;
    if (name.trim().length < 2) {
      setError('Enter a mix name of at least two characters.');
      return;
    }
    if (!ingredients.length) {
      setError('Select at least one active tinter.');
      return;
    }
    if (totals.errors.length) {
      setError(`Enter a positive quantity in grams for: ${totals.errors.join(', ')}.`);
      return;
    }
    if (totals.priceErrors.length) {
      setError(`Selling price is unavailable for: ${totals.priceErrors.join(', ')}. Restart the API before saving.`);
      return;
    }
    if (totals.hasIncompatibleTypes) {
      setError('Incompatible paint systems: 1K and 2K tinters cannot be mixed in the same custom mix.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const isUpdate = Boolean(mixId);
      const saved = await saveCustomerCustomMixRequest(
        token,
        {
          name: name.trim(),
          lines: ingredients.map((item) => ({
            tinter_id: item.tinter.id,
            weight_g: Number(item.weightText),
          })),
        },
        mixId || undefined,
      );
      setMixId(saved.id);
      setSavedMix(saved);
      setName(saved.name);
      upsertPersonalFormula(saved);
      setNotice(isUpdate ? 'Personal formula updated.' : 'Personal formula saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : strings.genericError);
    } finally {
      setSaving(false);
    }
  };

  const withMix = (): CustomerCustomMix => ({
    id: mixId || 'unsaved',
    name,
    system_type: totals.mixSystemType,
    total_weight: totals.weight,
    total_volume: totals.volume,
    estimated_cost: totals.cost,
    created_at: savedMix?.created_at || new Date().toISOString(),
    updated_at: savedMix?.updated_at || new Date().toISOString(),
    lines: ingredients.map((item) => {
      const weight = Number(item.weightText) || 0;
      const volume = weight / (item.tinter.specific_gravity * 1000);
      const sellingPrice = item.tinter.selling_price_per_liter;
      if (typeof sellingPrice !== 'number' || !Number.isFinite(sellingPrice)) {
        throw new Error(`Selling price is unavailable for ${item.tinter.code}. Restart the API and refresh.`);
      }
      return {
        tinter_id: item.tinter.id,
        tinter_code: item.tinter.code,
        tinter_description: item.tinter.description,
        system_type: item.tinter.system_type,
        unit: item.tinter.unit,
        ltr: item.tinter.ltr,
        specific_gravity: item.tinter.specific_gravity,
        weight_g: weight,
        volume_l: volume,
        selling_price_per_liter: sellingPrice,
        estimated_cost: volume * sellingPrice,
      };
    }),
  });

  const share = async () => {
    if (totals.priceErrors.length) {
      setError(`Selling price is unavailable for: ${totals.priceErrors.join(', ')}. Restart the API before sharing.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await shareCustomMix(savedMix || withMix());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share this mix.');
    } finally {
      setBusy(false);
    }
  };

  const downloadPdf = async () => {
    if (!token || !mixId || !savedMix) {
      setError('Save this custom mix before generating its PDF.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await downloadCustomMixPdf(token, savedMix);
      setNotice('Custom mix PDF is ready.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate the PDF.');
    } finally {
      setBusy(false);
    }
  };

  const goHome = () => {
    if (saving) return;
    clearSelection();
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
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
              title="Custom Mix Builder"
              onBack={() => navigation.goBack()}
              onHome={goHome}
              homeDisabled={saving}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            {loading ? (
              <View style={styles.skeletonBlock}>
                <Skeleton style={styles.skeletonInput} />
                <Skeleton style={styles.skeletonIngredient} />
                <Skeleton style={styles.skeletonIngredient} />
                <Skeleton style={styles.skeletonSummary} />
              </View>
            ) : (
              <>
                <View style={styles.panel}>
                  <Text style={styles.label}>Mix name</Text>
                  <TextInput
                    value={name}
                    onChangeText={(value) => {
                      setName(value);
                      setSavedMix(null);
                    }}
                    placeholder="Custom mix"
                    placeholderTextColor={colors.placeholder}
                    style={styles.nameInput}
                    returnKeyType="done"
                  />
                </View>
                {!ingredients.length ? (
                  <Text style={styles.empty}>No ingredients selected. Go back to Search to select active tinters.</Text>
                ) : null}
                {ingredients.map(({ tinter, weightText }) => {
                  const weight = Number(weightText);
                  const valid = Number.isFinite(weight) && weight > 0;
                  const volume = valid ? weight / (tinter.specific_gravity * 1000) : 0;
                  const sellingPrice = tinter.selling_price_per_liter;
                  const priceAvailable =
                    typeof sellingPrice === 'number' && Number.isFinite(sellingPrice);
                  const cost = valid && priceAvailable ? volume * sellingPrice : null;
                  return (
                    <View key={tinter.id} style={styles.ingredient}>
                      <View style={styles.ingredientHead}>
                        <View style={styles.ingredientTitle}>
                          <View style={styles.codeRow}>
                            <Text style={styles.code}>{tinter.code}</Text>
                            {tinter.system_type ? (
                              <View style={styles.typeBadge}>
                                <Text style={styles.typeBadgeText}>{tinter.system_type}</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={styles.description}>{tinter.description}</Text>
                        </View>
                        <Pressable
                          onPress={() => removeIngredient(tinter.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${tinter.code}`}
                          hitSlop={8}
                        >
                          <Ionicons name="trash-outline" size={17} color={colors.error} />
                        </Pressable>
                      </View>
                      <Text style={styles.meta}>
                        {tinter.unit} · {formatNumber(tinter.ltr, 2)} L · S.Gr {formatNumber(tinter.specific_gravity, 4)}
                      </Text>
                      <Text style={styles.label}>Quantity (g)</Text>
                      <View style={styles.quantityControl}>
                        <Pressable
                          onPress={() => adjustWeight(tinter.id, -0.1)}
                          accessibilityRole="button"
                          accessibilityLabel={`Decrease ${tinter.code} quantity`}
                          style={styles.quantityButton}
                        >
                          <Text style={styles.quantityButtonText}>−</Text>
                        </Pressable>
                        <TextInput
                          value={weightText}
                          onChangeText={(value) => updateWeight(tinter.id, value)}
                          keyboardType="decimal-pad"
                          placeholder="Enter grams"
                          placeholderTextColor={colors.placeholder}
                          style={styles.weightInput}
                          accessibilityLabel={`${tinter.code} quantity in grams`}
                        />
                        <Pressable
                          onPress={() => adjustWeight(tinter.id, 0.1)}
                          accessibilityRole="button"
                          accessibilityLabel={`Increase ${tinter.code} quantity`}
                          style={styles.quantityButton}
                        >
                          <Text style={styles.quantityButtonText}>+</Text>
                        </Pressable>
                      </View>
                      <View style={styles.row}>
                        <Metric label="Volume" value={`${formatNumber(volume, 4)} L`} />
                        <Metric label="Est. amount" value={priceAvailable ? formatMoney(cost) : 'Unavailable'} />
                      </View>
                    </View>
                  );
                })}
                <View style={styles.totals}>
                  {totals.mixSystemType ? (
                    <Metric horizontal label="Paint system" value={`${totals.mixSystemType} System`} />
                  ) : null}
                  <Metric horizontal label="Total weight" value={`${formatNumber(totals.weight, 2)} g`} />
                  <Metric horizontal label="Total volume" value={`${formatNumber(totals.volume, 4)} L`} />
                  <Metric
                    horizontal
                    label="Estimated selling amount"
                    value={totals.priceErrors.length ? 'Unavailable' : formatMoney(totals.cost)}
                  />
                </View>
                <Pressable onPress={() => navigation.goBack()} style={styles.addMore} accessibilityRole="button">
                  <Text style={styles.addMoreText}>Add or edit selected ingredients in Search</Text>
                </Pressable>
                <PrimaryButton label={saving ? 'Saving…' : mixId ? 'Update Custom Mix' : 'Save Custom Mix'} onPress={save} loading={saving} />
                {mixId ? (
                  <SecondaryButton
                    label="View Personal Formula"
                    onPress={() => navigation.navigate('PersonalFormulaDetail', { mixId })}
                    disabled={busy || saving}
                  />
                ) : null}
                <SecondaryButton label="Download PDF" onPress={downloadPdf} disabled={busy || saving} />
                <SecondaryButton label="Share via WhatsApp" onPress={share} disabled={busy || saving || !ingredients.length} />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

function Metric({ label, value, horizontal = false }: { label: string; value: string; horizontal?: boolean }) {
  return (
    <View style={[styles.metric, horizontal && styles.metricHorizontal]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { gap: spacing.xs },
  error: { color: colors.error, ...typography.error },
  notice: { color: colors.brightGreen, ...typography.link },
  skeletonBlock: { gap: spacing.sm },
  skeletonInput: { height: 56, borderRadius: radii.md },
  skeletonIngredient: { height: 160, borderRadius: radii.md },
  skeletonSummary: { height: 76, borderRadius: radii.md },
  panel: {
    padding: spacing.sm,
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  label: { color: colors.silverMuted, ...typography.caption },
  nameInput: {
    minHeight: 34,
    color: colors.inputText,
    borderRadius: radii.sm,
    backgroundColor: colors.offWhite,
    paddingHorizontal: spacing.sm,
    ...typography.link,
  },
  ingredient: {
    padding: spacing.sm,
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  ingredientHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ingredientTitle: { flex: 1, gap: 2 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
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
  description: { color: colors.white, ...typography.link },
  meta: { color: colors.silver, ...typography.link },
  weightInput: {
    flex: 1,
    minHeight: 32,
    color: colors.inputText,
    borderRadius: radii.sm,
    backgroundColor: colors.offWhite,
    paddingHorizontal: spacing.xs,
    textAlign: 'center',
    ...typography.body,
  },
  quantityControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  quantityButton: {
    width: 28,
    height: 28,
    borderRadius: radii.sm,
    backgroundColor: colors.brightGreenSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.brightGreen,
  },
  quantityButtonText: {
    color: colors.brightGreen,
    fontSize: 20,
    lineHeight: 22,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  metric: { flex: 1, gap: 2 },
  metricHorizontal: {
    flex: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricValue: { color: colors.white, ...typography.link },
  totals: {
    padding: spacing.sm,
    gap: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surfaceRaised,
  },
  addMore: { alignItems: 'center', paddingVertical: spacing.sm },
  addMoreText: { color: colors.brightGreen, ...typography.link, textAlign: 'center' },
  empty: { color: colors.silverMuted, ...typography.subtitle },
});
