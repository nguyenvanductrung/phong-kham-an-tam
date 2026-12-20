export const eventThemeOptions = [
  { value: "default", label: "Mặc định" },
  { value: "christmas", label: "Noel" },
  { value: "new-year", label: "Tết Dương lịch" },
  { value: "tet", label: "Tết Nguyên đán" },
] as const;

export type EventTheme = (typeof eventThemeOptions)[number]["value"];

export function isEventTheme(value: unknown): value is EventTheme {
  return eventThemeOptions.some(option => option.value === value);
}

// Local calendar dates, independent of the computer's configured time zone.
const dayMs = 86_400_000;
const vietnamOffset = 7 * 3_600_000;
const leadDays = 15;
const returnAfterDays = 15;

// Vietnamese lunar New Year (MMDD). Extend with https://amlichvn.net/ngay-le/tet-nguyen-dan/
// The Chinese calendar differs in some years, including 2030.
const tetDates: Partial<Record<number, number>> = {
  2025: 129, 2026: 217, 2027: 206, 2028: 126, 2029: 213,
  2030: 202, 2031: 123, 2032: 211, 2033: 131, 2034: 219,
  2035: 208, 2036: 128, 2037: 215, 2038: 204, 2039: 124,
  2040: 212, 2041: 201, 2042: 122, 2043: 210, 2044: 130, 2045: 217,
};

export function scheduledTheme(now = Date.now()): EventTheme {
  const local = new Date(now + vietnamOffset);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth() + 1;
  const day = local.getUTCDate();
  const tet = tetDates[year];
  if (tet && month <= 3) {
    const offset = (Date.UTC(year, month - 1, day) -
      Date.UTC(year, Math.floor(tet / 100) - 1, tet % 100)) / dayMs;
    if (offset >= -leadDays && offset < returnAfterDays) return "tet";
  }
  // The next celebration takes priority once Christmas Day is over.
  if (month === 12 && day > 25) return "new-year";
  if (month === 12 && day >= 25 - leadDays) return "christmas";
  if (month === 1 && day <= returnAfterDays) return "new-year";
  return "default";
}

export function untilVietnamMidnight(now = Date.now()): number {
  return dayMs - ((now + vietnamOffset) % dayMs);
}

export function isTetDay(local: Date): boolean {
  return tetDates[local.getUTCFullYear()] === (local.getUTCMonth()+1)*100 + local.getUTCDate();
}
