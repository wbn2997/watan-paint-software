export function formatNumber(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatMoney(value) {
  if (value === null || value === undefined) {
    return 'Restricted';
  }
  return `Rs ${formatNumber(value, 2)}`;
}

export function formatDate(value) {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export function lineVolume(weightG, specificGravity) {
  const weight = Number(weightG);
  const gravity = Number(specificGravity);
  if (!weight || !gravity) {
    return 0;
  }
  return weight / (gravity * 1000);
}
