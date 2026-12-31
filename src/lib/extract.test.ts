import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyProfile } from "./empty";
import { discoveryReady, mergeProfile } from "./extract";

describe("mergeProfile", () => {
  it("extracts a complete shopper brief", () => {
    const profile = mergeProfile(
      emptyProfile(),
      "I'm in 78701 looking for a compact SUV, new or certified, around $42,000 out the door. I need AWD and CarPlay. Hybrid is a nice-to-have.",
    );
    assert.equal(profile.zip, "78701");
    assert.equal(profile.state, "TX");
    assert.equal(profile.budgetOtd, 42000);
    assert.notEqual(profile.budgetOtd, 78701);
    assert.equal(profile.bodyStyle, "suv");
    assert.equal(profile.condition, "new_or_cpo");
    assert.ok(profile.mustHaves.includes("awd"));
    assert.ok(profile.mustHaves.includes("carplay"));
    assert.ok(profile.niceToHaves.includes("hybrid"));
    assert.equal(discoveryReady(profile), true);
  });
});
