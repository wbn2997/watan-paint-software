import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';
import type { CustomerCustomMix } from '../types/catalog';
import { formatMoney, formatNumber } from '../utils/format';

type PersonalFormulaCardProps = {
  formula: CustomerCustomMix;
  onPress?: () => void;
  mode?: 'summary' | 'manage';
  onEdit?: () => void;
  onDelete?: () => void;
  disabled?: boolean;
};

export function PersonalFormulaCard({
  formula,
  onPress,
  mode = 'summary',
  onEdit,
  onDelete,
  disabled = false,
}: PersonalFormulaCardProps) {
  const ingredientCount = formula.lines.length;
  const ingredientLabel = `${ingredientCount} ${ingredientCount === 1 ? 'ingredient' : 'ingredients'}`;
  const isManage = mode === 'manage';

  const cardBody = (
    <>
      <View style={styles.topRow}>
        <View style={styles.iconWrap}>
          <Ionicons name="flask-outline" size={18} color={colors.brightGreen} />
        </View>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <Text style={styles.name} numberOfLines={1}>
              {formula.name}
            </Text>
            {formula.system_type ? (
              <View style={styles.typeBadge}>
                <Text style={styles.typeBadgeText}>{formula.system_type}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.ingredients}>{ingredientLabel}</Text>
        </View>
        {isManage ? (
          <View style={styles.actionIcons}>
            {onEdit ? (
              <Pressable
                onPress={onEdit}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${formula.name}`}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.iconActionBtn,
                  styles.editIconBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="create-outline" size={18} color={colors.brightGreen} />
              </Pressable>
            ) : null}
            {onDelete ? (
              <Pressable
                onPress={onDelete}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${formula.name}`}
                hitSlop={6}
                style={({ pressed }) => [
                  styles.iconActionBtn,
                  styles.deleteIconBtn,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.viewPill}>
            <Text style={styles.viewText}>View</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.brightGreen} />
          </View>
        )}
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Weight</Text>
          <Text style={styles.metricValue}>{formatNumber(formula.total_weight, 2)} g</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Volume</Text>
          <Text style={styles.metricValue}>{formatNumber(formula.total_volume, 4)} L</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metric}>
          <Text style={styles.metricLabel}>Est. Amount</Text>
          <Text style={styles.metricAmount}>{formatMoney(formula.estimated_cost)}</Text>
        </View>
      </View>
    </>
  );

  if (isManage || !onPress) {
    return <View style={styles.card}>{cardBody}</View>;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View personal formula ${formula.name}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {cardBody}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    padding: spacing.sm,
    gap: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.greenBorder,
  },
  pressed: {
    backgroundColor: colors.brightGreenSoft,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.brightGreenSoft,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  name: {
    flexShrink: 1,
    color: colors.white,
    ...typography.body,
    fontWeight: '600',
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
  ingredients: {
    color: colors.silverMuted,
    ...typography.caption,
  },
  viewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.brightGreenSoft,
  },
  viewText: {
    color: colors.brightGreen,
    ...typography.link,
  },
  actionIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  iconActionBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  editIconBtn: {
    backgroundColor: colors.brightGreenSoft,
    borderColor: colors.greenBorder,
  },
  deleteIconBtn: {
    backgroundColor: 'rgba(255, 107, 107, 0.1)',
    borderColor: 'rgba(255, 107, 107, 0.35)',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.greenBorder,
  },
  metric: {
    flex: 1,
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.greenBorder,
    marginHorizontal: spacing.xs,
  },
  metricLabel: {
    color: colors.silverMuted,
    ...typography.caption,
  },
  metricValue: {
    color: colors.white,
    ...typography.link,
  },
  metricAmount: {
    color: colors.brightGreen,
    ...typography.link,
  },
});
