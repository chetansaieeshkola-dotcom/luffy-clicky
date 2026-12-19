import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/pirata-one/400.css';
import '@fontsource-variable/nunito';
import './styles.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
