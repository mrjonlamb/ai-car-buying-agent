import { createSession } from "@/lib/orchestrator";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`session:${ip}`)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }
  const session = await createSession();
  return Response.json({ session, sampleData: session.inventorySource === "sample" });
}
