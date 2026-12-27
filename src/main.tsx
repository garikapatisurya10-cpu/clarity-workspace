import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

// Inside the native Tauri desktop app, assets are already bundled locally.
// Unregister any PWA Service Worker so updates never serve stale cached JS/CSS in WKWebView.
if (typeof window !== 'undefined' && '__TAURI__' in window) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) void reg.unregister();
      })
      .catch(() => {});
  }
  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => {
        for (const k of keys) void caches.delete(k);
      })
      .catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
