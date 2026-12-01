import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Register scoped media-only Cache-First Service Worker in production builds
// so repeat visits serve optimized AVIF/WebP assets in <5ms from local Cache Storage.
if (
  import.meta.env.PROD &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator
) {
  window.addEventListener(
    'load',
    () => {
      void navigator.serviceWorker.register('/sw-media.js').catch(() => {
        // Ignore registration failures in restricted/private iframe contexts
      });
    },
    {once: true},
  );
}
