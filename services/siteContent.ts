import type { AboutContent, Company, Product, SiteConfig } from '../types';

declare global { interface Window { __EXPRO_CONFIG__?: Partial<SiteConfig> } }

export const SITE_CONFIG: SiteConfig = {
  websiteName: 'Expro Group',
  email: 'info@exprogroup.com',
  supportEmail: 'info@exprogroup.com',
  address: 'Dhaka, Bangladesh',
  maintenanceMode: false,
  maintenanceMessage: 'We are improving our website. Please check back soon.',
};
if (typeof window !== 'undefined') Object.assign(SITE_CONFIG, window.__EXPRO_CONFIG__ || {});

export const ABOUT_CONTENT: AboutContent = {
  introTitle: 'A group built for lasting progress',
  introText: 'Expro Group is committed to building sustainable businesses, creating opportunity and contributing to the communities we serve. Our work is guided by practical thinking, responsible leadership and a long-term view of value.',
  chairmanName: 'Md. Motaher Hossain',
  chairmanMessage: 'We believe progress is strongest when it is built with integrity, care and a clear responsibility to people and the nation.',
  mdName: 'Md. Hashan Sofiul Karir',
  mdMessage: 'Our focus is to strengthen our organization through thoughtful planning, capable teams and a consistent commitment to quality.',
  coordinatorName: 'Md. Abdul Mottalib',
  coordinatorMessage: 'We work to turn shared priorities into clear, coordinated action across the organization.',
  vision: 'To be a trusted and responsible group creating enduring value for Bangladesh.',
  mission: ['Build with integrity', 'Create meaningful opportunity', 'Serve customers responsibly', 'Invest for the long term'],
};

// Content is intentionally authored in code: no starter companies, admin panel, or database.
export const COMPANIES: Company[] = [];
export const PRODUCTS: Product[] = [];
