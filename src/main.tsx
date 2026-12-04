import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisteredSW(swUrl) {
      window.dispatchEvent(new CustomEvent('courtside-sw-status', { detail: { status: 'Actief', scope: swUrl } }));
    },
    onRegisterError(err) {
      window.dispatchEvent(new CustomEvent('courtside-sw-status', { detail: { status: 'Fout', error: String(err) } }));
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
