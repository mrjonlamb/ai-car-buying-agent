import { buildOffers } from "./agents/market";
import { draftBidSet } from "./agents/negotiate";
import { recommendThree } from "./agents/recommend";
import { buildDealSummary, buildHandoff } from "./agents/summary";
import { emptySession } from "./empty";
import { discoveryReady, mergeProfile, nextDiscoveryQuestion } from "./extract";
import { money, uid, vehicleLabel } from "./format";
import { completeText, llmConfigured } from "./llm";
import { getInventoryProvider, searchWithFallback } from "./providers";
import type { ClientAction, NeedsProfile, Offer, SessionState } from "./types";

function assistant(session: SessionState, content: string): SessionState {
  return {
    ...session,
    messages: [...session.messages, { id: uid("msg"), role: "assistant", content }],
  };
}

function userMessage(session: SessionState, content: string): SessionState {
  return {
    ...session,
    messages: [...session.messages, { id: uid("msg"), role: "user", content }],
  };
}

function selectedOffer(session: SessionState): Offer | undefined {
  return session.offers.find((offer) => offer.id === session.selectedOfferId);
}

function profileBlurb(profile: NeedsProfile): string {
  const bits = [
    profile.budgetOtd ? `budget ${money(profile.budgetOtd)} OTD` : null,
    profile.zip ? `ZIP ${profile.zip}` : null,
    profile.condition !== "any" ? profile.condition : null,
    profile.bodyStyle !== "any" ? profile.bodyStyle : null,
    profile.mustHaves.length ? `must-haves: ${profile.mustHaves.join(", ")}` : null,
  ].filter(Boolean);
  return bits.join(" · ");
}

async function runRecommendationAndMarket(session: SessionState): Promise<SessionState> {
  const provider = getInventoryProvider();
  const query = {
    bodyStyle: session.profile.bodyStyle,
    condition: session.profile.condition,
    maxPrice: session.profile.budgetOtd ? Math.round(session.profile.budgetOtd * 1.12) : undefined,
    zip: session.profile.zip ?? undefined,
    radiusMiles: session.profile.radiusMiles,
    limit: 50,
  };
  const { listings, source } = await searchWithFallback(provider, query);
  const dealers = await provider.listDealers();
  const incentives = await provider.listIncentives();
  const recommendations = recommendThree(listings, session.profile);
  const offers = buildOffers(recommendations, listings, dealers, incentives, session.profile);

  let next: SessionState = {
    ...session,
    stage: 4,
    completeDiscovery: true,
    recommendations,
    offers,
    inventorySource: source,
    llmEnabled: llmConfigured(),
  };

  if (!recommendations.length || !offers.length) {
    next = { ...next, stage: 2 };
    return assistant(
      next,
      "I could not find three clean matches in the current inventory. Loosen the budget, body style, or must-haves and I will search again.",
    );
  }

  const lines = offers.map((offer, index) => {
    const label = vehicleLabel(offer.listing.year, offer.listing.make, offer.listing.model, offer.listing.trim);
    return `${index + 1}. ${label} at ${offer.dealer.name}: estimated OTD ${money(offer.otd.estimatedOtd)}`;
  });

  return assistant(
    next,
    `I have a prioritized profile (${profileBlurb(session.profile)}). Here are three options and a side-by-side OTD estimate from ${source === "sample" ? "the sample inventory" : source}. Pick one to draft individual dealer emails. I will ask each store for a written, itemized OTD and keep trade-in and financing out of the first note.\n\n${lines.join("\n")}`,
  );
}

async function maybePolish(session: SessionState, fallback: string): Promise<string> {
  const polished = await completeText(
    "You are a concise car-buying advisor. Use dealer language correctly: OTD, doc fee, F&I, stips. Do not invent prices. Keep the reply under 120 words.",
    `Rewrite this advisor reply without changing facts:\n${fallback}`,
  );
  return polished ?? fallback;
}

