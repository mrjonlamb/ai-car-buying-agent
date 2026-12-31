import { money, uid, vehicleLabel } from "../format";
import type { NeedsProfile, NegotiationDraft, Offer } from "../types";

function vehicleOf(offer: Offer): string {
  return vehicleLabel(offer.listing.year, offer.listing.make, offer.listing.model, offer.listing.trim);
}

function draft(
  offer: Offer,
  kind: NegotiationDraft["kind"],
  subject: string,
  body: string,
): NegotiationDraft {
  return {
    id: uid("draft"),
    kind,
    channel: "email",
    offerId: offer.id,
    dealerName: offer.dealer.name,
    to: offer.dealer.email || offer.dealer.name,
    subject,
    body,
    status: "draft",
  };
}

/**
 * First-touch ask. Written as an original template for this project.
 * Tactics informed by IdentityCop/car-negotiation-skill (MIT): OTD only,
 * itemized fees, no trade or financing on the first email, individual send.
 */
export function draftInitialOtdRequest(offer: Offer, profile: NeedsProfile): NegotiationDraft {
  const vehicle = vehicleOf(offer);
  const budgetLine = profile.budgetOtd
    ? `I am shopping with a ceiling near ${money(profile.budgetOtd)} out the door.`
    : "I am comparing complete out-the-door numbers, not monthly payments.";

  const body = [
    `Hello ${offer.dealer.name} internet sales team,`,
    "",
    `I am ready to buy a ${vehicle} and I am collecting written quotes from more than one store.`,
    `Please quote your stock ${offer.listing.stockNumber}, VIN ${offer.listing.vin}.`,
    budgetLine,
    "",
    "Please reply by email with a fully itemized out-the-door price:",
    "- selling price",
    "- doc fee and every other dealer fee, named",
    "- tax, title, and registration",
    "- manufacturer incentives applied",
    "- any add-on already installed on this VIN",
    "",
    "Please leave optional F&I products off the quote. I will come in to sign after I choose a dealer.",
    "A monthly payment is not a quote I can compare.",
    "",
    "Thank you",
  ].join("\n");

  return draft(
    offer,
    "initial_otd_request",
    `${vehicle}: itemized out-the-door quote, stock ${offer.listing.stockNumber}`,
    body,
  );
}

export function draftRoundRobin(offer: Offer, competingOtd: number): NegotiationDraft {
  const vehicle = vehicleOf(offer);
  const body = [
    `Hello ${offer.dealer.name},`,
    "",
    `Thank you for working the ${vehicle}, VIN ${offer.listing.vin}.`,
    `I now have a written out-the-door offer of ${money(competingOtd)} on a comparable unit.`,
    "If you can beat that OTD in writing, with fees and tax included, I will buy from you.",
    "Please send the revised itemized worksheet. I am still comparing out-the-door numbers only.",
    "",
    "Thank you",
  ].join("\n");

  return draft(
    offer,
    "round_robin",
    `Can you beat ${money(competingOtd)} OTD on ${vehicle}?`,
    body,
  );
}

export function draftPaymentRedirect(offer: Offer): NegotiationDraft {
  const vehicle = vehicleOf(offer);
  const body = [
    `Hello ${offer.dealer.name},`,
    "",
    `Thanks for the note on the ${vehicle}. I am not comparing monthly payments.`,
    "Please send the itemized out-the-door price: vehicle price, each fee, and tax, title, and registration.",
    "",
    "Thank you",
  ].join("\n");

  return draft(offer, "payment_redirect", `Itemized OTD needed for ${vehicle}`, body);
}

export function draftCallRedirect(offer: Offer): NegotiationDraft {
  const vehicle = vehicleOf(offer);
  const body = [
    `Hello ${offer.dealer.name},`,
    "",
    `I would like to keep this in email so I can compare the ${vehicle} quotes side by side.`,
    "Please send the itemized out-the-door price in writing.",
    "",
    "Thank you",
  ].join("\n");

  return draft(offer, "call_redirect", `Please quote ${vehicle} in writing`, body);
}

export function draftTradeAfterPrice(offer: Offer, profile: NeedsProfile): NegotiationDraft | null {
  if (!profile.tradeIn) return null;
  const vehicle = vehicleOf(offer);
  const body = [
    `Hello ${offer.dealer.name},`,
    "",
    `The vehicle price on the ${vehicle} works. Before I come in, I may trade ${profile.tradeIn}.`,
    "Please appraise the trade separately. The agreed selling price and OTD on the purchase should stand on their own.",
    "",
    "Thank you",
  ].join("\n");

  return draft(offer, "trade_after_price", `Trade appraisal after price: ${vehicle}`, body);
}

export function draftBidSet(offers: Offer[], profile: NeedsProfile, selected: Offer): NegotiationDraft[] {
  const competing = Math.min(...offers.map((offer) => offer.otd.estimatedOtd));
  const drafts: NegotiationDraft[] = offers.map((offer) => draftInitialOtdRequest(offer, profile));
  for (const offer of offers) {
    if (offer.id !== selected.id) drafts.push(draftRoundRobin(offer, competing));
  }
  drafts.push(draftPaymentRedirect(selected), draftCallRedirect(selected));
  const trade = draftTradeAfterPrice(selected, profile);
  if (trade) drafts.push(trade);
  return drafts;
}

export const NEGOTIATION_RULES = [
  "Ask for a written, itemized out-the-door price. A monthly payment is not a comparable quote.",
  "Send each dealer its own email. Do not CC stores together.",
  "Keep vehicle price, trade-in, and financing as separate conversations. Settle the OTD first.",
  "Nothing is real until it is in writing. You approve every draft; v1 never sends it.",
];
