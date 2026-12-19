import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito';
import './styles.css';
import type { Annotation } from './types';
import { bridge } from './lib/desktop';
import { Overlay } from './components/Overlay';

function OverlayApp() {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!bridge) {
      setReady(true);
      return undefined;
    }
    bridge
      .getOverlayData()
      .then((data) => {
        if (alive) {
          setAnnotations(Array.isArray(data?.annotations) ? data.annotations : []);
          setReady(true);
        }
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!ready) return null;

  return (
    <Overlay
      annotations={annotations}
      onClose={() => {
        void bridge?.closeOverlay();
      }}
    />
  );
}

createRoot(document.getElementById('overlay-root')!).render(
  <StrictMode>
    <OverlayApp />
  </StrictMode>,
);
