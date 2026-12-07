import { ShoppingListSummary, StoreCache } from '../types';
import { platform } from './platform';

const CURRENT_LIST_KEY = 'shopmate_current_list';
const HISTORY_KEY = 'shopmate_history';
const STORE_CACHE_PREFIX = 'shopmate_cache_';

const buildStoreCacheKey = (name: string, location: string): string =>
  `${STORE_CACHE_PREFIX}${name}_${location}`.replace(/\s+/g, '_').toLowerCase();

export const saveCurrentList = async (summary: ShoppingListSummary): Promise<void> => {
  try {
    await platform.storage.setItem(CURRENT_LIST_KEY, JSON.stringify(summary));
  } catch (e) {
    console.error('Failed to save list to storage', e);
  }
};

export const loadCurrentList = async (): Promise<ShoppingListSummary | null> => {
  try {
    const data = await platform.storage.getItem(CURRENT_LIST_KEY);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    console.error('Failed to load list from storage', e);
    return null;
  }
};

export const saveToHistory = async (summary: ShoppingListSummary): Promise<void> => {
  try {
    const historyJSON = await platform.storage.getItem(HISTORY_KEY);
    const history: ShoppingListSummary[] = historyJSON ? JSON.parse(historyJSON) : [];
    const newHistory = [summary, ...history].slice(0, 50);
    await platform.storage.setItem(HISTORY_KEY, JSON.stringify(newHistory));
  } catch (e) {
    console.error('Failed to save history', e);
  }
};

export const loadHistory = async (): Promise<ShoppingListSummary[]> => {
  try {
    const data = await platform.storage.getItem(HISTORY_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
};

export const processCatalogImages = async (cache: StoreCache): Promise<StoreCache> => {
  const processedProducts = [...cache.products];
  const CONCURRENCY_LIMIT = 8;
  let currentIndex = 0;

  const worker = async () => {
    while (currentIndex < processedProducts.length) {
      const i = currentIndex++;
      if (i >= processedProducts.length) break;

      const product = processedProducts[i];
      if (product.logoUrl && !product.logoBase64) {
        const base64 = await platform.compressImageToBase64(product.logoUrl);
        if (base64) {
          processedProducts[i] = { ...product, logoBase64: base64 };
        }
      }
    }
  };

  const workers = Array.from(
    { length: Math.min(CONCURRENCY_LIMIT, processedProducts.length) },
    worker
  );
  await Promise.all(workers);

  return {
    ...cache,
    products: processedProducts,
  };
};

export const saveStoreCache = async (cache: StoreCache): Promise<void> => {
  try {
    const key = buildStoreCacheKey(cache.storeName, cache.location);
    const data = JSON.stringify(cache);
    await platform.storage.setItem(key, data);
    await platform.storage.setItem(`${STORE_CACHE_PREFIX}active`, data);
  } catch (e) {
    console.error('Failed to save store cache', e);
  }
};

export const loadActiveStoreCache = async (): Promise<StoreCache | null> => {
  try {
    const data = await platform.storage.getItem(`${STORE_CACHE_PREFIX}active`);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
};

export const loadStoreCache = async (name: string, location: string): Promise<StoreCache | null> => {
  try {
    const key = buildStoreCacheKey(name, location);
    const data = await platform.storage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
};

export const hasOfflineData = async (): Promise<boolean> => {
  const active = await platform.storage.getItem(`${STORE_CACHE_PREFIX}active`);
  return !!active;
};

export const isStoreCached = async (name: string, location: string): Promise<boolean> => {
  const key = buildStoreCacheKey(name, location);
  const item = await platform.storage.getItem(key);
  return !!item;
};

export const getCachedStores = async (): Promise<{ name: string; location: string; lastSynced: string }[]> => {
  const stores: { name: string; location: string; lastSynced: string }[] = [];
  const keys = await platform.storage.getAllKeys();
  for (const key of keys) {
    if (key.startsWith(STORE_CACHE_PREFIX) && !key.endsWith('active')) {
      try {
        const raw = await platform.storage.getItem(key);
        const cache = JSON.parse(raw || '{}');
        if (cache.storeName) {
          stores.push({
            name: cache.storeName,
            location: cache.location,
            lastSynced: cache.lastSynced,
          });
        }
      } catch {
        // Ignore malformed cache entries
      }
    }
  }
  return stores;
};

export const activateStoreCache = async (name: string, location: string): Promise<boolean> => {
  try {
    const key = buildStoreCacheKey(name, location);
    const data = await platform.storage.getItem(key);
    if (data) {
      await platform.storage.setItem(`${STORE_CACHE_PREFIX}active`, data);
      return true;
    }
  } catch (e) {
    console.error('Failed to activate store', e);
  }
  return false;
};

export const deleteStoreCache = async (name: string, location: string): Promise<void> => {
  try {
    const key = buildStoreCacheKey(name, location);
    await platform.storage.removeItem(key);

    const activeData = await platform.storage.getItem(`${STORE_CACHE_PREFIX}active`);
    if (activeData) {
      try {
        const activeCache = JSON.parse(activeData);
        if (activeCache.storeName === name && activeCache.location === location) {
          await platform.storage.removeItem(`${STORE_CACHE_PREFIX}active`);
        }
      } catch {
        // Ignore parse error
      }
    }
  } catch (e) {
    console.error('Failed to delete store cache', e);
  }
};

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
