import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/routes/routes.jsx';
import './shared/styles/styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode><App /></StrictMode>,
);
