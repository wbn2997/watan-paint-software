import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';
import type { FormulaLine } from '../types/catalog';
import { formatNumber } from '../utils/format';

type FormulaTableProps = {
  lines: FormulaLine[];
};

export function FormulaTable({ lines }: FormulaTableProps) {
  return (
    <View style={styles.tableCard}>
      <View style={styles.headerRow}>
        <Text style={[styles.headerText, styles.colCode]} numberOfLines={1}>
          Code
        </Text>
        <Text style={[styles.headerText, styles.colName]} numberOfLines={1}>
          Tinter Name
        </Text>
        <Text style={[styles.headerText, styles.colQty, styles.alignRight]} numberOfLines={1}>
          Qty (g)
        </Text>
        <Text style={[styles.headerText, styles.colPrice, styles.alignRight]} numberOfLines={1}>
          Price
        </Text>
      </View>

      {lines.map((line, index) => (
        <View
          key={line.tinter_id}
          style={[
            styles.row,
            index % 2 === 1 && styles.rowAlt,
            index === lines.length - 1 && styles.lastRow,
          ]}
        >
          <Text style={[styles.codeText, styles.colCode]} numberOfLines={1}>
            {line.tinter_code}
          </Text>
          <Text style={[styles.nameText, styles.colName]} numberOfLines={1} ellipsizeMode="tail">
            {line.tinter_name}
          </Text>
          <Text style={[styles.qtyText, styles.colQty, styles.alignRight]} numberOfLines={1}>
            {formatNumber(line.weight_g, 2)} g
          </Text>
          <Text style={[styles.priceText, styles.colPrice, styles.alignRight]} numberOfLines={1}>
            {typeof line.selling_amount === 'number' && Number.isFinite(line.selling_amount)
              ? formatNumber(line.selling_amount, 2)
              : '—'}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tableCard: {
    width: '100%',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    backgroundColor: colors.surfaceRaised,
    borderBottomWidth: 1,
    borderBottomColor: colors.greenBorder,
  },
  headerText: {
    color: colors.silverMuted,
    fontSize: 11,
    fontWeight: '700',
    fontFamily: typography.caption.fontFamily,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.greenBorder,
  },
  rowAlt: {
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  lastRow: {
    borderBottomWidth: 0,
  },
  colCode: {
    flex: 0.85,
    minWidth: 46,
  },
  colName: {
    flex: 2.35,
    minWidth: 0,
  },
  colQty: {
    flex: 0.95,
    minWidth: 58,
  },
  colPrice: {
    flex: 0.85,
    minWidth: 52,
  },
  alignRight: {
    textAlign: 'right',
  },
  codeText: {
    color: colors.brightGreen,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: typography.caption.fontFamily,
  },
  nameText: {
    color: colors.white,
    fontSize: 12.5,
    fontFamily: typography.body.fontFamily,
  },
  qtyText: {
    color: colors.white,
    fontSize: 12,
    fontFamily: typography.link.fontFamily,
  },
  priceText: {
    color: colors.brightGreen,
    fontSize: 12,
    fontWeight: '700',
    fontFamily: typography.link.fontFamily,
  },
});
