export interface SiteConfig {
  websiteName: string;
  email: string;
  supportEmail: string;
  address: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

export interface AboutContent {
  introTitle: string;
  introText: string;
  chairmanName: string;
  chairmanMessage: string;
  mdName: string;
  mdMessage: string;
  coordinatorName: string;
  coordinatorMessage: string;
  vision: string;
  mission: string[];
}

export interface Company {
  id: number;
  name: string;
  slug: string;
  short_description: string;
  description: string;
}

export interface Product {
  id: number;
  name: string;
  category: string;
}
