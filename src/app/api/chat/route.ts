import { applyAction, sanitizeSession } from "@/lib/orchestrator";
import { rateLimit } from "@/lib/rate-limit";
import type { ClientAction } from "@/lib/types";

const ACTIONS = new Set([
  "message",
  "select_offer",
  "update_draft",
  "approve_draft",
  "request_summary",
  "accept_deal",
  "walk_away",
  "restart",
]);

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`chat:${ip}`)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: { session?: unknown; action?: ClientAction };
  try {
    body = (await request.json()) as { session?: unknown; action?: ClientAction };
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const session = sanitizeSession(body.session);
  const action = body.action;
  if (!session || !action || !ACTIONS.has(action.type)) {
    return Response.json({ error: "Invalid session or action" }, { status: 400 });
  }
  if (action.type === "message" && (typeof action.text !== "string" || action.text.length > 2000)) {
    return Response.json({ error: "Message too long" }, { status: 400 });
  }

  const next = await applyAction(session, action);
  return Response.json({ session: next, sampleData: next.inventorySource === "sample" });
}
