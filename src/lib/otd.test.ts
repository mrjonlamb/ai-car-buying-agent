import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SAMPLE_DEALERS } from "./data/dealers";
import { SAMPLE_INCENTIVES } from "./data/incentives";
import { SAMPLE_INVENTORY } from "./data/inventory";
import { emptyProfile } from "./empty";
import { estimateOtd } from "./otd";

describe("estimateOtd", () => {
  it("builds an itemized OTD from price, doc fee, tax, title, and incentives", () => {
    const listing = SAMPLE_INVENTORY.find((item) => item.id === "v_rav4_xle");
    const dealer = SAMPLE_DEALERS.find((item) => item.id === "d_lstoyota");
    assert.ok(listing && dealer);
    const profile = { ...emptyProfile(), state: "TX", zip: "78701" };
    const otd = estimateOtd(listing, dealer, profile, SAMPLE_INCENTIVES);

    assert.equal(otd.askingPrice, 36110);
    assert.equal(otd.docFee, 225);
    assert.equal(otd.incentives, 750);
    assert.ok(otd.salesTax > 0);
    assert.equal(
      otd.estimatedOtd,
      listing.askingPrice - otd.incentives + otd.docFee + otd.salesTax + otd.titleAndRegistration,
    );
  });
});
