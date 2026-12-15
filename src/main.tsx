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
