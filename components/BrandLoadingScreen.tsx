import React from 'react';

type BrandLoadingScreenProps = { label?: string };

/** Branded, non-blocking-duration loader used only while route data is pending. */
export const BrandLoadingScreen: React.FC<BrandLoadingScreenProps> = ({ label = 'Loading Expro Group' }) => (
  <main className="expro-loading-screen" role="status" aria-live="polite" aria-label={label}>
    <div className="expro-loading-content">
      <div className="expro-loading-orbit" aria-hidden="true">
        <img src="/logo.png" alt="Expro Group" className="expro-loading-logo" />
      </div>
      <p className="expro-loading-label">{label}</p>
      <span className="sr-only">Please wait</span>
    </div>
  </main>
);
