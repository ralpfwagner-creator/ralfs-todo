import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import * as dbx from './dropbox';
import { store } from './store';
import './styles.css';

registerSW({ immediate: true });

async function start() {
  let startupError: string | undefined;
  try {
    await dbx.handleRedirect();
  } catch (e) {
    startupError = (e as Error).message;
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App startupError={startupError} />
    </StrictMode>,
  );

  // Abgleich: beim Start, alle 30 s (wenn sichtbar), beim Zurückkehren und wenn wieder online
  void store.sync();
  setInterval(() => document.visibilityState === 'visible' && store.sync(), 30_000);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && store.sync());
  window.addEventListener('online', () => store.sync());
}

void start();
