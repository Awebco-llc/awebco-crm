export const WEBSITE_ECOMMERCE_STORE = { id: 'ecommerce-store', label: 'E-commerce store', price: 2500 } as const;

export const WEBSITE_ADD_ONS = [
  { id: 'media-package', label: 'Media package', price: 1000, catalogProductName: 'Media Package' },
  { id: 'search-function', label: 'Search function', price: 500 },
  { id: 'payment-integration', label: 'Payment integration', price: 500 },
  { id: 'directory-listings', label: 'Directory listings', price: 2000 },
  { id: 'members-area', label: 'Members area', price: 2500 },
  { id: 'social-media-feed', label: 'Social media feed', price: 500 },
  WEBSITE_ECOMMERCE_STORE,
  { id: 'crm-integration', label: 'CRM integration', price: 500 },
  { id: 'ada-compliance', label: 'ADA compliance', price: 200, catalogProductName: 'WCAG 2.1 AA ADA Compliance' },
  { id: 'ada-tools', label: 'ADA tools', price: 100, catalogProductName: 'ADA Tool Widget' },
] as const;

export type WebsiteAddOn = (typeof WEBSITE_ADD_ONS)[number];

export const formatWebsitePrice = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  trailingZeroDisplay: 'stripIfInteger',
}).format;
