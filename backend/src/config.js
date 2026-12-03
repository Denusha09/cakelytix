const business = Object.freeze({
  name: process.env.BUSINESS_NAME || 'Cakelytix',
  currency: process.env.BUSINESS_CURRENCY || 'LKR',
  adminEmail: process.env.ADMIN_EMAIL || 'admin@cakelytix.com',
  phone: process.env.BUSINESS_PHONE || '0763861875',
  openingHours: process.env.OPENING_HOURS || 'Daily, 8:00 AM - 8:00 PM',
  deliveryArea: process.env.DELIVERY_AREA || 'Trincomalee District',
  paymentRequired: true,
  emailNotifications: true,
  smsNotifications: true,
  publicWebsite: true,
  demoMode: process.env.DEMO_MODE === 'true',
  minLeadTimeDays: 4,
  preparationNoticeHours: 96,
});

module.exports = { business };
