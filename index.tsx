if (typeof globalThis !== 'undefined' && !('global' in globalThis)) {
  (globalThis as Record<string, unknown>).global = globalThis;
}

import { AppRegistry } from 'react-native';
import App from './App';
import './index.css';

AppRegistry.registerComponent('ShopMate', () => App);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Could not find root element to mount to');
}

type RootTagParam = Parameters<typeof AppRegistry.runApplication>[1]['rootTag'];

AppRegistry.runApplication('ShopMate', {
  initialProps: {},
  rootTag: rootElement as unknown as RootTagParam,
});