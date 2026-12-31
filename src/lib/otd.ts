import { taxRateForState, titleAndReg } from "./data/geo";
import type { Dealer, Incentive, NeedsProfile, OtdBreakdown, VehicleListing } from "./types";

export function matchingIncentives(
  listing: VehicleListing,
  incentives: Incentive[],
): Incentive[] {
  return incentives.filter((incentive) => {
    if (incentive.make.toLowerCase() !== listing.make.toLowerCase()) return false;
    if (incentive.model && incentive.model.toLowerCase() !== listing.model.toLowerCase()) return false;
    return incentive.appliesTo.includes(listing.condition);
  });
}

/**
 * Estimate an out-the-door number from advertised price, doc fee, tax, title,
 * and published incentives. This is a shopping estimate, not a dealer quote.
 * F&I products, add-ons, and dealer packs are excluded on purpose.
 */
export function estimateOtd(
  listing: VehicleListing,
  dealer: Dealer,
  profile: NeedsProfile,
  incentives: Incentive[],
): OtdBreakdown {
  const applied = matchingIncentives(listing, incentives);
  const incentiveTotal = applied.reduce((sum, item) => sum + item.amount, 0);
  const sellingPrice = Math.max(listing.askingPrice - incentiveTotal, 0);
  const docFee = dealer.docFee;
  const taxableAmount = sellingPrice + docFee;
  const taxRate = taxRateForState(profile.state ?? dealer.state);
  const salesTax = Math.round(taxableAmount * taxRate);
  const titleAndRegistration = titleAndReg(profile.state ?? dealer.state);
  const estimatedOtd = sellingPrice + docFee + salesTax + titleAndRegistration;

  return {
    askingPrice: listing.askingPrice,
    docFee,
    taxableAmount,
    taxRate,
    salesTax,
    titleAndRegistration,
    incentives: incentiveTotal,
    incentiveLabels: applied.map((item) => `${item.label} (${item.amount})`),
    estimatedOtd,
  };
}
