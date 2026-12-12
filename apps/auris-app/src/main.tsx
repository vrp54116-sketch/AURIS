import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.js';
import './index.css';

const Entry =
  import.meta.env.DEV && location.search === '?gallery' ? (await import('./Gallery')).default : App;
const el = document.getElementById('root');
if (!el) throw new Error('Missing #root element');
createRoot(el).render(
  <StrictMode>
    <Entry />
  </StrictMode>,
);
