import { Platform } from "react-native";
import {
  ShoppingListSummary,
  StoreSuggestion,
  StoreCache,
  ReconciliationResult,
} from "../types";

const getApiBaseUrl = (): string => {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (Platform.OS === "web") {
    return "";
  }
  if (Platform.OS === "android") {
    // Android emulator routes 10.0.2.2 to host machine's localhost:3000
    return "http://10.0.2.2:3000";
  }
  return "http://localhost:3000";
};

const postJson = async <T>(path: string, body: unknown): Promise<T> => {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path}`;
  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch (networkErr: any) {
    if (Platform.OS !== "web" && !process.env.EXPO_PUBLIC_API_URL) {
      throw new Error(
        `Cannot reach ShopMate server at ${url}. Set EXPO_PUBLIC_API_URL to your deployed server URL for physical Android devices.`
      );
    }
    throw new Error(networkErr?.message || "Network request failed.");
  }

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