async function handleMessage(session: SessionState, text: string): Promise<SessionState> {
  const trimmed = text.trim().slice(0, 2000);
  if (!trimmed) return session;
  let next = userMessage(session, trimmed);

  if (next.stage <= 2 || !next.completeDiscovery) {
    next = { ...next, stage: 2, profile: mergeProfile(next.profile, trimmed) };
    if (!discoveryReady(next.profile)) {
      const question = nextDiscoveryQuestion(next.profile) ?? "Tell me a bit more about the vehicle you want.";
      return assistant(next, question);
    }
    const question = nextDiscoveryQuestion(next.profile);
    if (question && next.profile.mustHaves.length === 0 && next.profile.niceToHaves.length === 0 && next.messages.filter((m) => m.role === "user").length < 3) {
      return assistant(next, question);
    }
    next = { ...next, stage: 3 };
    return runRecommendationAndMarket(next);
  }

  if (next.stage === 4) {
    const pick = trimmed.match(/^[123]$/) ?? trimmed.match(/\b(?:option|pick|choose)\s*([123])\b/i);
    if (pick) {
      const index = Number(pick[1] ?? pick[0]) - 1;
      const offer = next.offers[index];
      if (offer) return selectOffer(next, offer.id);
    }
    return assistant(next, "Choose option 1, 2, or 3, or click a card. I will draft the dealer ask from there.");
  }

  if (next.stage === 5) {
    if (/\b(summary|done|proceed|ready)\b/i.test(trimmed)) return requestSummary(next);
    return assistant(
      next,
      "Edit or copy the drafts, then say you are ready for the deal summary. I will not send anything to a dealer.",
    );
  }

  if (next.stage === 6) {
    if (/\b(accept|yes|proceed|handoff)\b/i.test(trimmed)) return acceptDeal(next);
    if (/\b(walk|no|stop)\b/i.test(trimmed)) return walkAway(next);
    return assistant(next, "Accept the deal to prepare the handoff package, or walk away and keep shopping.");
  }

  return assistant(next, "This session is closed. Restart if you want to shop another vehicle.");
}

function selectOffer(session: SessionState, offerId: string): SessionState {
  const offer = session.offers.find((item) => item.id === offerId);
  if (!offer) return assistant(session, "I could not find that offer. Pick one of the three options.");
  const drafts = draftBidSet(session.offers, session.profile, offer);
  const next: SessionState = {
    ...session,
    stage: 5,
    selectedOfferId: offer.id,
    drafts,
  };
  return assistant(
    next,
    `I drafted individual OTD requests for all three dealers, plus round-robin, payment, and call-back replies for the store you picked. Review, edit, approve, or copy each one. Nothing is sent automatically.`,
  );
}

function requestSummary(session: SessionState): SessionState {
  const offer = selectedOffer(session);
  if (!offer) return assistant(session, "Pick a vehicle before I write the deal summary.");
  const dealSummary = buildDealSummary(offer, session.profile);
  return assistant(
    { ...session, stage: 6, dealSummary },
    `Deal summary is ready for the ${dealSummary.vehicleLabel}. Estimated OTD is ${money(dealSummary.otd.estimatedOtd)}. Accept it to prepare the dealer handoff, or walk away.`,
  );
}

function acceptDeal(session: SessionState): SessionState {
  const offer = selectedOffer(session);
  const summary = session.dealSummary ?? (offer ? buildDealSummary(offer, session.profile) : null);
  if (!offer || !summary) return assistant(session, "There is no deal to hand off yet.");
  const handoff = buildHandoff(summary, offer, session.profile);
  return assistant(
    { ...session, stage: 7, dealSummary: summary, handoff },
    "Handoff package is ready: an exportable deal summary and a lead-style email. No CRM or DMS write happens in v1.",
  );
}

function walkAway(session: SessionState): SessionState {
  return assistant(
    { ...session, stage: 6 },
    "Understood. You can pick another option from the comparison, or restart with a new brief.",
  );
}

export async function createSession(): Promise<SessionState> {
  return emptySession({
    inventorySource: getInventoryProvider().id,
    llmEnabled: llmConfigured(),
  });
}

export async function applyAction(session: SessionState, action: ClientAction): Promise<SessionState> {
  if (action.type === "restart") return createSession();

  if (action.type === "message") {
    const next = await handleMessage(session, action.text);
    const last = next.messages.at(-1);
    if (last?.role === "assistant" && llmConfigured()) {
      const polished = await maybePolish(next, last.content);
      return {
        ...next,
        messages: next.messages.map((message, index) =>
          index === next.messages.length - 1 ? { ...message, content: polished } : message,
        ),
      };
    }
    return next;
  }

  if (action.type === "select_offer") return selectOffer(session, action.offerId);

  if (action.type === "update_draft") {
    return {
      ...session,
      drafts: session.drafts.map((draft) =>
        draft.id === action.draftId ? { ...draft, body: action.body.slice(0, 8000), status: "edited" } : draft,
      ),
    };
  }

  if (action.type === "approve_draft") {
    return assistant(
      {
        ...session,
        drafts: session.drafts.map((draft) =>
          draft.id === action.draftId ? { ...draft, status: "approved" } : draft,
        ),
      },
      "Draft marked approved for your own send. v1 still does not email or text the dealer.",
    );
  }

  if (action.type === "request_summary") return requestSummary(session);
  if (action.type === "accept_deal") return acceptDeal(session);
  if (action.type === "walk_away") return walkAway(session);
  return session;
}

export function sanitizeSession(input: unknown): SessionState | null {
  if (!input || typeof input !== "object") return null;
  const session = input as SessionState;
  if (!session.id || !Array.isArray(session.messages) || !session.profile) return null;
  if (session.messages.length > 80) return null;
  return session;
}
