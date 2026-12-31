import { SAMPLE_DEALERS } from "../data/dealers";
import { SAMPLE_INCENTIVES } from "../data/incentives";
import type {
  Dealer,
  Feature,
  Incentive,
  InventoryProvider,
  InventoryQuery,
  VehicleListing,
} from "../types";
import { sampleInventoryProvider } from "./sample";

/**
 * MarketCheck Inventory Search adapter.
 * Docs: https://docs.marketcheck.com/docs/api/cars/inventory/inventory-search
 *
 * This is a real client, not a mock. It stays idle until MARKETCHECK_API_KEY is set.
 * If the live call fails, callers should fall back to the sample provider.
 */

const MARKETCHECK_SEARCH = "https://api.marketcheck.com/v2/search/car/active";

interface MarketCheckListing {
  id?: string;
  vin?: string;
  heading?: string;
  price?: number;
  miles?: number;
  msrp?: number;
  dom?: number;
  vdp_url?: string;
  exterior_color?: string;
  inventory_type?: string;
  build?: {
    year?: number;
    make?: string;
    model?: string;
    trim?: string;
    body_type?: string;
    drivetrain?: string;
    fuel_type?: string;
  };
  dealer?: {
    id?: number;
    name?: string;
    city?: string;
    state?: string;
    zip?: string;
    phone?: string;
    website?: string;
  };
}

function mapBody(body?: string): VehicleListing["bodyStyle"] {
  const value = (body ?? "").toLowerCase();
  if (value.includes("pickup") || value.includes("truck")) return "truck";
  if (value.includes("minivan") || value.includes("van")) return "minivan";
  if (value.includes("hatch")) return "hatchback";
  if (value.includes("coupe")) return "coupe";
  if (value.includes("wagon")) return "wagon";
  if (value.includes("sedan")) return "sedan";
  return "suv";
}

function mapFuel(fuel?: string): VehicleListing["fuel"] {
  const value = (fuel ?? "").toLowerCase();
  if (value.includes("electric")) return "ev";
  if (value.includes("plug")) return "phev";
  if (value.includes("hybrid")) return "hybrid";
  if (value.includes("diesel")) return "diesel";
  return "gas";
}

function mapDrive(drive?: string): VehicleListing["drivetrain"] {
  const value = (drive ?? "").toLowerCase();
  if (value.includes("awd") || value.includes("all")) return "awd";
  if (value.includes("4wd") || value.includes("four")) return "4wd";
  if (value.includes("rwd") || value.includes("rear")) return "rwd";
  return "fwd";
}

function mapCondition(inventoryType?: string): VehicleListing["condition"] {
  const value = (inventoryType ?? "").toLowerCase();
  if (value.includes("new")) return "new";
  if (value.includes("certified") || value.includes("cpo")) return "cpo";
  return "used";
}

function inferFeatures(listing: MarketCheckListing): Feature[] {
  const features: Feature[] = ["backup_camera"];
  const drive = mapDrive(listing.build?.drivetrain);
  if (drive === "awd" || drive === "4wd") features.push("awd");
  const fuel = mapFuel(listing.build?.fuel_type);
  if (fuel === "hybrid" || fuel === "phev") features.push("hybrid");
  if (fuel === "ev") features.push("ev");
  return features;
}

function toListing(raw: MarketCheckListing, index: number): VehicleListing | null {
  const year = raw.build?.year;
  const make = raw.build?.make;
  const model = raw.build?.model;
  if (!year || !make || !model || !raw.price) return null;
  const dealerId = raw.dealer?.id ? `mc_${raw.dealer.id}` : `mc_unknown_${index}`;
  return {
    id: raw.id ?? raw.vin ?? `mc_${index}`,
    vin: raw.vin ?? "UNKNOWN",
    year,
    make,
    model,
    trim: raw.build?.trim ?? "",
    bodyStyle: mapBody(raw.build?.body_type),
    condition: mapCondition(raw.inventory_type),
    miles: raw.miles ?? 0,
    fuel: mapFuel(raw.build?.fuel_type),
    drivetrain: mapDrive(raw.build?.drivetrain),
    features: inferFeatures(raw),
    exteriorColor: raw.exterior_color ?? "Unknown",
    msrp: raw.msrp ?? null,
    askingPrice: raw.price,
    daysOnMarket: raw.dom ?? 0,
    dealerId,
    stockNumber: raw.vin?.slice(-6) ?? `MC${index}`,
  };
}

export function createMarketCheckProvider(apiKey: string): InventoryProvider {
  const dealers = new Map<string, Dealer>();

  return {
    id: "marketcheck",
    label: "MarketCheck live inventory",
    async search(query: InventoryQuery) {
      const params = new URLSearchParams({
        api_key: apiKey,
        rows: String(Math.min(query.limit ?? 25, 50)),
        start: "0",
      });
      if (query.make) params.set("make", query.make);
      if (query.model) params.set("model", query.model);
      if (query.zip) params.set("zip", query.zip);
      if (query.radiusMiles) params.set("radius", String(query.radiusMiles));
      if (query.maxPrice) params.set("price_range", `0-${Math.round(query.maxPrice)}`);
      if (query.condition === "new") params.set("car_type", "new");
      if (query.condition === "used" || query.condition === "cpo") params.set("car_type", "used");
      // new_or_cpo is filtered after the search; MarketCheck has no combined flag.
      if (query.bodyStyle && query.bodyStyle !== "any") params.set("body_type", query.bodyStyle);

      const response = await fetch(`${MARKETCHECK_SEARCH}?${params.toString()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(`MarketCheck search failed (${response.status})`);
      }
      const data = (await response.json()) as { listings?: MarketCheckListing[] };
      const listings: VehicleListing[] = [];
      for (const [index, raw] of (data.listings ?? []).entries()) {
        const mapped = toListing(raw, index);
        if (!mapped) continue;
        listings.push(mapped);
        if (raw.dealer) {
          dealers.set(mapped.dealerId, {
            id: mapped.dealerId,
            name: raw.dealer.name ?? "Unknown dealer",
            city: raw.dealer.city ?? "",
            state: raw.dealer.state ?? "",
            zip: raw.dealer.zip ?? "",
            docFee: 199,
            phone: raw.dealer.phone ?? "",
            email: "",
            website: raw.dealer.website ?? "",
          });
        }
      }
      return listings;
    },
    async getById(id: string) {
      const rows = await this.search({ limit: 50 });
      return rows.find((row) => row.id === id) ?? null;
    },
    async listDealers() {
      return dealers.size ? [...dealers.values()] : SAMPLE_DEALERS;
    },
    async listIncentives(): Promise<Incentive[]> {
      // MarketCheck search does not replace OEM incentive data. Keep the sample book.
      return SAMPLE_INCENTIVES;
    },
  };
}

export async function searchWithFallback(
  primary: InventoryProvider,
  query: InventoryQuery,
): Promise<{ listings: VehicleListing[]; source: string }> {
  try {
    const listings = await primary.search(query);
    if (listings.length) return { listings, source: primary.id };
  } catch {
    // Fall through to sample data so a missing or failing feed never bricks the demo.
  }
  const listings = await sampleInventoryProvider.search(query);
  return { listings, source: "sample" };
}
