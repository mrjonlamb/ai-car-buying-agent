import type { InventoryProvider } from "../types";
import { createMarketCheckProvider } from "./marketcheck";
import { sampleInventoryProvider } from "./sample";

export function isPublishedHost(): boolean {
  return Boolean(process.env.CURSOR_APP_ID?.trim());
}

export function getInventoryProvider(): InventoryProvider {
  const key = process.env.MARKETCHECK_API_KEY?.trim();
  const preferred = (process.env.INVENTORY_PROVIDER ?? "sample").toLowerCase();
  // Public demo stays on sample data even if a paid key is later bound.
  if (!isPublishedHost() && key && preferred === "marketcheck") {
    return createMarketCheckProvider(key);
  }
  return sampleInventoryProvider;
}

export { sampleInventoryProvider };
export { createMarketCheckProvider, searchWithFallback } from "./marketcheck";
