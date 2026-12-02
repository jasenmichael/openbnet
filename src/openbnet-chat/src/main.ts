import './styles/base.css';
import './themes/wc2bne.css';
import './themes/plain.css';
import { App } from './ui/app.ts';

const root = document.getElementById('app');
if (root) void new App(root).start();

// The app shell works offline once loaded. Not in development, and not inside the Android app, which ships it.
const capacitor = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
if (import.meta.env.PROD && 'serviceWorker' in navigator && !capacitor?.isNativePlatform?.() && location.protocol === 'https:') {
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
