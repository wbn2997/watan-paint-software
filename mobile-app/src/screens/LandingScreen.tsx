import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLockup, PrimaryButton, ScreenBackground } from '../components';
import { useResponsive } from '../hooks/useResponsive';
import type { RootStackParamList } from '../navigation/types';
import { colors, radii, spacing, typography } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Landing'>;

const FEATURES = [
  { icon: 'search-outline' as const, label: 'Search Shades' },
  { icon: 'flask-outline' as const, label: 'Mix & Calculate' },
  { icon: 'share-social-outline' as const, label: 'Save & Share' },
];

export function LandingScreen({ navigation }: Props) {
  const { isCompact, isShort, contentWidth } = useResponsive();
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 520,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(rise, {
        toValue: 0,
        duration: 520,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [fade, rise]);

  return (
    <ScreenBackground variant="hero">
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <Animated.View
          style={[
            styles.content,
            {
              width: contentWidth,
              opacity: fade,
              transform: [{ translateY: rise }],
            },
          ]}
        >
          <View style={styles.top}>
            <BrandLockup compact dense />
            <View style={styles.language}>
              <Ionicons name="globe-outline" size={14} color={colors.white} />
              <Text style={styles.languageLabel}>EN</Text>
              <Ionicons name="chevron-down" size={12} color={colors.white} />
            </View>
          </View>
          <View style={styles.copy}>
            <Text style={[styles.title, isCompact && styles.titleCompact]}>
              Your Automotive Paint Formulation Partner
            </Text>
            <Text style={styles.message}>
              Find the right shade, mix precise formulas, calculate quantities and get workshop-ready results.
            </Text>
          </View>
          <View style={styles.features}>
            {FEATURES.map((feature) => (
              <View key={feature.label} style={[styles.feature, isShort && styles.featureShort]}>
                <Ionicons name={feature.icon} size={22} color={colors.brightGreen} />
                <Text style={styles.featureLabel}>{feature.label}</Text>
              </View>
            ))}
          </View>
          <View style={styles.dots}>
            <View style={[styles.dot, styles.dotActive]} />
            <View style={styles.dot} />
            <View style={styles.dot} />
          </View>
          <View style={styles.spacer} />
          <PrimaryButton label="Get Started  →" compact onPress={() => navigation.navigate('Login')} />
        </Animated.View>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    alignItems: 'center',
  },
  content: {
    flex: 1,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    justifyContent: 'space-between',
  },
  top: {
    alignItems: 'center',
  },
  language: {
    position: 'absolute',
    top: spacing.xs,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  languageLabel: {
    color: colors.white,
    ...typography.caption,
  },
  copy: {
    alignItems: 'flex-start',
    paddingHorizontal: spacing.xs,
  },
  title: {
    color: colors.white,
    textShadowColor: 'rgba(4, 21, 10, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
    ...typography.title,
  },
  titleCompact: {
    fontSize: 20,
  },
  message: {
    marginTop: spacing.xs,
    color: colors.silver,
    textShadowColor: 'rgba(4, 21, 10, 0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
    ...typography.subtitle,
  },
  features: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  feature: {
    flex: 1,
    minHeight: 62,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.xxs,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
  },
  featureShort: {
    minHeight: 58,
  },
  featureLabel: {
    color: colors.white,
    textAlign: 'center',
    ...typography.caption,
    fontSize: 10,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  dotActive: {
    width: 20,
    backgroundColor: colors.brightGreen,
  },
  spacer: {
    minHeight: spacing.xs,
  },
});
