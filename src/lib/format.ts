export function money(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function miles(value: number): string {
  return `${new Intl.NumberFormat("en-US").format(value)} mi`;
}

export function vehicleLabel(year: number, make: string, model: string, trim: string): string {
  return `${year} ${make} ${model} ${trim}`.trim();
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}
