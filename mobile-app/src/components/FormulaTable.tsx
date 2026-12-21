import { StyleSheet, Text, View } from 'react-native';

import { strings } from '../constants/strings';
import { colors, radii, spacing, typography } from '../theme';
import type { FormulaLine } from '../types/catalog';
import { formatMoney, formatNumber } from '../utils/format';

type FormulaTableProps = {
  lines: FormulaLine[];
};

export function FormulaTable({ lines }: FormulaTableProps) {
  return (
    <View style={styles.list}>
      {lines.map((line, index) => (
        <View key={line.tinter_id} style={styles.card}>
          <View style={styles.heading}>
            <View style={styles.headingText}>
              <Text style={styles.code}>{line.tinter_code}</Text>
              <Text style={styles.name}>{line.tinter_name}</Text>
            </View>
            <Text style={styles.index}>{String(index + 1).padStart(2, '0')}</Text>
          </View>
          <View style={styles.grid}>
            <Value label="Unit / Ltr" value={`${line.unit || 'LTR'} · ${formatNumber(line.ltr, 2)} L`} />
            <Value label="Specific gravity" value={formatNumber(line.specific_gravity, 4)} />
            <Value label={strings.weightGrams} value={`${formatNumber(line.weight_g, 2)} g`} />
            <Value label={strings.volumeLiters} value={`${formatNumber(line.volume_l, 4)} L`} />
          </View>
          <View style={styles.costRow}>
            <Text style={styles.costLabel}>Estimated selling amount</Text>
            <Text style={styles.cost}>{formatMoney(line.selling_amount)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.valueBlock}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    width: '100%',
    gap: spacing.sm,
  },
  card: {
    width: '100%',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headingText: {
    flex: 1,
    gap: 2,
  },
  code: {
    color: colors.brightGreen,
    ...typography.caption,
  },
  name: {
    color: colors.white,
    ...typography.body,
    flexShrink: 1,
  },
  index: {
    color: colors.silverMuted,
    ...typography.caption,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  valueBlock: {
    width: '47%',
    gap: 2,
  },
  label: {
    color: colors.silverMuted,
    ...typography.link,
    fontSize: 12,
  },
  value: {
    color: colors.white,
    ...typography.link,
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.greenBorder,
    paddingTop: spacing.sm,
  },
  costLabel: {
    color: colors.silver,
    ...typography.link,
  },
  cost: {
    color: colors.brightGreen,
    ...typography.link,
  },
});
