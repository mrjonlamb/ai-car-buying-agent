import { stateFromZip } from "./data/geo";
import type { BodyStyle, Condition, Feature, Fuel, NeedsProfile, PaymentStyle } from "./types";

const MAKE_ALIASES: Record<string, string> = {
  toyota: "Toyota",
  honda: "Honda",
  mazda: "Mazda",
  hyundai: "Hyundai",
  kia: "Kia",
  subaru: "Subaru",
  ford: "Ford",
  chevy: "Chevrolet",
  chevrolet: "Chevrolet",
  tesla: "Tesla",
  bmw: "BMW",
};

const FEATURE_PATTERNS: Array<{ feature: Feature; pattern: RegExp }> = [
  { feature: "awd", pattern: /\b(awd|4wd|all[- ]wheel|four[- ]wheel)\b/i },
  { feature: "third_row", pattern: /\b(3rd|third)[- ]row|7[- ]seat|eight[- ]seat|8[- ]seat/i },
  { feature: "towing", pattern: /\b(tow|towing|hitch)\b/i },
  { feature: "carplay", pattern: /\b(carplay|android auto)\b/i },
  { feature: "leather", pattern: /\bleather\b/i },
  { feature: "sunroof", pattern: /\b(sunroof|moonroof)\b/i },
  { feature: "hybrid", pattern: /\bhybrid\b/i },
  { feature: "ev", pattern: /\b(ev|electric|bev)\b/i },
  { feature: "heated_seats", pattern: /\bheated seats?\b/i },
  { feature: "adaptive_cruise", pattern: /\b(adaptive cruise|acc)\b/i },
  { feature: "captain_chairs", pattern: /\bcaptain/i },
];

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

function toDollars(raw: string): number | null {
  const cleaned = raw.toLowerCase().replace(/,/g, "").replace(/\s/g, "");
  const value = cleaned.endsWith("k") ? Number(cleaned.slice(0, -1)) * 1000 : Number(cleaned);
  if (!Number.isFinite(value) || value < 1000) return null;
  return value;
}

export function parseBudget(text: string): { budgetOtd: number | null; monthlyBudget: number | null } {
  const monthly = text.match(/\$?\s?(\d{2,4})\s*(?:\/\s*mo|a month|per month|monthly)/i);
  const monthlyBudget = monthly ? Number(monthly[1]) : null;

  const dollar = text.match(/\$\s*(\d{2,3}(?:,\d{3})+|\d{4,6}|\d{2,3}\s*k)\b/i);
  const thousands = text.match(/\b(\d{2,3})\s*k\b/i);
  const labeled = text.match(
    /(?:under|below|budget(?: of)?|around|about|max(?:imum)?|otd|out[- ]the[- ]door)[^\d$]{0,16}\$?\s*(\d{2,3}(?:,\d{3})+|\d{4,6}|\d{2,3}\s*k)\b/i,
  );

  const budgetOtd = toDollars(dollar?.[1] ?? labeled?.[1] ?? (thousands ? `${thousands[1]}k` : ""));
  return { budgetOtd, monthlyBudget };
}

export function parseZip(text: string): string | null {
  const match = text.match(/\b(\d{5})\b/);
  return match ? match[1] : null;
}

export function parseCondition(text: string): Condition | null {
  if (/\b(cpo|certified)\b/i.test(text) && /\bnew\b/i.test(text)) return "new_or_cpo";
  if (/\b(cpo|certified)\b/i.test(text)) return "cpo";
  if (/\bnew\b/i.test(text) && /\bused\b/i.test(text)) return "any";
  if (/\bnew\b/i.test(text)) return "new";
  if (/\b(used|pre[- ]owned)\b/i.test(text)) return "used";
  return null;
}

export function parseBodyStyle(text: string): BodyStyle | null {
  if (/\b(minivan|sienna|odyssey|pacifica)\b/i.test(text)) return "minivan";
  if (/\b(truck|pickup|f-150|silverado|tacoma|tundra)\b/i.test(text)) return "truck";
  if (/\b(hatchback|civic hatch)\b/i.test(text)) return "hatchback";
  if (/\b(wagon|outback)\b/i.test(text)) return "wagon";
  if (/\b(sedan|camry|accord|model 3)\b/i.test(text)) return "sedan";
  if (/\b(suv|crossover|rav4|cr-v|cx-5|3[- ]row|third[- ]row)\b/i.test(text)) return "suv";
  return null;
}

export function parseFuel(text: string): Fuel | null {
  if (/\b(ev|electric|tesla|ioniq)\b/i.test(text)) return "ev";
  if (/\bhybrid\b/i.test(text)) return "hybrid";
  return null;
}

export function parsePayment(text: string): PaymentStyle | null {
  if (/\b(lease|leasing)\b/i.test(text)) return "lease";
  if (/\b(financ|loan|apr)\b/i.test(text)) return "finance";
  if (/\b(cash|paying cash)\b/i.test(text)) return "cash";
  return null;
}

export function parseFeatures(text: string): Feature[] {
  return FEATURE_PATTERNS.filter((item) => item.pattern.test(text)).map((item) => item.feature);
}

export function parseMakes(text: string): string[] {
  const found: string[] = [];
  for (const [alias, make] of Object.entries(MAKE_ALIASES)) {
    if (new RegExp(`\\b${alias}\\b`, "i").test(text)) found.push(make);
  }
  return unique(found);
}

export function parseTradeIn(text: string): string | null {
  const match = text.match(/\btrade(?:[- ]in)?\s+(?:a |an |my )?(.{3,40}?)(?:\.|,|$)/i);
  return match ? match[1].trim() : null;
}

