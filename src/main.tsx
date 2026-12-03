import {createRoot} from 'react-dom/client';
import {SpeedInsights} from '@vercel/speed-insights/react';
import App from './App.tsx';
import {initPhotoWallBubbleAudioUnlock} from './utils/photoWallBubbleAudio.ts';
import './index.css';

initPhotoWallBubbleAudioUnlock();

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <SpeedInsights />
  </>,
);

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
