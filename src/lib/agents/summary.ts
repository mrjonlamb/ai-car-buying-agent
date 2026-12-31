import { money, vehicleLabel } from "../format";
import type { DealSummary, HandoffPackage, NeedsProfile, Offer } from "../types";

export function buildDealSummary(offer: Offer, profile: NeedsProfile): DealSummary {
  const vehicle = vehicleLabel(offer.listing.year, offer.listing.make, offer.listing.model, offer.listing.trim);
  const fiNotes = [
    "This summary is a shopping estimate, not a signed buyer's order.",
    "F&I products such as service contracts, GAP, and tire-and-wheel are optional and excluded.",
    "Ask the dealer to confirm the doc fee and any installed accessories in writing.",
  ];
  const stips =
    profile.paymentStyle === "finance"
      ? [
          "If you finance, expect stips such as proof of income, residence, and insurance.",
          "Do not treat a payment quote as a substitute for the OTD price.",
        ]
      : ["If you pay cash, ask for the same itemized OTD worksheet the finance desk would use."];

  return {
    vehicleLabel: vehicle,
    dealerName: offer.dealer.name,
    vin: offer.listing.vin,
    stockNumber: offer.listing.stockNumber,
    otd: offer.otd,
    paymentStyle: profile.paymentStyle,
    tradeIn: profile.tradeIn,
    fiNotes,
    stips,
    nextSteps: [
      "Copy the dealer email and ask for a written OTD.",
      "Compare the written worksheet to this estimate line by line.",
      "Before you sign: VIN matches, doc fee matches, rebates are itemized, and no new add-ons appeared.",
      "Keep F&I products optional. Decline anything you did not ask for.",
      "Only then decide whether to visit the store or walk away.",
    ],
    disclaimer:
      "Sample or third-party inventory can lag the store. The dealer remains the source of truth for availability and the final OTD.",
  };
}

export function buildHandoff(summary: DealSummary, offer: Offer, profile: NeedsProfile): HandoffPackage {
  const otd = summary.otd;
  const summaryMarkdown = [
    `# Deal summary`,
    ``,
    `**Vehicle:** ${summary.vehicleLabel}`,
    `**Dealer:** ${summary.dealerName}`,
    `**VIN:** ${summary.vin}`,
    `**Stock:** ${summary.stockNumber}`,
    ``,
    `## Estimated out-the-door`,
    `- Asking price: ${money(otd.askingPrice)}`,
    `- Incentives: -${money(otd.incentives)}`,
    `- Doc fee: ${money(otd.docFee)}`,
    `- Sales tax (${(otd.taxRate * 100).toFixed(2)}%): ${money(otd.salesTax)}`,
    `- Title and registration: ${money(otd.titleAndRegistration)}`,
    `- **Estimated OTD: ${money(otd.estimatedOtd)}**`,
    ``,
    `## Notes`,
    ...summary.fiNotes.map((note) => `- ${note}`),
    ...summary.stips.map((note) => `- ${note}`),
    profile.tradeIn ? `- Trade-in mentioned: ${profile.tradeIn}` : `- No trade-in captured`,
    ``,
    summary.disclaimer,
  ].join("\n");

  const leadEmailSubject = `Ready to proceed: ${summary.vehicleLabel}, stock ${summary.stockNumber}`;
  const leadEmailBody = [
    `Hello ${offer.dealer.name},`,
    ``,
    `I would like to proceed on the ${summary.vehicleLabel} (VIN ${summary.vin}, stock ${summary.stockNumber}) if we can lock a written OTD of ${money(otd.estimatedOtd)} or better.`,
    `Please send the buyer's order worksheet with selling price, doc fee, tax, title, license, incentives, and any installed accessories.`,
    profile.tradeIn ? `Trade-in to appraise separately: ${profile.tradeIn}.` : `No trade-in.`,
    ``,
    `I am not authorizing any F&I products until I see them itemized.`,
    ``,
    `Thank you`,
  ].join("\n");

  return { summaryMarkdown, leadEmailSubject, leadEmailBody };
}
