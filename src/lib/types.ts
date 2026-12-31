export type Stage = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Condition = "new" | "used" | "cpo" | "new_or_cpo" | "any";
export type BodyStyle =
  | "suv"
  | "truck"
  | "sedan"
  | "hatchback"
  | "minivan"
  | "coupe"
  | "wagon"
  | "any";
export type Fuel = "gas" | "hybrid" | "phev" | "ev" | "diesel" | "any";
export type Drivetrain = "fwd" | "rwd" | "awd" | "4wd" | "any";
export type PaymentStyle = "cash" | "finance" | "lease" | "undecided";

export type Feature =
  | "awd"
  | "third_row"
  | "towing"
  | "carplay"
  | "leather"
  | "sunroof"
  | "hybrid"
  | "ev"
  | "heated_seats"
  | "adaptive_cruise"
  | "backup_camera"
  | "captain_chairs";

export interface NeedsProfile {
  rawBrief: string;
  useCase: string;
  condition: Condition;
  bodyStyle: BodyStyle;
  fuel: Fuel;
  drivetrain: Drivetrain;
  budgetOtd: number | null;
  monthlyBudget: number | null;
  zip: string | null;
  state: string | null;
  radiusMiles: number;
  mustHaves: Feature[];
  niceToHaves: Feature[];
  dealBreakers: string[];
  preferredMakes: string[];
  avoidedMakes: string[];
  paymentStyle: PaymentStyle;
  tradeIn: string | null;
  notes: string[];
  priorities: string[];
}

export interface Dealer {
  id: string;
  name: string;
  city: string;
  state: string;
  zip: string;
  docFee: number;
  phone: string;
  email: string;
  website: string;
}

export interface VehicleListing {
  id: string;
  vin: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  bodyStyle: Exclude<BodyStyle, "any">;
  condition: Exclude<Condition, "any">;
  miles: number;
  fuel: Exclude<Fuel, "any">;
  drivetrain: Exclude<Drivetrain, "any">;
  features: Feature[];
  exteriorColor: string;
  msrp: number | null;
  askingPrice: number;
  daysOnMarket: number;
  dealerId: string;
  stockNumber: string;
}

export interface Incentive {
  id: string;
  make: string;
  model?: string;
  label: string;
  amount: number;
  appliesTo: Array<Exclude<Condition, "any">>;
  expires: string;
}

export interface InventoryQuery {
  make?: string;
  model?: string;
  condition?: Condition;
  bodyStyle?: BodyStyle;
  maxPrice?: number;
  zip?: string;
  radiusMiles?: number;
  limit?: number;
}

export interface InventoryProvider {
  id: string;
  label: string;
  search(query: InventoryQuery): Promise<VehicleListing[]>;
  getById(id: string): Promise<VehicleListing | null>;
  listDealers(): Promise<Dealer[]>;
  listIncentives(): Promise<Incentive[]>;
}

export interface Recommendation {
  rank: number;
  make: string;
  model: string;
  trim: string;
  year: number;
  listingId: string;
  headline: string;
  reasons: string[];
  fitScore: number;
}

export interface OtdBreakdown {
  askingPrice: number;
  docFee: number;
  taxableAmount: number;
  taxRate: number;
  salesTax: number;
  titleAndRegistration: number;
  incentives: number;
  incentiveLabels: string[];
  estimatedOtd: number;
}

export interface Offer {
  id: string;
  listing: VehicleListing;
  dealer: Dealer;
  otd: OtdBreakdown;
  distanceMiles: number | null;
  notes: string[];
}

export type DraftKind =
  | "initial_otd_request"
  | "round_robin"
  | "payment_redirect"
  | "call_redirect"
  | "trade_after_price";

export interface NegotiationDraft {
  id: string;
  kind: DraftKind;
  channel: "email";
  offerId: string;
  dealerName: string;
  to: string;
  subject: string;
  body: string;
  status: "draft" | "approved" | "edited";
}

export interface DealSummary {
  vehicleLabel: string;
  dealerName: string;
  vin: string;
  stockNumber: string;
  otd: OtdBreakdown;
  paymentStyle: PaymentStyle;
  tradeIn: string | null;
  fiNotes: string[];
  stips: string[];
  nextSteps: string[];
  disclaimer: string;
}

export interface HandoffPackage {
  summaryMarkdown: string;
  leadEmailSubject: string;
  leadEmailBody: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export interface SessionState {
  id: string;
  stage: Stage;
  messages: ChatMessage[];
  profile: NeedsProfile;
  recommendations: Recommendation[];
  offers: Offer[];
  selectedOfferId: string | null;
  drafts: NegotiationDraft[];
  dealSummary: DealSummary | null;
  handoff: HandoffPackage | null;
  inventorySource: string;
  llmEnabled: boolean;
  completeDiscovery: boolean;
}

export type ClientAction =
  | { type: "message"; text: string }
  | { type: "select_offer"; offerId: string }
  | { type: "update_draft"; draftId: string; body: string }
  | { type: "approve_draft"; draftId: string }
  | { type: "request_summary" }
  | { type: "accept_deal" }
  | { type: "walk_away" }
  | { type: "restart" };

export interface ChatResponse {
  session: SessionState;
  sampleData: boolean;
}
