import {
  ShoppingListSummary,
  StoreSuggestion,
  StoreCache,
  ReconciliationResult,
} from "../types";

const postJson = async <T>(url: string, body: unknown): Promise<T> => {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      data && typeof data.error === "string"
        ? data.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as T;
};

export const searchStores = async (
  query: string,
  userLocation?: { lat: number; lng: number }
): Promise<StoreSuggestion[]> => {
  const data = await postJson<{ suggestions: StoreSuggestion[] }>("/api/stores/search", {
    query,
    userLocation,
  });
  return data.suggestions || [];
};

export const processUserRequest = async (
  currentSummary: ShoppingListSummary,
  userPrompt: string
): Promise<ShoppingListSummary> => {
  const data = await postJson<{ summary: ShoppingListSummary }>("/api/shopping-list/process", {
    currentSummary,
    userPrompt,
  });
  return data.summary;
};

export const reconcileListPrices = async (
  currentSummary: ShoppingListSummary
): Promise<ReconciliationResult> => {
  const data = await postJson<{ result: ReconciliationResult }>("/api/shopping-list/reconcile", {
    currentSummary,
  });
  return data.result;
};

export const generateStoreCatalog = async (
  storeName: string,
  location: string,
  category?: string
): Promise<StoreCache> => {
  const data = await postJson<{ cache: StoreCache }>("/api/stores/catalog", {
    storeName,
    location,
    category,
  });
  return data.cache;
};
