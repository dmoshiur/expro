import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Preserve direct deep links even though the existing app uses HashRouter.
// Hosting platforms serve the SPA for this path, then this maps it into the
// router's URL space (including public deep links such as /companies/:slug).
if (!window.location.hash && window.location.pathname !== '/') {
  window.history.replaceState(null, '', `/#${window.location.pathname}${window.location.search}`);
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error("Could not find root element");

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
