import type { PlatformAdapter, GeoCoordinates } from './platform';

export const platform: PlatformAdapter = {
  storage: {
    getItem: async (key: string) => {
      try {
        return typeof window !== 'undefined' && window.localStorage
          ? window.localStorage.getItem(key)
          : null;
      } catch {
        return null;
      }
    },
    setItem: async (key: string, value: string) => {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
      }
    },
    removeItem: async (key: string) => {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    },
    getAllKeys: async () => {
      if (typeof window === 'undefined' || !window.localStorage) return [];
      const keys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key) keys.push(key);
      }
      return keys;
    },
  },

  getCurrentLocation: async (): Promise<GeoCoordinates | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return null;
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => resolve(null),
        { enableHighAccuracy: false, timeout: 8000 }
      );
    });
  },

  getIsOnline: async (): Promise<boolean> => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  },

  subscribeNetworkStatus: (onChange: (isOnline: boolean) => void) => {
    if (typeof window === 'undefined') return () => {};
    const handleOnline = () => onChange(true);
    const handleOffline = () => onChange(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  },

  copyText: async (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
    }
  },

  exportJsonFile: async (fileName: string, jsonContent: string): Promise<string> => {
    if (typeof document === 'undefined') {
      throw new Error('Export is unavailable in this environment.');
    }
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return `Downloaded ${fileName}`;
  },

  compressImageToBase64: async (url: string): Promise<string | null> => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const response = await fetch(url, { mode: 'cors', signal: controller.signal });
      clearTimeout(timeoutId);

      if (!response.ok) return null;
      const blob = await response.blob();
      if (blob.size > 500 * 1024) return null;

      const imageBitmap = await createImageBitmap(blob);
      const MAX_SIZE = 96;
      const canvas = document.createElement('canvas');
      canvas.width = MAX_SIZE;
      canvas.height = MAX_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      const scale = Math.min(MAX_SIZE / imageBitmap.width, MAX_SIZE / imageBitmap.height);
      const w = imageBitmap.width * scale;
      const h = imageBitmap.height * scale;
      const x = (MAX_SIZE - w) / 2;
      const y = (MAX_SIZE - h) / 2;
      ctx.drawImage(imageBitmap, x, y, w, h);

      const base64 = canvas.toDataURL('image/jpeg', 0.65);
      return base64.length < 15000 ? base64 : null;
    } catch {
      return null;
    }
  },
};
