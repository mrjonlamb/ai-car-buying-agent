import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_DEALERS } from "../data/dealers";
import { SAMPLE_INVENTORY } from "../data/inventory";
import { emptyProfile } from "../empty";
import { estimateOtd } from "../otd";
import { SAMPLE_INCENTIVES } from "../data/incentives";
import { draftBidSet, draftInitialOtdRequest } from "./negotiate";
import type { Offer } from "../types";

function offerFrom(listingId: string): Offer {
  const listing = SAMPLE_INVENTORY.find((item) => item.id === listingId);
  const dealer = SAMPLE_DEALERS.find((item) => item.id === listing?.dealerId);
  if (!listing || !dealer) throw new Error("missing fixture");
  const profile = { ...emptyProfile(), state: "TX", zip: "78701" };
  return {
    id: `offer_${listing.id}`,
    listing,
    dealer,
    otd: estimateOtd(listing, dealer, profile, SAMPLE_INCENTIVES),
    distanceMiles: 4,
    notes: [],
  };
}

describe("negotiation drafts", () => {
  it("asks for an itemized OTD and withholds trade and financing", () => {
    const offer = offerFrom("v_rav4_xle");
    const profile = { ...emptyProfile(), tradeIn: "2016 Honda Civic", paymentStyle: "finance" as const };
    const draft = draftInitialOtdRequest(offer, profile);
    assert.match(draft.body, /itemized out-the-door/i);
    assert.match(draft.body, /VIN/);
    assert.doesNotMatch(draft.body, /Civic/);
    assert.doesNotMatch(draft.body, /financ/i);
  });

  it("builds individual bids for every shortlisted dealer", () => {
    const offers = [offerFrom("v_rav4_xle"), offerFrom("v_crv_exl"), offerFrom("v_tucson_limited")];
    const drafts = draftBidSet(offers, emptyProfile(), offers[0]);
    const firstTouches = drafts.filter((item) => item.kind === "initial_otd_request");
    assert.equal(firstTouches.length, 3);
    assert.equal(new Set(firstTouches.map((item) => item.to)).size, 3);
  });
});
