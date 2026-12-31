import { SAMPLE_DEALERS } from "../data/dealers";
import { SAMPLE_INCENTIVES } from "../data/incentives";
import { SAMPLE_INVENTORY } from "../data/inventory";
import { distanceMiles } from "../data/geo";
import type { Dealer, Incentive, InventoryProvider, InventoryQuery, VehicleListing } from "../types";

function matches(listing: VehicleListing, query: InventoryQuery): boolean {
  if (query.make && listing.make.toLowerCase() !== query.make.toLowerCase()) return false;
  if (query.model && listing.model.toLowerCase() !== query.model.toLowerCase()) return false;
  if (query.condition && query.condition !== "any") {
    if (query.condition === "used" && (listing.condition === "used" || listing.condition === "cpo")) {
      // used shoppers can see certified units
    } else if (query.condition === "new_or_cpo" && (listing.condition === "new" || listing.condition === "cpo")) {
      // new or certified
    } else if (listing.condition !== query.condition) {
      return false;
    }
  }
  if (query.bodyStyle && query.bodyStyle !== "any" && listing.bodyStyle !== query.bodyStyle) return false;
  if (query.maxPrice && listing.askingPrice > query.maxPrice) return false;
  if (query.zip && query.radiusMiles) {
    const dealer = SAMPLE_DEALERS.find((d) => d.id === listing.dealerId);
    const dist = dealer ? distanceMiles(query.zip, dealer.zip) : null;
    if (dist != null && dist > query.radiusMiles) return false;
  }
  return true;
}

export const sampleInventoryProvider: InventoryProvider = {
  id: "sample",
  label: "Sample inventory (no paid data key)",
  async search(query) {
    const rows = SAMPLE_INVENTORY.filter((item) => matches(item, query));
    return rows.slice(0, query.limit ?? 50);
  },
  async getById(id) {
    return SAMPLE_INVENTORY.find((item) => item.id === id) ?? null;
  },
  async listDealers(): Promise<Dealer[]> {
    return SAMPLE_DEALERS;
  },
  async listIncentives(): Promise<Incentive[]> {
    return SAMPLE_INCENTIVES;
  },
};
