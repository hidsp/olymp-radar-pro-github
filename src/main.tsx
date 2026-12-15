import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/golos-text';
import './styles.css';
import App from './App';
import { hydrateLiveCatalog } from './lib/live';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Живая база догружается после отрисовки: страница не ждёт сеть, счётчики обновляются событием.
void hydrateLiveCatalog();
window.addEventListener('online', () => void hydrateLiveCatalog());
window.setInterval(() => {
  if (navigator.onLine) void hydrateLiveCatalog();
}, 6 * 3600000);
import { refreshLibrary } from './lib/downloads';
void refreshLibrary().catch(() => {});
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
    document.documentElement.dataset.offline = 'unavailable';
  });
}
