import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;

    if (import.meta.env.PROD) {
      const swUrl = `${normalizedBase}sw.js`;
      navigator.serviceWorker
        .register(swUrl, {scope: normalizedBase, updateViaCache: 'none'})
        .then((registration) => registration.update())
        .catch(() => {
          // Ignore service worker registration errors
        });
    } else {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => Promise.all(registrations.map((reg) => reg.unregister())))
        .catch(() => {
          // Ignore
        });
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
