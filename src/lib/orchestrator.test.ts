import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyAction, createSession } from "./orchestrator";

describe("orchestrator", () => {
  it("runs discovery, recommendations, negotiation drafts, summary, and handoff", async () => {
    let session = await createSession();
    session = await applyAction(session, {
      type: "message",
      text: "I'm in 78701 looking for a compact SUV, new or certified, around $42,000 out the door. I need AWD and CarPlay. Hybrid is a nice-to-have.",
    });

    assert.equal(session.stage, 4);
    assert.equal(session.recommendations.length, 3);
    assert.equal(session.offers.length, 3);
    assert.ok(session.offers[0].otd.estimatedOtd > 0);

    session = await applyAction(session, { type: "select_offer", offerId: session.offers[0].id });
    assert.equal(session.stage, 5);
    assert.ok(session.drafts.length >= 3);
    assert.equal(session.drafts.filter((draft) => draft.kind === "initial_otd_request").length, 3);
    assert.match(session.drafts[0].body, /out-the-door|OTD/i);
    assert.doesNotMatch(session.drafts[0].body, /trade/i);
    assert.match(session.drafts[0].body, /monthly payment is not a quote/i);

    session = await applyAction(session, { type: "request_summary" });
    assert.equal(session.stage, 6);
    assert.ok(session.dealSummary);

    session = await applyAction(session, { type: "accept_deal" });
    assert.equal(session.stage, 7);
    assert.ok(session.handoff?.leadEmailBody.includes("VIN"));
  });
});
