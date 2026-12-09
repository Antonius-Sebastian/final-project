export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value);
}

export function formatChange(value: number | null): string {
  if (value === null) {
    return "n/a";
  }
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

export function formatPercent(value: number | null): string {
  if (value === null) {
    return "n/a";
  }
  return `${value.toFixed(1)}%`;
}

export function formatSharpe(value: number | null): string {
  if (value === null) {
    return "n/a";
  }
  return value.toFixed(2);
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
