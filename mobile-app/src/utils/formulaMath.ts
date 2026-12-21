import type { CustomerFormula, FormulaLine } from '../types/catalog';

const VOLUME_MIN = 0.1;
const VOLUME_MAX = 100;

export function clampVolume(value: number): number {
  return Math.min(VOLUME_MAX, Math.max(VOLUME_MIN, value));
}

export function roundVolume(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function lineVolumeL(weightG: number, specificGravity: number): number {
  return weightG / (specificGravity * 1000);
}

export function scaleFormula(formula: CustomerFormula, targetVolume: number): CustomerFormula {
  const originalVolume = formula.original_volume || formula.total_volume;
  if (originalVolume <= 0) {
    return formula;
  }
  const volume = clampVolume(targetVolume);
  const factor = volume / originalVolume;
  let totalWeight = 0;
  let totalVolume = 0;
  let sellingPrice = 0;

  const lines: FormulaLine[] = formula.lines.map((line) => {
    const weight = line.weight_g * factor;
    const volumeL = lineVolumeL(weight, line.specific_gravity);
    const lineSelling = volumeL * (line.selling_rate || line.price || 0);
    totalWeight += weight;
    totalVolume += volumeL;
    sellingPrice += lineSelling;
    return {
      ...line,
      weight_g: Math.round(weight * 10000) / 10000,
      volume_l: roundVolume(volumeL),
      purchase_cost: null,
      selling_amount: roundMoney(lineSelling),
    };
  });

  return {
    ...formula,
    lines,
    total_weight: Math.round(totalWeight * 10000) / 10000,
    total_volume: roundVolume(totalVolume),
    target_volume: roundVolume(volume),
    costing: {
      purchase_cost: null,
      selling_price: roundMoney(sellingPrice),
      profit: null,
      profit_margin: null,
    },
  };
}

export function formulaShareText(formula: CustomerFormula): string {
  const lines = formula.lines
    .map(
      (line) =>
        `${line.tinter_code} ${line.tinter_name}: ${line.weight_g.toFixed(2)} g / ${line.volume_l.toFixed(4)} L`,
    )
    .join('\n');
  return [
    'WATAN Auto Refinish Paint',
    `${formula.car_brand} ${formula.color_name} (${formula.color_code})`,
    `Version: ${formula.version} · ${formula.version_date}`,
    `Target volume: ${formula.target_volume.toFixed(3)} L`,
    `Total weight: ${formula.total_weight.toFixed(2)} g`,
    '',
    lines,
    '',
    `Sale price: Rs ${(formula.costing?.selling_price ?? 0).toFixed(2)}`,
  ].join('\n');
}
