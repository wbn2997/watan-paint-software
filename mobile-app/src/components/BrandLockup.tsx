import { Image, StyleSheet, Text, View } from 'react-native';

import { images } from '../assets/images';
import { useResponsive } from '../hooks/useResponsive';
import { colors, spacing, typography } from '../theme';

type BrandLockupProps = {
  compact?: boolean;
  dense?: boolean;
};

export function BrandLockup({ compact = false, dense = false }: BrandLockupProps) {
  const { width } = useResponsive();
  const arabicWidth = Math.min(
    dense ? 110 : compact ? 132 : 156,
    width * (dense ? 0.34 : compact ? 0.40 : 0.46),
  );
  const wordmarkWidth = arabicWidth * 0.76;

  return (
    <View style={styles.wrap}>
      <Image
        source={images.logoArabic}
        style={{ width: arabicWidth, height: arabicWidth * 0.56 }}
        resizeMode="contain"
        accessibilityLabel="WATAN Arabic logo"
      />
      <Image
        source={images.wordmark}
        style={[
          styles.wordmark,
          dense && styles.wordmarkDense,
          { width: wordmarkWidth, height: wordmarkWidth * 0.15 },
        ]}
        resizeMode="contain"
        accessibilityLabel="WATAN"
      />
      <Text style={[styles.tagline, dense && styles.taglineDense]}>
        <Text style={styles.taglineAccent}>AUTO </Text>
        REFINISH PAINT
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  wordmark: {
    marginTop: spacing.xxs,
  },
  wordmarkDense: {
    marginTop: spacing.xxs,
  },
  tagline: {
    marginTop: spacing.xxs,
    color: colors.white,
    ...typography.tagline,
  },
  taglineDense: {
    fontSize: 8,
    letterSpacing: 0.8,
  },
  taglineAccent: {
    color: colors.white,
  },
});
