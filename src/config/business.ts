export const MIN_PREPARATION_DAYS = 4;
export const MIN_PREPARATION_HOURS = MIN_PREPARATION_DAYS * 24; // 96 hours

export function getEarliestDeliveryDate(referenceDate: Date = new Date()): string {
  const target = new Date(referenceDate.getTime() + MIN_PREPARATION_DAYS * 24 * 60 * 60 * 1000);
  return target.toISOString().split('T')[0];
}

export const PREPARATION_NOTICE_MESSAGE = `Standard bakery preparation: Minimum ${MIN_PREPARATION_DAYS}-day advance cycle (${MIN_PREPARATION_HOURS} hours notice) required for handcrafted custom cake builds`;

export const BUSINESS = {
  name: 'Cakelytix',
  currency: 'LKR',
  locale: 'en-LK',
  adminEmail: 'admin@cakelytix.com',
  phone: '076 386 1875',
  phoneHref: '+94763861875',
  hours: 'Daily, 8:00 AM – 8:00 PM',
  deliveryArea: 'Trincomalee District',
  address: 'Trincomalee District, Sri Lanka',
  demoMode: true,
  minAdvanceDays: MIN_PREPARATION_DAYS,
  minAdvanceHours: MIN_PREPARATION_HOURS,
} as const;

export const DESIGN_PRICE_MULTIPLIER = 180;
export const formatCurrency = (amount: number | null | undefined) =>
  amount === null || amount === undefined
    ? 'Price pending'
    : `Rs. ${Math.round(Number(amount) || 0).toLocaleString(BUSINESS.locale)}`;
export const formatDesignAddon = (amount: number) => formatCurrency(amount * DESIGN_PRICE_MULTIPLIER);
