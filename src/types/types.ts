export type User = {
  user_id: number;
  user_name: string;
  email: string;
  profile_pic_url: string;
  plan_tier: string;
  is_deleted: number;
  role: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
};

// Subscription constants
export const FREE_TIER_RECIPE_LIMIT = 20;
export const PRO_TIER_PRICE = 7.99;

// Recipes copied into every new account so the dashboard isn't empty on first load
export const STARTER_RECIPE_IDS = [13, 51, 123];

export type SubscriptionInfo = {
  planTier: string;
  recipeCount: number;
  recipeLimit: number | null;
  canCreateRecipe: boolean;
  isAdmin?: boolean;
};

// Admin ticket tracker (ltc_tickets) — see docs/Tickets_Implementation_Guide.md
export type TicketType = "bug" | "feature";

export type Ticket = {
  id: number;
  ticket_name: string;
  ticket_body: string;
  ticket_type: TicketType;
  ready_to_implement: boolean;
  in_progress: boolean;
  completed: boolean;
  reviewed: boolean;
  archived: boolean;
  created_on: string; // ISO 8601 UTC (yyyy-MM-ddTHH:mm:ssZ)
  created_by: string;
  ready_on: string | null;
  completed_on: string | null;
  archived_on: string | null;
  agent_notes: string | null;
  agent_commit: string | null;
};

export type Category = {
  category_id: number;
  user_id: number;
  category_name: string;
  color_hex: string;
};

export type Recipe = {
  recipe_id: number;
  user_id: number;
  user_name: string;
  is_public: 0 | 1;
  is_created_by_user: 0 | 1;
  is_favorite: 0 | 1;
  category: string;
  name: string;
  servings: number;
  per_serving_calories: number;
  per_serving_protein_g: number;
  per_serving_fat_g: number;
  per_serving_carbs_g: number;
  per_serving_sugar_g: number;
  ingredients_json: Ingredients[];
  instructions_json: Instructions[];
  emoji: string;
  image_url: string | null;
  tags: string[];
  time: CookTime;
};

export type Ingredients = {
  name: string;
  quantity: number;
  unit: string;
  prep?: string;
  optional?: boolean;
  section: string;
};

export type Instructions = {
  step: number;
  text: string;
};

export type CookTime = {
  active_min: number;
  total_time: number;
};

export type UnitType = "volume" | "weight" | "count" | "other";

export type GroceryItem = {
  name: string; // normalized lowercase key
  displayName: string; // original casing for display
  quantity: number;
  unit: string;
  unitType: UnitType;
};

export type ExploreRecipe = Recipe & {
  creator_name: string;
  creator_profile_pic: string | null;
  click_count: number;
  add_count: number;
};

export type LandingRecipe = {
  recipe_id: number;
  name: string;
  image_url: string;
};

export type ExploreFilters = {
  search?: string;
  category?: string;
  calorieRange?:
    | "under300"
    | "300to500"
    | "500to750"
    | "750to1000"
    | "over1000";
  limit: number;
  offset?: number;
};

export const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export const MEALS = ["breakfast", "lunch", "dinner"] as const;

export type DayKey = (typeof DAYS)[number];
export type MealKey = (typeof MEALS)[number];

export type QuickLogEntry = {
  id: string;
  name: string;
  calories: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
  sugar_g: number | null;
};

export type MealSlotData = {
  recipeIds: number[];
  quickLogs?: QuickLogEntry[];
};

export type MealPlanData = {
  week: Record<DayKey, Record<MealKey, MealSlotData>>;
  snacks: MealSlotData;
};

// ---------- Daily Macro Tracker ----------

export const DAILY_SLOTS = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
] as const;

export type DailySlot = (typeof DAILY_SLOTS)[number];

export type DailyLogEntryKind = "recipe" | "manual" | "food";

// Which external food database an entry's macros came from (kind === "food").
// Single source today; widened when another provider is added.
export type FoodSource = "usda";

export type DailyLogEntry = {
  id: string;
  slot: DailySlot;
  kind: DailyLogEntryKind;
  recipe_id?: number;
  // Set when kind === "food": lets Recents de-dupe on stable food identity and
  // powers a future "re-use the database value" shortcut.
  food_source?: FoodSource;
  food_external_id?: string;
  name: string;
  servings: number;
  calories: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
  sugar_g: number | null;
  logged_at: string;
};

export type DailyLog = {
  log_date: string;
  entries: DailyLogEntry[];
  notes?: string;
};

export type MacroGoals = {
  calories: number | null;
  protein_g: number | null;
  fat_g: number | null;
  carbs_g: number | null;
};
