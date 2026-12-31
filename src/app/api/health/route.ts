import { getInventoryProvider } from "@/lib/providers";
import { llmConfigured } from "@/lib/llm";

export async function GET() {
  return Response.json({
    ok: true,
    inventory: getInventoryProvider().id,
    llm: llmConfigured(),
    outreach: "draft-only",
  });
}
