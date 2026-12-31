import { distanceMiles } from "../data/geo";
import { estimateOtd } from "../otd";
import type { Dealer, Incentive, NeedsProfile, Offer, Recommendation, VehicleListing } from "../types";

export function buildOffers(
  recommendations: Recommendation[],
  listings: VehicleListing[],
  dealers: Dealer[],
  incentives: Incentive[],
  profile: NeedsProfile,
): Offer[] {
  const dealerById = new Map(dealers.map((dealer) => [dealer.id, dealer]));
  const offers: Offer[] = [];

  for (const recommendation of recommendations) {
    const candidates = listings.filter(
      (listing) =>
        listing.make === recommendation.make &&
        listing.model === recommendation.model,
    );
    const pool = candidates.length ? candidates : listings.filter((listing) => listing.id === recommendation.listingId);

    const scored = pool
      .map((listing) => {
        const dealer = dealerById.get(listing.dealerId);
        if (!dealer) return null;
        const otd = estimateOtd(listing, dealer, profile, incentives);
        return { listing, dealer, otd };
      })
      .filter((row): row is NonNullable<typeof row> => Boolean(row))
      .sort((a, b) => a.otd.estimatedOtd - b.otd.estimatedOtd);

    const best = scored[0];
    if (!best) continue;

    const notes: string[] = [];
    if (best.listing.daysOnMarket >= 30) notes.push("Aged unit: ask whether the store will trade gross for a clean OTD.");
    if (best.dealer.docFee >= 300) notes.push("Doc fee is on the high side for this sample market.");
    if (best.otd.incentives) notes.push("Published incentives are applied in the estimate. Confirm they stack.");
    if (profile.budgetOtd && best.otd.estimatedOtd > profile.budgetOtd) {
      notes.push("Estimated OTD sits above the stated budget. Use that gap in the written ask.");
    }
    notes.push("F&I products, add-ons, and dealer packs are not in this number.");

    offers.push({
      id: `offer_${best.listing.id}`,
      listing: best.listing,
      dealer: best.dealer,
      otd: best.otd,
      distanceMiles: distanceMiles(profile.zip, best.dealer.zip),
      notes,
    });
  }

  return offers.sort((a, b) => a.otd.estimatedOtd - b.otd.estimatedOtd);
}
