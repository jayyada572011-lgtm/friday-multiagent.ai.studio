import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { SelfHealingBoundary } from './components/SelfHealingBoundary.tsx';
import './index.css';

// Register Service Worker for Android / iOS / Desktop PWA installability and offline support
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <SelfHealingBoundary>
    <App />
  </SelfHealingBoundary>
);
