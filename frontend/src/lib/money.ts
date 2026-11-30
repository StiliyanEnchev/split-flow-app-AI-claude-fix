/** 12.5, "EUR" -> "€12.50" (formatted for the person's own browser language). */
export function formatMoney(value: number | string, currency = "EUR"): string {
  const n = Number(value);
  const safe = Number.isFinite(n) ? n : 0;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(safe);
  } catch {
    return `${safe.toFixed(2)} ${currency}`;
  }
}
