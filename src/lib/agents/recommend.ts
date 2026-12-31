import { vehicleLabel } from "../format";
import type { Feature, NeedsProfile, Recommendation, VehicleListing } from "../types";

function featureLabel(feature: Feature): string {
  return feature.replaceAll("_", " ");
}

export function listingFits(listing: VehicleListing, profile: NeedsProfile): boolean {
  if (profile.condition === "new" && listing.condition !== "new") return false;
  if (profile.condition === "cpo" && listing.condition !== "cpo" && listing.condition !== "new") return false;
  if (profile.condition === "new_or_cpo" && listing.condition === "used") return false;
  if (profile.condition === "used" && listing.condition === "new") return false;
  if (profile.bodyStyle !== "any" && listing.bodyStyle !== profile.bodyStyle) return false;
  if (profile.fuel === "ev" && listing.fuel !== "ev") return false;
  if (profile.fuel === "hybrid" && listing.fuel !== "hybrid" && listing.fuel !== "phev") return false;
  if (profile.mustHaves.includes("awd") && listing.drivetrain !== "awd" && listing.drivetrain !== "4wd") return false;
  if (profile.mustHaves.includes("third_row") && !listing.features.includes("third_row")) return false;
  if (profile.mustHaves.includes("ev") && listing.fuel !== "ev") return false;
  if (profile.mustHaves.includes("hybrid") && listing.fuel !== "hybrid" && listing.fuel !== "phev") return false;
  for (const feature of profile.mustHaves) {
    if (["awd", "third_row", "ev", "hybrid"].includes(feature)) continue;
    if (!listing.features.includes(feature)) return false;
  }
  if (profile.avoidedMakes.some((make) => make.toLowerCase() === listing.make.toLowerCase())) return false;
  if (profile.dealBreakers.some((item) => item.toLowerCase() === listing.make.toLowerCase())) return false;
  if (profile.budgetOtd && listing.askingPrice > profile.budgetOtd * 1.08) return false;
  return true;
}

export function scoreListing(listing: VehicleListing, profile: NeedsProfile): number {
  let score = 40;
  if (profile.bodyStyle !== "any" && listing.bodyStyle === profile.bodyStyle) score += 18;
  if (profile.condition !== "any" && listing.condition === profile.condition) score += 8;
  if (profile.fuel !== "any" && listing.fuel === profile.fuel) score += 10;
  if (profile.preferredMakes.some((make) => make.toLowerCase() === listing.make.toLowerCase())) score += 8;
  for (const feature of profile.mustHaves) {
    if (listing.features.includes(feature) || (feature === "awd" && listing.drivetrain !== "fwd")) score += 6;
  }
  for (const feature of profile.niceToHaves) {
    if (listing.features.includes(feature)) score += 3;
  }
  if (profile.budgetOtd) {
    const gap = profile.budgetOtd - listing.askingPrice;
    if (gap >= 0) score += Math.min(12, Math.round(gap / 1500));
    else score -= 10;
  }
  if (listing.daysOnMarket > 30) score += 3;
  if (listing.condition === "cpo") score += 2;
  return score;
}

function reasonsFor(listing: VehicleListing, profile: NeedsProfile): string[] {
  const reasons: string[] = [];
  reasons.push(
    `${vehicleLabel(listing.year, listing.make, listing.model, listing.trim)} is on the ground at a ${listing.askingPrice.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} asking price.`,
  );
  if (profile.useCase) reasons.push(`It lines up with ${profile.useCase}.`);
  const matched = [...profile.mustHaves, ...profile.niceToHaves].filter((feature) =>
    listing.features.includes(feature),
  );
  if (matched.length) {
    reasons.push(`Equipment match: ${matched.map(featureLabel).join(", ")}.`);
  }
  if (listing.fuel === "hybrid") reasons.push("Hybrid powertrain helps if fuel cost is part of the brief.");
  if (listing.daysOnMarket >= 30) {
    reasons.push(`${listing.daysOnMarket} days on market gives you a cleaner negotiation setup.`);
  }
  if (listing.condition === "cpo") reasons.push("Certified pre-owned keeps factory-backed coverage in the deal.");
  return reasons.slice(0, 4);
}

export function recommendThree(listings: VehicleListing[], profile: NeedsProfile): Recommendation[] {
  const eligible = listings.filter((listing) => listingFits(listing, profile));
  const pool = eligible.length >= 3 ? eligible : listings.filter((listing) => {
    if (profile.bodyStyle !== "any" && listing.bodyStyle !== profile.bodyStyle) return false;
    if (profile.budgetOtd && listing.askingPrice > profile.budgetOtd * 1.15) return false;
    return true;
  });

  const ranked = [...pool].sort((a, b) => scoreListing(b, profile) - scoreListing(a, profile));
  const picked: VehicleListing[] = [];
  const seen = new Set<string>();
  for (const listing of ranked) {
    const key = `${listing.make}|${listing.model}`;
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push(listing);
    if (picked.length === 3) break;
  }

  return picked.map((listing, index) => ({
    rank: index + 1,
    make: listing.make,
    model: listing.model,
    trim: listing.trim,
    year: listing.year,
    listingId: listing.id,
    headline: vehicleLabel(listing.year, listing.make, listing.model, listing.trim),
    reasons: reasonsFor(listing, profile),
    fitScore: scoreListing(listing, profile),
  }));
}
