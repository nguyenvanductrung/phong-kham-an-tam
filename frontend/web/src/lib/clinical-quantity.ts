/** Parse quantities stored as NUMERIC(8,2), without floating point rounding checks. */
export function parseClinicalQuantity(input: string): number | null {
  const value = input.trim();
  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) return null;
  const quantity = Number(value);
  return quantity > 0 && quantity < 1_000_000 ? quantity : null;
}
