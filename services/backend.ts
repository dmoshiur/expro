import type { SiteConfig } from '../types';
import { SITE_CONFIG } from './siteContent';

/** Runtime configuration and direct email delivery only; this site has no content database. */
export const backend = {
  async getConfig(): Promise<SiteConfig> {
    try {
      const response = await fetch('/api/config');
      if (response.ok) return { ...SITE_CONFIG, ...(await response.json()) };
    } catch { /* Static defaults are available if the config endpoint is offline. */ }
    return SITE_CONFIG;
  },
  async sendMessage(message: { name: string; email: string; subject: string; message: string }): Promise<{ emailDelivered: boolean; notificationSent: boolean }> {
    const response = await fetch('/api/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || 'Message could not be sent. Please email us directly.');
    return { emailDelivered: Boolean(result.delivered), notificationSent: Boolean(result.delivered) };
  },
};
