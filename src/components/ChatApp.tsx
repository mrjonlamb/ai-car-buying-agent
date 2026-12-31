"use client";

import { useEffect, useMemo, useState } from "react";
import { emptySession } from "@/lib/empty";
import { money, vehicleLabel } from "@/lib/format";
import type { ChatResponse, ClientAction, DraftKind, SessionState } from "@/lib/types";

const DRAFT_TITLES: Record<DraftKind, string> = {
  initial_otd_request: "Written OTD request",
  round_robin: "Round-robin counter",
  payment_redirect: "If they quote a payment",
  call_redirect: "If they want a phone call",
  trade_after_price: "Trade-in, after price is locked",
};

const STAGES = [
  { n: 1, title: "Onboarding", detail: "Tell the agent what you want" },
  { n: 2, title: "Discover needs", detail: "Must-haves, budget, deal-breakers" },
  { n: 3, title: "Recommend", detail: "Three make / model / trim options" },
  { n: 4, title: "Best offers", detail: "Side-by-side OTD estimates" },
  { n: 5, title: "Negotiate", detail: "You approve every draft" },
  { n: 6, title: "Deal summary", detail: "Accept or walk away" },
  { n: 7, title: "Handoff", detail: "Export and lead email" },
];

const SAMPLE_BRIEF =
  "I'm in 78701 looking for a compact SUV, new or certified, around $42,000 out the door. I need AWD and CarPlay. Hybrid is a nice-to-have. No salvage titles. I might trade a 2016 Honda Civic.";

async function postSession(): Promise<ChatResponse> {
  const response = await fetch("/api/session", { method: "POST" });
  if (!response.ok) throw new Error("Could not start a session");
  return response.json() as Promise<ChatResponse>;
}

async function postAction(session: SessionState, action: ClientAction): Promise<ChatResponse> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session, action }),
  });
  if (!response.ok) throw new Error("The agent could not complete that step");
  return response.json() as Promise<ChatResponse>;
}

