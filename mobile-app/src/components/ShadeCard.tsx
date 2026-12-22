import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';
import type { ShadeSummary } from '../types/catalog';
import { formatNumber } from '../utils/format';

type ShadeCardProps = {
  shade: ShadeSummary;
  onPress: () => void;
};

export function ShadeCard({ shade, onPress }: ShadeCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${shade.car_brand} ${shade.color_name}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.swatch, { backgroundColor: shade.color_hex || colors.brightGreen }]} />
      <View style={styles.body}>
        <Text style={styles.title}>
          {shade.color_code} - {shade.car_brand}
        </Text>
        <Text style={styles.colorName}>{shade.color_name}</Text>
        <Text style={styles.meta}>
          v{shade.version} · {formatNumber(shade.total_volume, 3)} L
        </Text>
      </View>
      {shade.is_favorite ? <Ionicons name="heart" size={18} color={colors.brightGreen} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  pressed: {
    backgroundColor: colors.brightGreenSoft,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.white,
    ...typography.body,
    fontWeight: '600',
  },
  colorName: {
    color: colors.silver,
    ...typography.subtitle,
  },
  meta: {
    color: colors.silver,
    fontSize: 13,
    fontFamily: typography.subtitle.fontFamily,
  },
});
