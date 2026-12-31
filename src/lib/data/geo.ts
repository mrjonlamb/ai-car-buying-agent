/** Approximate ZIP3 → state map for the sample market. Not a geocoder. */
const ZIP3_STATE: Record<string, string> = {
  "010": "MA", "021": "MA", "100": "NY", "112": "NY", "191": "PA", "200": "DC",
  "303": "GA", "331": "FL", "336": "FL", "372": "TN", "381": "TN", "402": "KY",
  "432": "OH", "441": "OH", "462": "IN", "482": "MI", "532": "WI", "554": "MN",
  "606": "IL", "631": "MO", "641": "MO", "701": "LA", "733": "TX", "750": "TX",
  "751": "TX", "752": "TX", "760": "TX", "761": "TX", "770": "TX", "774": "TX",
  "782": "TX", "786": "TX", "787": "TX", "800": "CO", "802": "CO", "850": "AZ",
  "852": "AZ", "891": "NV", "900": "CA", "902": "CA", "921": "CA", "941": "CA",
  "945": "CA", "972": "OR", "980": "WA", "981": "WA",
};

const ZIP_COORDS: Record<string, { lat: number; lon: number; state: string }> = {
  "78701": { lat: 30.271, lon: -97.743, state: "TX" },
  "78704": { lat: 30.243, lon: -97.765, state: "TX" },
  "78664": { lat: 30.508, lon: -97.679, state: "TX" },
  "78613": { lat: 30.505, lon: -97.82, state: "TX" },
  "78626": { lat: 30.633, lon: -97.678, state: "TX" },
  "75201": { lat: 32.787, lon: -96.799, state: "TX" },
  "77002": { lat: 29.758, lon: -95.367, state: "TX" },
  "80202": { lat: 39.753, lon: -104.996, state: "CO" },
  "33101": { lat: 25.779, lon: -80.197, state: "FL" },
  "30303": { lat: 33.753, lon: -84.39, state: "GA" },
  "60601": { lat: 41.886, lon: -87.623, state: "IL" },
  "10001": { lat: 40.75, lon: -73.997, state: "NY" },
  "90012": { lat: 34.061, lon: -118.24, state: "CA" },
  "98101": { lat: 47.61, lon: -122.334, state: "WA" },
};

export function stateFromZip(zip: string | null | undefined): string | null {
  if (!zip || !/^\d{5}$/.test(zip)) return null;
  if (ZIP_COORDS[zip]) return ZIP_COORDS[zip].state;
  return ZIP3_STATE[zip.slice(0, 3)] ?? null;
}

export function coordsFromZip(zip: string | null | undefined): { lat: number; lon: number } | null {
  if (!zip) return null;
  if (ZIP_COORDS[zip]) return ZIP_COORDS[zip];
  const state = stateFromZip(zip);
  if (state === "TX") return { lat: 30.27, lon: -97.74 };
  return null;
}

export function distanceMiles(
  fromZip: string | null | undefined,
  toZip: string | null | undefined,
): number | null {
  const a = coordsFromZip(fromZip);
  const b = coordsFromZip(toZip);
  if (!a || !b) return null;
  const toRad = (n: number) => (n * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return Math.round(3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

/** Combined sample tax rates used only for OTD estimates. */
export const SAMPLE_TAX_RATE: Record<string, number> = {
  TX: 0.0625,
  CO: 0.029,
  FL: 0.06,
  GA: 0.04,
  IL: 0.0625,
  NY: 0.04,
  CA: 0.0725,
  WA: 0.065,
  AZ: 0.056,
  DEFAULT: 0.06,
};

export function taxRateForState(state: string | null): number {
  if (!state) return SAMPLE_TAX_RATE.DEFAULT;
  return SAMPLE_TAX_RATE[state] ?? SAMPLE_TAX_RATE.DEFAULT;
}

export const TITLE_AND_REG: Record<string, number> = {
  TX: 195,
  CA: 285,
  NY: 220,
  DEFAULT: 210,
};

export function titleAndReg(state: string | null): number {
  if (!state) return TITLE_AND_REG.DEFAULT;
  return TITLE_AND_REG[state] ?? TITLE_AND_REG.DEFAULT;
}
