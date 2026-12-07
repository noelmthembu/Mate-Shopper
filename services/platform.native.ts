import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as Location from 'expo-location';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { PlatformAdapter, GeoCoordinates } from './platform';

export const platform: PlatformAdapter = {
  storage: {
    getItem: async (key: string) => AsyncStorage.getItem(key),
    setItem: async (key: string, value: string) => AsyncStorage.setItem(key, value),
    removeItem: async (key: string) => AsyncStorage.removeItem(key),
    getAllKeys: async () => {
      const keys = await AsyncStorage.getAllKeys();
      return [...keys];
    },
  },

  getCurrentLocation: async (): Promise<GeoCoordinates | null> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return null;

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
    } catch {
      return null;
    }
  },

  getIsOnline: async (): Promise<boolean> => {
    try {
      const state = await NetInfo.fetch();
      return Boolean(state.isConnected && state.isInternetReachable !== false);
    } catch {
      return true;
    }
  },

  subscribeNetworkStatus: (onChange: (isOnline: boolean) => void) => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      onChange(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return unsubscribe;
  },

  copyText: async (text: string) => {
    await Clipboard.setStringAsync(text);
  },

  exportJsonFile: async (fileName: string, jsonContent: string): Promise<string> => {
    const exportFile = new File(Paths.cache, fileName);
    exportFile.create({ overwrite: true });
    await exportFile.write(jsonContent);

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(exportFile.uri, {
        mimeType: 'application/json',
        dialogTitle: `Share ${fileName}`,
      });
      return `Shared ${fileName}`;
    }

    return `Saved export to ${exportFile.uri}`;
  },

  compressImageToBase64: async (url: string): Promise<string | null> => {
    const tempName = `shopmate_img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
    const tempFile = new File(Paths.cache, tempName);
    try {
      const downloaded = await File.downloadFileAsync(url, tempFile);
      const context = ImageManipulator.manipulate(downloaded.uri);
      const imageRef = await context.resize({ width: 96 }).renderAsync();
      const saved = await imageRef.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.65,
        base64: true,
      });

      if (!saved.base64) return null;
      const dataUri = `data:image/jpeg;base64,${saved.base64}`;
      return dataUri.length < 15000 ? dataUri : null;
    } catch {
      return null;
    } finally {
      try {
        if (tempFile.exists) {
          tempFile.delete();
        }
      } catch {
        // Ignore temp cleanup failures
      }
    }
  },
};
