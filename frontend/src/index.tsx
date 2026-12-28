import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Toaster from './Components/Toast/Toaster';
import './index.css';
import './i18n';
const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);
root.render(
  <React.StrictMode>
    <App />
    <Toaster />
  </React.StrictMode>
);
