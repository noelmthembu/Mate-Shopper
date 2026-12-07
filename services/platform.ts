export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface StorageBackend {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  getAllKeys: () => Promise<string[]>;
}

export interface PlatformAdapter {
  storage: StorageBackend;
  getCurrentLocation: () => Promise<GeoCoordinates | null>;
  getIsOnline: () => Promise<boolean>;
  subscribeNetworkStatus: (onChange: (isOnline: boolean) => void) => () => void;
  copyText: (text: string) => Promise<void>;
  exportJsonFile: (fileName: string, jsonContent: string) => Promise<string>;
  compressImageToBase64: (url: string) => Promise<string | null>;
}

export { platform } from './platform.web';
