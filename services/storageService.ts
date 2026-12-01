
import { ShoppingListSummary, StoreCache } from '../types';

const CURRENT_LIST_KEY = 'shopmate_current_list';
const HISTORY_KEY = 'shopmate_history';
const STORE_CACHE_PREFIX = 'shopmate_cache_';

export const saveCurrentList = (summary: ShoppingListSummary): void => {
  try {
    localStorage.setItem(CURRENT_LIST_KEY, JSON.stringify(summary));
  } catch (e) {
    console.error('Failed to save list to local storage', e);
  }
};

export const loadCurrentList = (): ShoppingListSummary | null => {
  try {
    const data = localStorage.getItem(CURRENT_LIST_KEY);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    console.error('Failed to load list from local storage', e);
    return null;
  }
};

export const saveToHistory = (summary: ShoppingListSummary): void => {
  try {
    const historyJSON = localStorage.getItem(HISTORY_KEY);
    const history: ShoppingListSummary[] = historyJSON ? JSON.parse(historyJSON) : [];
    
    // Add new summary to start of array, keep max 50
    const newHistory = [summary, ...history].slice(0, 50);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
  } catch (e) {
    console.error('Failed to save history', e);
  }
};

export const loadHistory = (): ShoppingListSummary[] => {
  try {
    const data = localStorage.getItem(HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
};

// --- Image Processing Utility for Offline Cache ---

/**
 * Downloads images from logoUrls, resizes them to a small square (96x96),
 * and converts to Base64 to store in localStorage.
 * Skips items that already have data or fail to download.
 */
export const processCatalogImages = async (cache: StoreCache): Promise<StoreCache> => {
    const processedProducts = [...cache.products];
    const MAX_SIZE = 96; // px (higher quality for high-DPI screens, still small file size)
    const TIMEOUT_MS = 2000; // Snappy 2s timeout per image

    // Run up to 12 image downloads and Canvas conversions in parallel to prevent bottlenecks
    const CONCURRENCY_LIMIT = 12;
    let currentIndex = 0;

    const worker = async () => {
        while (currentIndex < processedProducts.length) {
            const i = currentIndex++;
            if (i >= processedProducts.length) break;

            const product = processedProducts[i];
            if (product.logoUrl && !product.logoBase64) {
                try {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

                    const response = await fetch(product.logoUrl, { 
                        mode: 'cors',
                        signal: controller.signal
                    });
                    clearTimeout(timeoutId);

                    if (!response.ok) continue;

                    const blob = await response.blob();
                    if (blob.size > 500 * 1024) continue; // Skip huge source images > 500KB

                    const imageBitmap = await createImageBitmap(blob);

                    // Resize via Canvas
                    const canvas = document.createElement('canvas');
                    canvas.width = MAX_SIZE;
                    canvas.height = MAX_SIZE;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) continue;

                    // Aspect ratio preserve: fit within square
                    const scale = Math.min(MAX_SIZE / imageBitmap.width, MAX_SIZE / imageBitmap.height);
                    const w = imageBitmap.width * scale;
                    const h = imageBitmap.height * scale;
                    const x = (MAX_SIZE - w) / 2;
                    const y = (MAX_SIZE - h) / 2;

                    ctx.drawImage(imageBitmap, x, y, w, h);

                    // Convert to JPEG base64 (0.65 quality is superb balance and extremely lightweight)
                    const base64 = canvas.toDataURL('image/jpeg', 0.65);
                    
                    if (base64.length < 15000) { 
                        processedProducts[i] = { ...product, logoBase64: base64 };
                    }
                } catch (err) {
                    // Ignore download errors (CORS, 404, timeout)
                    // The online URL will still work in the UI if network is available
                }
            }
        }
    };

    const workers = Array.from({ length: Math.min(CONCURRENCY_LIMIT, processedProducts.length) }, worker);
    await Promise.all(workers);

    return {
        ...cache,
        products: processedProducts
    };
};

// --- Offline Cache Methods ---

export const saveStoreCache = (cache: StoreCache): void => {
  try {
    // We normalize the key to store_name + location to support multiple stores
    const key = `${STORE_CACHE_PREFIX}${cache.storeName}_${cache.location}`.replace(/\s+/g, '_').toLowerCase();
    const data = JSON.stringify(cache);
    localStorage.setItem(key, data);
    
    // Also save as "active_cache" for quick lookup
    localStorage.setItem(`${STORE_CACHE_PREFIX}active`, data);
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
        console.error("Storage limit exceeded! Unable to save offline data. Try deleting old stores.");
    }
    console.error('Failed to save store cache', e);
  }
};

export const loadActiveStoreCache = (): StoreCache | null => {
  try {
    const data = localStorage.getItem(`${STORE_CACHE_PREFIX}active`);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    return null;
  }
};

export const loadStoreCache = (name: string, location: string): StoreCache | null => {
    try {
        const key = `${STORE_CACHE_PREFIX}${name}_${location}`.replace(/\s+/g, '_').toLowerCase();
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    } catch (e) {
        return null;
    }
};

export const hasOfflineData = (): boolean => {
  return !!localStorage.getItem(`${STORE_CACHE_PREFIX}active`);
};

export const isStoreCached = (name: string, location: string): boolean => {
    const key = `${STORE_CACHE_PREFIX}${name}_${location}`.replace(/\s+/g, '_').toLowerCase();
    return !!localStorage.getItem(key);
};

export const getCachedStores = (): {name: string, location: string, lastSynced: string}[] => {
  const stores = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(STORE_CACHE_PREFIX) && !key.endsWith('active')) {
      try {
        const cache = JSON.parse(localStorage.getItem(key) || '{}');
        if (cache.storeName) {
            stores.push({
                name: cache.storeName,
                location: cache.location,
                lastSynced: cache.lastSynced
            });
        }
      } catch(e) {}
    }
  }
  return stores;
};

export const activateStoreCache = (name: string, location: string): boolean => {
    try {
        const key = `${STORE_CACHE_PREFIX}${name}_${location}`.replace(/\s+/g, '_').toLowerCase();
        const data = localStorage.getItem(key);
        if (data) {
            localStorage.setItem(`${STORE_CACHE_PREFIX}active`, data);
            return true;
        }
    } catch (e) {
        console.error("Failed to activate store", e);
    }
    return false;
};

export const deleteStoreCache = (name: string, location: string): void => {
    try {
        const key = `${STORE_CACHE_PREFIX}${name}_${location}`.replace(/\s+/g, '_').toLowerCase();
        localStorage.removeItem(key);
        
        // Also remove active store cache if it matches the deleted store
        const activeData = localStorage.getItem(`${STORE_CACHE_PREFIX}active`);
        if (activeData) {
            try {
                const activeCache = JSON.parse(activeData);
                if (activeCache.storeName === name && activeCache.location === location) {
                    localStorage.removeItem(`${STORE_CACHE_PREFIX}active`);
                }
            } catch (e) {}
        }
    } catch (e) {
        console.error("Failed to delete store cache", e);
    }
};

// Initial state factory if nothing exists
export const createInitialState = (): ShoppingListSummary => ({
  store: { name: '', location: '' },
  items: [],
  subtotal: 0,
  budget: 0,
  remaining: 0,
  thresholdState: 'ok',
  alerts: [],
  alternatives: [],
  cachedStale: false,
});
