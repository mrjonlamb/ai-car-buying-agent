# AI Car Buying Agent

A free, open-source agent that helps a shopper go from a messy brief to three real options, a side-by-side out-the-door estimate, and dealer outreach they still control.

Clone it, run it on the sample inventory in a few minutes, and add your own API key when you want a more conversational model. No paid data feed is required to try the full v1 flow.

**Live demo:** [https://car-buying-agent.apps.grok.bot](https://car-buying-agent.apps.grok.bot) — sample data, no keys required.

Built by [Jon Lamb](https://www.autotechinsights.com) / [AutoTech Insights](https://www.autotechinsights.com). Have fun with it, fork it, copy it. We are all here to get better.

## For car buyers

Use the [live demo](https://car-buying-agent.apps.grok.bot). Tell the agent what you want in plain language: budget, ZIP code, new or used, and any must-haves. It will ask a few clarifying questions, recommend three vehicles, and estimate an out-the-door number from asking price, doc fee, tax, title, and published incentives.

When you pick a car, the agent drafts individual dealer emails that ask for a **written, itemized OTD**. It also prepares round-robin counters and replies for the usual stalls: a monthly payment, or a request to talk by phone. You edit, copy, and send those yourself. Nothing is emailed or texted to a store in v1.

The numbers are shopping estimates. The dealer remains the source of truth for availability, add-ons, and the final buyer's order.

## For dealers and builders

This is a sample bot you can tinker with. Fork it, point it at your own inventory, and watch how an agent shops a store: which units it shortlists, how it treats doc fee and incentives, and what a written OTD ask looks like when a buyer sends software instead of a phone call.

Useful experiments:

- Swap the sample provider for MarketCheck or your own feed.
- Change how OTD is estimated and see which vehicles rise or fall in the comparison.
- Rewrite the negotiation drafts in your store's voice, still with a human approving every send.
- Later, expose a dealer-side deal endpoint so agents can read accurate inventory and OTD numbers from you directly.

## Quickstart

Requires Node.js 20 or newer.

```bash
git clone https://github.com/mrjonlamb/ai-car-buying-agent.git
cd ai-car-buying-agent
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Click **Try a sample shopper** or paste a brief such as:

> I'm in 78701 looking for a compact SUV, new or certified, around $42,000 out the door. I need AWD and CarPlay.

The app runs without an API key. The built-in planner handles discovery, ranking, OTD math, drafts, and the deal summary.

### Optional LLM

Add a key to `.env.local` for more natural replies. Prices and OTD math still come from code, not from the model.

```bash
OPENAI_API_KEY=your_key_here
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

Any OpenAI-compatible server works. Point `OPENAI_BASE_URL` at Groq, Together, OpenRouter, or a local gateway, and set `OPENAI_MODEL` to a model that endpoint serves.

Never commit `.env.local` or a real key.

### Optional live inventory

v1 ships a realistic Central Texas sample dataset so the agent works with zero paid keys. To try MarketCheck:

1. Create a key at [developers.marketcheck.com](https://developers.marketcheck.com).
2. Set `MARKETCHECK_API_KEY` and `INVENTORY_PROVIDER=marketcheck` in `.env.local`.
3. Restart the dev server.

If the live call fails, the agent falls back to sample data. The public demo stays on sample inventory even if a paid key is later added to the host.

## Workflow

```mermaid
flowchart TD
  A[1. User input and onboarding] --> B[2. Discover needs and prioritize]
  B --> C[3. Recommend 3 car options]
  C --> D[4. Find best dealer offers]
  D --> E[5. Negotiate: human approves drafts]
  E --> F[6. Deal summary and user approval]
  F -->|Accept| G[7. Dealer handoff package]
  F -->|Walk away| D
  D --> H[Inventory and pricing providers]
  D --> I[Incentives, tax, doc fee]
  E --> J[Draft-only outreach]
```

## Architecture

The orchestrator keeps one session: the needs profile, recommendations, offers, drafts, and deal summary. Each stage is a small module so you can replace one piece without rewriting the chat UI.

| Stage | What v1 does | Code |
| --- | --- | --- |
| 1. User input and onboarding | Chat UI collects the opening brief | `src/components/ChatApp.tsx`, `src/app/api/session` |
| 2. Discover needs and prioritize | Clarifying questions; must-haves, nice-to-haves, deal-breakers, budget | `src/lib/extract.ts`, `src/lib/orchestrator.ts` |
| 3. Recommend 3 car options | Scores inventory and returns three make/model/trim options with reasons | `src/lib/agents/recommend.ts` |
| 4. Find best dealer offers | Side-by-side comparison and OTD estimate: price, doc fee, tax, incentives | `src/lib/agents/market.ts`, `src/lib/otd.ts` |
| 5. Negotiate on your behalf | Drafts individual OTD asks for the three dealers, plus round-robin and stall replies. User approves, edits, or copies. No auto-send | `src/lib/agents/negotiate.ts`, `src/lib/outreach/sender.ts` |
| 6. Deal summary and user approval | Itemized estimate, F&I notes, stips, accept or walk away | `src/lib/agents/summary.ts` |
| 7. Dealer handoff | Exportable summary plus a lead-style email. No CRM/DMS write | `src/lib/agents/summary.ts` |

Shared pieces:

- **Inventory providers:** `src/lib/providers/` — one interface, sample adapter, MarketCheck adapter
- **LLM:** `src/lib/llm.ts` — optional OpenAI-compatible client
- **Sample data:** `src/lib/data/` — dealers, listings, incentives, tax estimates
- **API:** `src/app/api/chat` — stateless session updates, rate limited

OTD math is deliberately conservative. It includes advertised price, doc fee, estimated sales tax, title and registration, and published incentives. It excludes F&I products, dealer packs, and optional add-ons. Always ask the store for a written worksheet.

## Roadmap

- Consented auto-send for negotiation email or SMS, behind the existing `OutreachSender` interface
- More live inventory and incentive feeds
- A dealer-side **deal endpoint** so stores can serve accurate inventory and OTD numbers directly to buyer agents
- Richer trade-in and payment scenarios, still with a human approving the deal
- Optional web search for reviews and local market color

## Project scripts

```bash
npm run dev    # local app
npm test       # pricing, extraction, and stage-machine tests
npm run lint
npm run build
```

## Acknowledgments

Stage 5 borrows negotiation *ideas* from [IdentityCop/car-negotiation-skill](https://github.com/IdentityCop/car-negotiation-skill), an MIT-licensed Claude skill: ask for an itemized out-the-door price, keep the first email free of trade-in and financing talk, bid more than one dealer, and treat a monthly payment as a non-answer. The templates in this repo are original. This project does not copy that skill's code or email text. Credit to IdentityCop for publishing the workflow.

## Contributing

Forks and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

---

Built by Jon Lamb / AutoTech Insights ([https://www.autotechinsights.com](https://www.autotechinsights.com))
