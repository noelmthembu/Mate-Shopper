
export type PriorityLevel = 'essential' | 'high' | 'normal' | 'low';
export type PriceSource = 'store_api' | 'local_cache' | 'user_input';
export type PriceConfidence = 'High' | 'Medium' | 'Low';
export type ThresholdState = 'ok' | 'warning' | 'critical';

export interface ShoppingListItem {
  itemId: string;
  name: string;
  brand?: string;
  quantity: number;
  unit?: string;
  category: string[];
  priority: PriorityLevel;
  price: number;
  unitPrice?: number;
  currency: string;
  priceSource: PriceSource;
  priceConfidence: PriceConfidence;
  lastUpdated: string;
  logoUrl?: string;     // URL from web
  logoBase64?: string;  // Cached offline image data
  
  // Specials & Discounts
  specialPrice?: number;
  discountLabel?: string; // e.g., "Buy 2 Get 1 Free", "Xtra Savings"
  requiresLoyaltyCard?: boolean;
}

export interface StoreInfo {
  name: string;
  location: string;
}

export interface AlternativeItem {
  forItemId: string;
  altItem: ShoppingListItem;
  savings: number;
  savingsPercent: number;
  sameStore: boolean;
  reason?: string;
}

export interface ShoppingListSummary {
  store: StoreInfo;
  items: ShoppingListItem[];
  subtotal: number;
  budget: number;
  remaining: number;
  thresholdState: ThresholdState;
  alerts: string[];
  alternatives: AlternativeItem[];
  cachedStale: boolean;
  thoughtSteps?: string[];
}

export interface StoreSuggestion {
  name: string;
  location: string;
  placeId?: string;
}

// --- Offline Capabilities ---

export interface ProductCatalogItem {
  id: string;
  name: string;
  brand: string;
  price: number;
  unit: string;
  unitPrice: number;
  category: string[];
  tags: string[]; // e.g. "house_brand", "premium"
  logoUrl?: string;
  logoBase64?: string;
  
  // Specials & Discounts
  specialPrice?: number;
  discountLabel?: string;
  requiresLoyaltyCard?: boolean;
}

export interface StoreCache {
  storeName: string;
  location: string;
  lastSynced: string;
  products: ProductCatalogItem[];
}

// --- Reconciliation ---

export interface PriceChange {
  itemId: string;
  name: string;
  oldPrice: number;
  newPrice: number;
  diff: number; // new - old
}

export interface ReconciliationResult {
  newSummary: ShoppingListSummary;
  changes: PriceChange[];
  netBudgetImpact: number;
}

// Helper types for UI state
export interface AppState {
  summary: ShoppingListSummary;
  isLoading: boolean;
  error: string | null;
  history: ShoppingListSummary[];
}