export function ChatApp() {
  const [session, setSession] = useState<SessionState>(() => emptySession());
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    postSession()
      .then((data) => setSession(data.session))
      .catch((err: Error) => setError(err.message));
  }, []);

  const selected = useMemo(
    () => session?.offers.find((offer) => offer.id === session.selectedOfferId) ?? null,
    [session],
  );

  async function run(action: ClientAction) {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await postAction(session, action);
      setSession(data.session);
      if (action.type === "message") setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function copy(label: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <h1>AI Car Buying Agent</h1>
          <p>
            Shop the way a careful buyer would: clarify the brief, compare three cars, estimate the
            out-the-door number, and keep every dealer message in your hands.
          </p>
        </div>
        <div className="badges">
          <span className="badge">{session.inventorySource === "sample" ? "Sample inventory" : session.inventorySource}</span>
          <span className="badge">{session.llmEnabled ? "LLM on" : "Built-in planner"}</span>
          <span className="badge">Draft-only outreach</span>
        </div>
      </header>

      <section className="layout">
        <aside className="panel rail">
          <h2>Workflow</h2>
          {STAGES.map((stage) => {
            const status = session.stage === stage.n ? "active" : session.stage > stage.n ? "done" : "";
            return (
              <div className={`stage ${status}`} key={stage.n}>
                <div className="num">{stage.n}</div>
                <div>
                  <strong>{stage.title}</strong>
                  <span className="muted">{stage.detail}</span>
                </div>
              </div>
            );
          })}
        </aside>

        <section className="panel chat">
          <div className="messages">
            {session.messages.map((message) => (
              <div className={`bubble ${message.role}`} key={message.id}>
                {message.content}
              </div>
            ))}
          </div>
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              if (draft.trim()) void run({ type: "message", text: draft });
            }}
          >
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Example: family SUV, 3 rows, under $48k OTD, ZIP 78701"
            />
            <div className="row">
              <button className="btn" type="submit" disabled={busy}>
                Send
              </button>
              <button
                className="btn secondary"
                type="button"
                disabled={busy}
                onClick={() => void run({ type: "message", text: SAMPLE_BRIEF })}
              >
                Try a sample shopper
              </button>
              <button className="btn secondary" type="button" disabled={busy} onClick={() => void run({ type: "restart" })}>
                Restart
              </button>
            </div>
            {error ? <p className="muted">{error}</p> : null}
          </form>
        </section>

        <aside className="panel side">
          <div>
            <h2>Needs profile</h2>
            {session.profile.priorities.length ? (
              <ul className="profile-list">
                {session.profile.priorities.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">The discovery agent will fill this in as you answer.</p>
            )}
          </div>

          {session.offers.length ? (
            <div>
              <h2>Three options</h2>
              {session.offers.map((offer, index) => (
                <article className="card" key={offer.id} style={{ marginBottom: 10 }}>
                  <h3>
                    {index + 1}. {vehicleLabel(offer.listing.year, offer.listing.make, offer.listing.model, offer.listing.trim)}
                  </h3>
                  <p className="muted">
                    {offer.dealer.name} · {offer.listing.condition.toUpperCase()} · {offer.listing.miles.toLocaleString()} mi
                  </p>
                  <div className="price">{money(offer.otd.estimatedOtd)} est. OTD</div>
                  <p className="muted">
                    {offer.listing.year} {offer.listing.make} {offer.listing.model} {offer.listing.trim} is on the ground at {money(offer.listing.askingPrice)}.
                    {offer.notes[0] ? ` ${offer.notes[0]}` : ""}
                  </p>
                  <button className="btn copper" type="button" disabled={busy} onClick={() => void run({ type: "select_offer", offerId: offer.id })}>
                    Work this deal
                  </button>
                </article>
              ))}
            </div>
          ) : null}

          {session.offers.length ? (
            <div>
              <h2>OTD comparison</h2>
              <table>
                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Ask</th>
                    <th>Doc</th>
                    <th>Tax</th>
                    <th>OTD</th>
                  </tr>
                </thead>
                <tbody>
                  {session.offers.map((offer) => (
                    <tr key={offer.id}>
                      <td>
                        {offer.listing.model}
                        <div className="muted">{offer.dealer.name}</div>
                      </td>
                      <td>{money(offer.otd.askingPrice)}</td>
                      <td>{money(offer.otd.docFee)}</td>
                      <td>{money(offer.otd.salesTax)}</td>
                      <td>{money(offer.otd.estimatedOtd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="muted">Estimates exclude F&I products and dealer add-ons. Ask for a written OTD.</p>
            </div>
          ) : null}

          {session.drafts.length ? (
            <div>
              <h2>Dealer drafts</h2>
              <p className="muted">
                One email per store. OTD only. Trade and financing stay out of the first ask. Approve or copy; nothing is sent.
              </p>
              {session.drafts.map((item) => (
                <article className="card draft" key={item.id} style={{ marginBottom: 10 }}>
                  <h3>{DRAFT_TITLES[item.kind]}</h3>
                  <p className="muted">
                    {item.dealerName} · {item.to} · {item.status}
                  </p>
                  <textarea
                    value={item.body}
                    onChange={(event) =>
                      setSession({
                        ...session,
                        drafts: session.drafts.map((draftItem) =>
                          draftItem.id === item.id ? { ...draftItem, body: event.target.value } : draftItem,
                        ),
                      })
                    }
                    onBlur={(event) => void run({ type: "update_draft", draftId: item.id, body: event.target.value })}
                  />
                  <div className="row" style={{ marginTop: 8 }}>
                    <button className="btn secondary" type="button" onClick={() => void copy(item.id, item.body)}>
                      {copied === item.id ? "Copied" : "Copy"}
                    </button>
                    <button className="btn" type="button" disabled={busy} onClick={() => void run({ type: "approve_draft", draftId: item.id })}>
                      Approve draft
                    </button>
                  </div>
                </article>
              ))}
              <button className="btn copper" type="button" disabled={busy} onClick={() => void run({ type: "request_summary" })}>
                Write deal summary
              </button>
            </div>
          ) : null}

          {session.dealSummary ? (
            <div>
              <h2>Deal summary</h2>
              <article className="card">
                <h3>{session.dealSummary.vehicleLabel}</h3>
                <p className="muted">
                  {session.dealSummary.dealerName} · VIN {session.dealSummary.vin}
                </p>
                <div className="price">{money(session.dealSummary.otd.estimatedOtd)}</div>
                <p className="muted">
                  Ask {money(session.dealSummary.otd.askingPrice)} · incentives {money(session.dealSummary.otd.incentives)} · doc{" "}
                  {money(session.dealSummary.otd.docFee)} · tax {money(session.dealSummary.otd.salesTax)}
                </p>
                <ul className="profile-list">
                  {session.dealSummary.nextSteps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn" type="button" disabled={busy} onClick={() => void run({ type: "accept_deal" })}>
                    Accept and hand off
                  </button>
                  <button className="btn secondary" type="button" disabled={busy} onClick={() => void run({ type: "walk_away" })}>
                    Walk away
                  </button>
                </div>
              </article>
            </div>
          ) : null}

          {session.handoff ? (
            <div>
              <h2>Dealer handoff</h2>
              <article className="card">
                <pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{session.handoff.summaryMarkdown}</pre>
                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn secondary" type="button" onClick={() => void copy("summary", session.handoff!.summaryMarkdown)}>
                    {copied === "summary" ? "Copied" : "Copy summary"}
                  </button>
                  <button
                    className="btn secondary"
                    type="button"
                    onClick={() => void copy("lead", `${session.handoff!.leadEmailSubject}\n\n${session.handoff!.leadEmailBody}`)}
                  >
                    {copied === "lead" ? "Copied" : "Copy lead email"}
                  </button>
                </div>
              </article>
            </div>
          ) : null}

          {selected ? <p className="muted">Working deal: {selected.dealer.name}</p> : null}
        </aside>
      </section>

      <p className="footer-note">
        Built by Jon Lamb / AutoTech Insights. Sample data is labeled in the UI. The agent never emails a dealer in v1.
      </p>
    </main>
  );
}
