import type { NeedsProfile, SessionState } from "./types";
import { uid } from "./format";

export function emptyProfile(): NeedsProfile {
  return {
    rawBrief: "",
    useCase: "",
    condition: "any",
    bodyStyle: "any",
    fuel: "any",
    drivetrain: "any",
    budgetOtd: null,
    monthlyBudget: null,
    zip: null,
    state: null,
    radiusMiles: 50,
    mustHaves: [],
    niceToHaves: [],
    dealBreakers: [],
    preferredMakes: [],
    avoidedMakes: [],
    paymentStyle: "undecided",
    tradeIn: null,
    notes: [],
    priorities: [],
  };
}

export function emptySession(options?: { inventorySource?: string; llmEnabled?: boolean }): SessionState {
  return {
    id: uid("sess"),
    stage: 1,
    messages: [
      {
        id: uid("msg"),
        role: "assistant",
        content:
          "Tell me what you are shopping for. A sentence is enough: budget, new or used, and how you will use the vehicle. I will ask a few clarifying questions, recommend three options, and estimate out-the-door numbers from the inventory feed.",
      },
    ],
    profile: emptyProfile(),
    recommendations: [],
    offers: [],
    selectedOfferId: null,
    drafts: [],
    dealSummary: null,
    handoff: null,
    inventorySource: options?.inventorySource ?? "sample",
    llmEnabled: options?.llmEnabled ?? false,
    completeDiscovery: false,
  };
}