export function parseDealBreakers(text: string): string[] {
  const breakers: string[] = [];
  if (/\bsalvage\b/i.test(text)) breakers.push("salvage or rebuilt title");
  if (/\bno\s+(?:flood|frame)\b/i.test(text)) breakers.push("flood or frame damage");
  if (/\bno\s+accidents?\b/i.test(text)) breakers.push("prior accidents");
  if (/\bno\s+tesla\b/i.test(text)) breakers.push("Tesla");
  return breakers;
}

export function mergeProfile(profile: NeedsProfile, text: string): NeedsProfile {
  const next: NeedsProfile = {
    ...profile,
    mustHaves: [...profile.mustHaves],
    niceToHaves: [...profile.niceToHaves],
    dealBreakers: [...profile.dealBreakers],
    preferredMakes: [...profile.preferredMakes],
    avoidedMakes: [...profile.avoidedMakes],
    notes: [...profile.notes],
    priorities: [...profile.priorities],
  };

  if (!next.rawBrief) next.rawBrief = text;
  else if (!next.rawBrief.includes(text)) next.notes.push(text);

  const { budgetOtd, monthlyBudget } = parseBudget(text);
  if (budgetOtd) next.budgetOtd = budgetOtd;
  if (monthlyBudget) next.monthlyBudget = monthlyBudget;

  const zip = parseZip(text);
  if (zip) {
    next.zip = zip;
    next.state = stateFromZip(zip);
  }

  const condition = parseCondition(text);
  if (condition) next.condition = condition;

  const body = parseBodyStyle(text);
  if (body) next.bodyStyle = body;

  const fuel = parseFuel(text);
  if (fuel) next.fuel = fuel;

  const payment = parsePayment(text);
  if (payment) next.paymentStyle = payment;

  const sentences = text.split(/(?<=[.!?])\s+|\n+/);
  for (const sentence of sentences) {
    const features = parseFeatures(sentence);
    if (!features.length) continue;
    if (/\b(must|need|require|have to)\b/i.test(sentence)) {
      next.mustHaves = unique([...next.mustHaves, ...features]);
    } else {
      next.niceToHaves = unique([
        ...next.niceToHaves,
        ...features.filter((feature) => !next.mustHaves.includes(feature)),
      ]);
    }
  }

  if (/\bawd\b/i.test(text) && /\b(must|need)\b/i.test(text) && !next.mustHaves.includes("awd")) {
    next.mustHaves.push("awd");
    next.drivetrain = "awd";
  }

  next.preferredMakes = unique([...next.preferredMakes, ...parseMakes(text)]);
  next.dealBreakers = unique([...next.dealBreakers, ...parseDealBreakers(text)]);

  const trade = parseTradeIn(text);
  if (trade) next.tradeIn = trade;

  if (!next.useCase) {
    if (/\b(family|kids|carpool)\b/i.test(text)) next.useCase = "family hauling";
    else if (/\b(commut)/i.test(text)) next.useCase = "commuting";
    else if (/\b(tow|work|jobsite)\b/i.test(text)) next.useCase = "work and towing";
    else if (text.length > 12) next.useCase = text.slice(0, 80);
  }

  next.priorities = buildPriorities(next);
  return next;
}

export function buildPriorities(profile: NeedsProfile): string[] {
  const priorities: string[] = [];
  if (profile.budgetOtd) priorities.push(`Stay near ${profile.budgetOtd.toLocaleString("en-US")} out the door`);
  if (profile.bodyStyle !== "any") priorities.push(`Body style: ${profile.bodyStyle}`);
  if (profile.condition !== "any") priorities.push(`Condition: ${profile.condition}`);
  for (const item of profile.mustHaves) priorities.push(`Must-have: ${item.replaceAll("_", " ")}`);
  for (const item of profile.niceToHaves.slice(0, 3)) priorities.push(`Nice-to-have: ${item.replaceAll("_", " ")}`);
  if (profile.dealBreakers.length) priorities.push(`Deal-breakers: ${profile.dealBreakers.join(", ")}`);
  return priorities;
}

export function missingDiscoveryFields(profile: NeedsProfile): string[] {
  const missing: string[] = [];
  if (!profile.budgetOtd && !profile.monthlyBudget) missing.push("budget");
  if (!profile.zip) missing.push("zip");
  if (profile.bodyStyle === "any" && !profile.useCase) missing.push("use");
  if (profile.condition === "any") missing.push("condition");
  return missing;
}

export function nextDiscoveryQuestion(profile: NeedsProfile): string | null {
  const missing = missingDiscoveryFields(profile);
  if (missing.includes("budget")) {
    return "What budget should I protect? An out-the-door number is best, but a monthly payment works too.";
  }
  if (missing.includes("zip")) {
    return "What ZIP code should I shop around? Tax, dealer fees, and distance all depend on it.";
  }
  if (missing.includes("use")) {
    return "How will you use the vehicle day to day? Commute, family, towing, or something else?";
  }
  if (missing.includes("condition")) {
    return "Are you open to new, used, and certified, or do you want to stay in one lane?";
  }
  if (!profile.mustHaves.length && !profile.niceToHaves.length) {
    return "Any must-haves or deal-breakers? Think AWD, third row, hybrid, CarPlay, or a hard no on certain brands.";
  }
  return null;
}

export function discoveryReady(profile: NeedsProfile): boolean {
  return Boolean((profile.budgetOtd || profile.monthlyBudget) && profile.zip && (profile.bodyStyle !== "any" || profile.useCase));
}
