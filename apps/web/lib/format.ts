export function numberLocale(language: string): string {
  if (language === "id") {
    return "id-ID";
  }
  if (language === "ms") {
    return "ms-MY";
  }
  return "en-US";
}

export function formatUsd(value: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export function formatChange(value: number | null, locale = "en-US"): string {
  if (value === null) {
    return "n/a";
  }
  const body = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
  }).format(value);
  return `${body}%`;
}

export function formatCount(value: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

export function formatPercent(value: number | null, locale = "en-US"): string {
  if (value === null) {
    return "n/a";
  }
  const body = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  return `${body}%`;
}

export function formatSharpe(value: number | null, locale = "en-US"): string {
  if (value === null) {
    return "n/a";
  }
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatQuantity(value: number, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: value >= 1 ? 4 : 6,
  }).format(value);
}

export function turnRoleTone(role: string): "bullish" | "bearish" | "neutral" {
  const key = role.toLowerCase();
  if (key.includes("bull")) {
    return "bullish";
  }
  if (key.includes("bear")) {
    return "bearish";
  }
  return "neutral";
}
