import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addFavoriteRequest, customerFormulaRequest, removeFavoriteRequest } from '../api/catalogApi';
import { PrimaryButton, ScreenBackground, SecondaryButton, Skeleton, WorkspaceHeader } from '../components';
import { useAuth } from '../context/AuthContext';
import { useTinterSelection } from '../context/TinterSelectionContext';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';
import type { CustomerFormula } from '../types/catalog';
import { formatMoney, formatNumber } from '../utils/format';
import { downloadFormulaPdf, shareFormula } from '../utils/formulaFiles';
import { scaleFormula } from '../utils/formulaMath';
import { strings } from '../constants/strings';

type ReadyNav = NativeStackNavigationProp<RootStackParamList, 'FormulaReady'>;
type ReadyRoute = RouteProp<RootStackParamList, 'FormulaReady'>;

export function FormulaReadyScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<ReadyNav>();
  const route = useRoute<ReadyRoute>();
  const { workspaceWidth } = useResponsive();
  const { token } = useAuth();
  const { clearSelection } = useTinterSelection();
  const [base, setBase] = useState<CustomerFormula | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    customerFormulaRequest(token, route.params.formulaId)
      .then((formula) => {
        if (!cancelled) setBase(formula);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load formula.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [route.params.formulaId, token]);

  const formula = base ? scaleFormula(base, route.params.targetVolume) : null;

  const toggleFavorite = async () => {
    if (!token || !formula) return;
    setBusy(true);
    setError('');
    try {
      const result = formula.is_favorite
        ? await removeFavoriteRequest(token, formula.id)
        : await addFavoriteRequest(token, formula.id);
      setBase((current) => current ? { ...current, is_favorite: result.is_favorite } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save formula.');
    } finally {
      setBusy(false);
    }
  };

  const act = async (type: 'pdf' | 'share') => {
    if (!token || !formula) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (type === 'pdf') {
        await downloadFormulaPdf(token, formula);
        setNotice(strings.pdfDownloaded);
      } else {
        await shareFormula(token, formula);
        setNotice(strings.shareReady);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to share formula.');
    } finally {
      setBusy(false);
    }
  };

  const goHome = () => {
    if (busy) return;
    clearSelection();
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
    });
  };

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: Math.max(insets.top, spacing.md) + spacing.sm }]}>
        <View style={[styles.content, { width: workspaceWidth }]}>
          <WorkspaceHeader
            title="Formula Ready"
            onBack={() => navigation.goBack()}
            onHome={goHome}
            homeDisabled={busy}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
          {formula ? (
            <>
              <View style={styles.check}>
                <Text style={styles.checkMark}>✓</Text>
              </View>
              <Text style={styles.title}>Formula Ready!</Text>
              <Text style={styles.brand}>{formula.car_brand} · v{formula.version}</Text>
              <Text style={styles.name}>{formula.color_name} · {formula.color_code}</Text>
              <View style={styles.summary}>
                <Text style={styles.summaryText}>Target volume: {formatNumber(formula.target_volume, 3)} L</Text>
                <Text style={styles.summaryText}>Total weight: {formatNumber(formula.total_weight, 2)} g</Text>
                <Text style={styles.summaryText}>Sale price: {formatMoney(formula.costing?.selling_price)}</Text>
              </View>
              <PrimaryButton label="Share via WhatsApp" compact onPress={() => act('share')} loading={busy} />
              <SecondaryButton label="Download PDF" compact onPress={() => act('pdf')} disabled={busy} />
              <SecondaryButton
                label={formula.is_favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                compact
                onPress={toggleFavorite}
                disabled={busy}
              />
              <SecondaryButton label="View Saved Formulas" compact onPress={() => navigation.navigate('Favorites')} />
              <SecondaryButton
                label="Search Another Shade"
                compact
                onPress={() => navigation.navigate('MainTabs', { screen: 'Search' })}
              />
            </>
          ) : loading ? (
            <View style={styles.skeletonBlock}>
              <Skeleton style={styles.skeletonIcon} />
              <Skeleton style={styles.skeletonTitle} />
              <Skeleton style={styles.skeletonMeta} />
              <Skeleton style={styles.skeletonName} />
              <Skeleton style={styles.skeletonSummary} />
              <Skeleton style={styles.skeletonAction} />
              <Skeleton style={styles.skeletonAction} />
              <Skeleton style={styles.skeletonAction} />
              <Skeleton style={styles.skeletonAction} />
              <Skeleton style={styles.skeletonAction} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, alignItems: 'center', paddingBottom: spacing.xl },
  content: { gap: spacing.xs, alignItems: 'center' },
  check: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.brightGreen, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: colors.racingGreen, fontSize: 34, fontWeight: '700' },
  title: { color: colors.white, ...typography.title, fontSize: 20 },
  brand: { color: colors.brightGreen, ...typography.caption },
  name: { color: colors.silver, ...typography.subtitle },
  summary: { width: '100%', padding: spacing.sm, borderRadius: radii.md, borderWidth: 1, borderColor: colors.greenBorder, backgroundColor: colors.surface, gap: spacing.xs },
  summaryText: { color: colors.white, ...typography.link },
  error: { color: colors.error, ...typography.error },
  notice: { color: colors.brightGreen, ...typography.link },
  skeletonBlock: { width: '100%', alignItems: 'center', gap: spacing.sm },
  skeletonIcon: { width: 56, height: 56, borderRadius: 28 },
  skeletonTitle: { width: '55%', height: 24, borderRadius: radii.sm },
  skeletonMeta: { width: '36%', height: 14, borderRadius: radii.sm },
  skeletonName: { width: '62%', height: 18, borderRadius: radii.sm },
  skeletonSummary: { width: '100%', height: 76, borderRadius: radii.md },
  skeletonAction: { width: '100%', height: 42, borderRadius: radii.md },
});
