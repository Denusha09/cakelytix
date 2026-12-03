const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config();
const defaultPool = require('./db');
const { hashPassword } = require('./auth');
const { encryptPII } = require('./privacy');
const { calculateDesignPriceBreakdown } = require('./design-pricing');

const demoAccounts = [
  { name: 'Cakelytix Administrator', email: 'admin@cakelytix.com', role: 'admin' },
  { name: 'Cakelytix Bakery Staff', email: 'staff@cakelytix.com', role: 'staff' },
  { name: 'Cakelytix Delivery Partner', email: 'delivery@cakelytix.com', role: 'delivery_partner' },
];

const demoCustomers = [
  {
    name: 'Kisho Jeyapragash',
    email: 'kishojeyapragash@gmail.com',
    role: 'customer',
    phone: '+94771234560',
    address: 'No. 15 Inner Harbour Road, Trincomalee',
  },
  {
    name: 'Nimasha Perera',
    email: 'nimasha.perera@gmail.com',
    role: 'customer',
    phone: '+94771234567',
    address: 'No. 42 Galle Road, Kollupitiya, Colombo 03',
  },
  {
    name: 'Anura Senanayake',
    email: 'anura.senanayake@gmail.com',
    role: 'customer',
    phone: '+94712345678',
    address: '18 Inner Harbour Road, Trincomalee',
  },
  {
    name: 'Dilani Wickramasinghe',
    email: 'dilani.wick@gmail.com',
    role: 'customer',
    phone: '+94763456789',
    address: '75 Flower Road, Cinnamon Gardens, Colombo 07',
  },
  {
    name: 'Mohamed Rizwan',
    email: 'm.rizwan@gmail.com',
    role: 'customer',
    phone: '+94754567890',
    address: '102 Dockyard Road, Trincomalee',
  },
  {
    name: 'Tharindu Fernando',
    email: 'tharindu.fernando@gmail.com',
    role: 'customer',
    phone: '+94725678901',
    address: '25/4 Havelock Road, Colombo 05',
  },
  {
    name: 'Priyanka Jayawardena',
    email: 'priyanka.j@gmail.com',
    role: 'customer',
    phone: '+94786789012',
    address: '88 Kandy Road, Kadawatha',
  },
  {
    name: 'Suren Ratnayake',
    email: 'suren.ratnayake@gmail.com',
    role: 'customer',
    phone: '+94707890123',
    address: '5 Post Office Road, Trincomalee',
  },
];

const demoInventoryItems = [
  { name: 'Superfine Wheat Cake Flour', category: 'baking', quantity: 65.0, unit: 'kg', min_threshold: 20.0 },
  { name: 'Pure Unsalted Dairy Butter', category: 'dairy', quantity: 24.0, unit: 'kg', min_threshold: 12.0 },
  { name: 'Belgian Dutch-Processed Cocoa', category: 'baking', quantity: 11.0, unit: 'kg', min_threshold: 6.0 },
  { name: 'White Fondant & Icing Sugar', category: 'icing', quantity: 18.0, unit: 'kg', min_threshold: 10.0 },
  { name: 'Heavy Cream & Mascarpone', category: 'dairy', quantity: 25.0, unit: 'liters', min_threshold: 8.0 },
  { name: 'Bakery Delivery Boxes', category: 'packaging', quantity: 28.0, unit: 'pcs', min_threshold: 15.0 },
  { name: 'Dowel Rods & Cake Drums', category: 'packaging', quantity: 38.0, unit: 'pcs', min_threshold: 20.0 },
  { name: 'Pure Madagascar Vanilla Extract', category: 'baking', quantity: 3.5, unit: 'liters', min_threshold: 1.5 },
  { name: '24K Edible Gold & Silver Leaf', category: 'decorations', quantity: 45.0, unit: 'sheets', min_threshold: 20.0 },
  { name: 'Celebration Candles & Sticks', category: 'decorations', quantity: 70.0, unit: 'packs', min_threshold: 30.0 },
  { name: 'Organic Almond Flour & Meal', category: 'baking', quantity: 14.0, unit: 'kg', min_threshold: 8.0 },
  { name: 'Natural Royal Food Colouring Set', category: 'icing', quantity: 22.0, unit: 'sets', min_threshold: 10.0 },
];

const demoDesignTemplates = [
  {
    name: 'Ivory Wedding Pearl',
    ownerEmail: 'kishojeyapragash@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Ivory Wedding Pearl',
      occasion: 'wedding',
      weightKg: 2.5,
      tiers: [
        { id: 'tier-1-ivory', shape: 'round', diameter: 10, height: 0.52, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
        { id: 'tier-2-ivory', shape: 'round', diameter: 8, height: 0.52, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
        { id: 'tier-3-ivory', shape: 'round', diameter: 6, height: 0.52, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
      ],
      decorations: [
        { id: 'dec-1', assetId: 'flower', tierId: 'tier-3-ivory', position: { x: 0.45, y: 0.08, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#ffffff' },
        { id: 'top-1', assetId: 'star', tierId: 'tier-3-ivory', position: { x: 0, y: 0.2, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1.2, color: '#d4a03a' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'wedding', cakeStand: 'silver', isRotating: true, lightingMode: 'wedding' },
    },
  },
  {
    name: 'Double Chocolate Ganache Deluxe',
    ownerEmail: 'nimasha.perera@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Double Chocolate Ganache Deluxe',
      occasion: 'birthday',
      weightKg: 2,
      tiers: [
        { id: 'tier-1-choc', shape: 'round', diameter: 9, height: 0.52, spongeFlavorId: 'chocolate', fillingId: 'chocolate', frosting: { typeId: 'ganache', color: '#3b1d11', textureId: 'rustic', accentColor: '#eab308' } },
        { id: 'tier-2-choc', shape: 'round', diameter: 7, height: 0.52, spongeFlavorId: 'chocolate', fillingId: 'chocolate', frosting: { typeId: 'ganache', color: '#3b1d11', textureId: 'rustic', accentColor: '#eab308' } },
      ],
      decorations: [
        { id: 'dec-choc-1', assetId: 'star', tierId: 'tier-2-choc', position: { x: 0.4, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#eab308' },
        { id: 'top-choc-1', assetId: 'balloon', tierId: 'tier-2-choc', position: { x: 0, y: 0.2, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1.2, color: '#fbbf24' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: true, glutenFree: false },
      presentation: { backdrop: 'party', cakeStand: 'gold', isRotating: true, lightingMode: 'studio' },
    },
  },
  {
    name: 'Zesty Lemon Blueberry Tiered',
    ownerEmail: 'anura.senanayake@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Zesty Lemon Blueberry Tiered',
      occasion: 'celebration',
      weightKg: 1.8,
      tiers: [
        { id: 'tier-1-lemon', shape: 'round', diameter: 8.5, height: 0.5, spongeFlavorId: 'lemon', fillingId: 'lemon', frosting: { typeId: 'buttercream', color: '#fef08a', textureId: 'ombre', accentColor: '#3b82f6' } },
        { id: 'tier-2-lemon', shape: 'round', diameter: 6.5, height: 0.5, spongeFlavorId: 'lemon', fillingId: 'lemon', frosting: { typeId: 'buttercream', color: '#fef08a', textureId: 'smooth', accentColor: '#3b82f6' } },
      ],
      decorations: [
        { id: 'dec-lemon-1', assetId: 'heart', tierId: 'tier-2-lemon', position: { x: 0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#3b82f6' },
        { id: 'dec-lemon-2', assetId: 'flower', tierId: 'tier-2-lemon', position: { x: -0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#facc15' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'garden', cakeStand: 'white', isRotating: true, lightingMode: 'outdoor' },
    },
  },
  {
    name: 'Red Velvet Cream Cheese Celebration',
    ownerEmail: 'dilani.wick@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Red Velvet Cream Cheese Celebration',
      occasion: 'anniversary',
      weightKg: 2,
      tiers: [
        { id: 'tier-1-rv', shape: 'heart', diameter: 9, height: 0.55, spongeFlavorId: 'red-velvet', fillingId: 'vanilla', frosting: { typeId: 'cream-cheese', color: '#ffffff', textureId: 'marble', accentColor: '#991b1b' } },
        { id: 'tier-2-rv', shape: 'heart', diameter: 7, height: 0.55, spongeFlavorId: 'red-velvet', fillingId: 'vanilla', frosting: { typeId: 'cream-cheese', color: '#ffffff', textureId: 'smooth', accentColor: '#991b1b' } },
      ],
      decorations: [
        { id: 'dec-rv-1', assetId: 'flower', tierId: 'tier-2-rv', position: { x: 0.4, y: 0.12, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#be123c' },
        { id: 'top-rv-1', assetId: 'heart', tierId: 'tier-2-rv', position: { x: 0, y: 0.22, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1.3, color: '#dc2626' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'romantic', cakeStand: 'silver', isRotating: true, lightingMode: 'warm' },
    },
  },
  {
    name: 'Golden Caramel Butterscotch Drip',
    ownerEmail: 'm.rizwan@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Golden Caramel Butterscotch Drip',
      occasion: 'birthday',
      weightKg: 1.8,
      tiers: [
        { id: 'tier-1-caramel', shape: 'round', diameter: 8, height: 0.52, spongeFlavorId: 'vanilla', fillingId: 'caramel', frosting: { typeId: 'buttercream', color: '#fef3c7', textureId: 'smooth', accentColor: '#b45309' } },
        { id: 'tier-2-caramel', shape: 'round', diameter: 6, height: 0.52, spongeFlavorId: 'vanilla', fillingId: 'caramel', frosting: { typeId: 'buttercream', color: '#fef3c7', textureId: 'smooth', accentColor: '#b45309' } },
      ],
      decorations: [
        { id: 'dec-caramel-1', assetId: 'star', tierId: 'tier-2-caramel', position: { x: 0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#d97706' },
        { id: 'top-caramel-1', assetId: 'star', tierId: 'tier-2-caramel', position: { x: 0, y: 0.2, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1.2, color: '#b45309' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'studio', cakeStand: 'gold', isRotating: true, lightingMode: 'studio' },
    },
  },
  {
    name: 'Wild Berry Vanilla Tiered',
    ownerEmail: 'tharindu.fernando@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Wild Berry Vanilla Tiered',
      occasion: 'wedding',
      weightKg: 3,
      tiers: [
        { id: 'tier-1-berry', shape: 'round', diameter: 10, height: 0.52, spongeFlavorId: 'strawberry', fillingId: 'strawberry', frosting: { typeId: 'buttercream', color: '#fdf2f8', textureId: 'smooth', accentColor: '#db2777' } },
        { id: 'tier-2-berry', shape: 'round', diameter: 8, height: 0.52, spongeFlavorId: 'strawberry', fillingId: 'strawberry', frosting: { typeId: 'buttercream', color: '#fdf2f8', textureId: 'smooth', accentColor: '#db2777' } },
        { id: 'tier-3-berry', shape: 'round', diameter: 6, height: 0.52, spongeFlavorId: 'strawberry', fillingId: 'strawberry', frosting: { typeId: 'buttercream', color: '#fdf2f8', textureId: 'smooth', accentColor: '#db2777' } },
      ],
      decorations: [
        { id: 'dec-berry-1', assetId: 'butterfly', tierId: 'tier-3-berry', position: { x: 0.4, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#ec4899' },
        { id: 'dec-berry-2', assetId: 'flower', tierId: 'tier-3-berry', position: { x: -0.4, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#f43f5e' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'wedding', cakeStand: 'silver', isRotating: true, lightingMode: 'wedding' },
    },
  },
  {
    name: 'Espresso Mocha Truffle Tiered',
    ownerEmail: 'priyanka.j@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Espresso Mocha Truffle Tiered',
      occasion: 'corporate',
      weightKg: 2.2,
      tiers: [
        { id: 'tier-1-espresso', shape: 'square', diameter: 9, height: 0.55, spongeFlavorId: 'chocolate', fillingId: 'chocolate', frosting: { typeId: 'ganache', color: '#451a03', textureId: 'rustic', accentColor: '#ca8a04' } },
        { id: 'tier-2-espresso', shape: 'square', diameter: 7, height: 0.55, spongeFlavorId: 'chocolate', fillingId: 'chocolate', frosting: { typeId: 'ganache', color: '#451a03', textureId: 'rustic', accentColor: '#ca8a04' } },
      ],
      decorations: [
        { id: 'top-espresso-1', assetId: 'number', tierId: 'tier-2-espresso', position: { x: 0, y: 0.22, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1.4, color: '#ca8a04' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: true, glutenFree: false },
      presentation: { backdrop: 'corporate', cakeStand: 'black', isRotating: true, lightingMode: 'spotlight' },
    },
  },
  {
    name: 'Pistachio Rose Water Royal',
    ownerEmail: 'suren.ratnayake@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Pistachio Rose Water Royal',
      occasion: 'celebration',
      weightKg: 1.8,
      tiers: [
        { id: 'tier-1-pista', shape: 'round', diameter: 8, height: 0.52, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'fondant', color: '#ecfdf5', textureId: 'smooth', accentColor: '#047857' } },
        { id: 'tier-2-pista', shape: 'round', diameter: 6, height: 0.52, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'fondant', color: '#ecfdf5', textureId: 'smooth', accentColor: '#047857' } },
      ],
      decorations: [
        { id: 'dec-pista-1', assetId: 'flower', tierId: 'tier-2-pista', position: { x: 0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#10b981' },
        { id: 'dec-pista-2', assetId: 'bird', tierId: 'tier-2-pista', position: { x: -0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#059669' },
      ],
      texts: [],
      dietary: { eggless: true, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'garden', cakeStand: 'gold', isRotating: true, lightingMode: 'warm' },
    },
  },
  {
    name: 'Classic Black Forest Deluxe',
    ownerEmail: 'nimasha.perera@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Classic Black Forest Deluxe',
      occasion: 'birthday',
      weightKg: 2,
      tiers: [
        { id: 'tier-1-bf', shape: 'round', diameter: 9, height: 0.52, spongeFlavorId: 'chocolate', fillingId: 'strawberry', frosting: { typeId: 'cream-cheese', color: '#ffffff', textureId: 'sprinkle-coat', accentColor: '#1c1917' } },
        { id: 'tier-2-bf', shape: 'round', diameter: 7, height: 0.52, spongeFlavorId: 'chocolate', fillingId: 'strawberry', frosting: { typeId: 'cream-cheese', color: '#ffffff', textureId: 'smooth', accentColor: '#1c1917' } },
      ],
      decorations: [
        { id: 'dec-bf-1', assetId: 'heart', tierId: 'tier-2-bf', position: { x: 0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#dc2626' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'party', cakeStand: 'silver', isRotating: true, lightingMode: 'studio' },
    },
  },
  {
    name: 'Tropical Mango Passion Gateau',
    ownerEmail: 'kishojeyapragash@gmail.com',
    spec: {
      schemaVersion: 2,
      name: 'Tropical Mango Passion Gateau',
      occasion: 'celebration',
      weightKg: 1.8,
      tiers: [
        { id: 'tier-1-mango', shape: 'square', diameter: 8, height: 0.5, spongeFlavorId: 'vanilla', fillingId: 'lemon', frosting: { typeId: 'buttercream', color: '#fffbeb', textureId: 'ombre', accentColor: '#d97706' } },
        { id: 'tier-2-mango', shape: 'square', diameter: 6, height: 0.5, spongeFlavorId: 'vanilla', fillingId: 'lemon', frosting: { typeId: 'buttercream', color: '#fffbeb', textureId: 'smooth', accentColor: '#d97706' } },
      ],
      decorations: [
        { id: 'dec-mango-1', assetId: 'butterfly', tierId: 'tier-2-mango', position: { x: 0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#f59e0b' },
        { id: 'dec-mango-2', assetId: 'flower', tierId: 'tier-2-mango', position: { x: -0.35, y: 0.1, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1, color: '#fbbf24' },
      ],
      texts: [],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
      presentation: { backdrop: 'garden', cakeStand: 'white', isRotating: true, lightingMode: 'sunlight' },
    },
  },
];

async function seedDemoAccounts(pool = defaultPool, env = process.env) {
  if (env.DEMO_MODE !== 'true') return [];

  const password = String(env.DEMO_ACCOUNT_PASSWORD || '');
  if (password.length < 8 || password.length > 72) {
    throw new Error('DEMO_ACCOUNT_PASSWORD must contain between 8 and 72 characters');
  }

  const seeded = [];
  for (const account of demoAccounts) {
    const result = await pool.query(
      `INSERT INTO users (name,email,password_hash,role,consent_at)
       VALUES ($1,LOWER($2),$3,$4,NOW())
       ON CONFLICT (email) DO UPDATE SET
         name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role=EXCLUDED.role,
         deleted_at=NULL,updated_at=NOW()
       RETURNING id,name,email,role`,
      [account.name, account.email, hashPassword(password), account.role],
    );
    seeded.push(result.rows[0]);
  }
  return seeded;
}

async function seedDemoCustomers(pool = defaultPool, env = process.env) {
  if (env.DEMO_MODE !== 'true') return [];

  const password = 'Password123!';
  const seeded = [];
  for (const customer of demoCustomers) {
    const result = await pool.query(
      `INSERT INTO users (name,email,password_hash,role,phone,address,consent_at)
       VALUES ($1,LOWER($2),$3,$4,$5,$6,NOW())
       ON CONFLICT (email) DO UPDATE SET
         name=EXCLUDED.name,password_hash=EXCLUDED.password_hash,role=EXCLUDED.role,
         phone=EXCLUDED.phone,address=EXCLUDED.address,deleted_at=NULL,updated_at=NOW()
       RETURNING id,name,email,role`,
      [customer.name, customer.email, hashPassword(password), customer.role, encryptPII(customer.phone), encryptPII(customer.address)],
    );
    seeded.push(result.rows[0]);
  }
  return seeded;
}

async function seedDemoInventory(pool = defaultPool) {
  const seeded = [];
  for (const item of demoInventoryItems) {
    const result = await pool.query(
      `INSERT INTO bakery_inventory (name, category, quantity, unit, min_threshold)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (name) DO UPDATE SET
         category = EXCLUDED.category,
         quantity = EXCLUDED.quantity,
         unit = EXCLUDED.unit,
         min_threshold = EXCLUDED.min_threshold,
         updated_at = NOW()
       RETURNING id, name, category, quantity, unit, min_threshold`,
      [item.name, item.category, item.quantity, item.unit, item.min_threshold],
    );
    seeded.push(result.rows[0]);
  }
  return seeded;
}

async function seedDemoDesigns(pool = defaultPool) {
  const userRows = await pool.query('SELECT id, email FROM users');
  const userMap = Object.fromEntries(userRows.rows.map((r) => [r.email, Number(r.id)]));

  const seeded = {};
  for (const design of demoDesignTemplates) {
    const userId = userMap[design.ownerEmail] || userMap['kishojeyapragash@gmail.com'];
    if (!userId) continue;

    const priceBreakdown = calculateDesignPriceBreakdown(design.spec);
    const estimatedPrice = priceBreakdown.total;

    const existing = await pool.query('SELECT id FROM cake_designs WHERE user_id = $1 AND name = $2', [userId, design.name]);
    let designId;
    if (existing.rows[0]) {
      designId = existing.rows[0].id;
      await pool.query(
        `UPDATE cake_designs SET specification = $1, estimated_price = $2, price_breakdown = $3 WHERE id = $4`,
        [design.spec, estimatedPrice, priceBreakdown, designId],
      );
    } else {
      const inserted = await pool.query(
        `INSERT INTO cake_designs (user_id, name, specification, estimated_price, price_breakdown)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [userId, design.name, design.spec, estimatedPrice, priceBreakdown],
      );
      designId = inserted.rows[0].id;
    }
    seeded[design.name] = { id: designId, name: design.name, spec: design.spec, priceBreakdown, estimatedPrice };
  }
  return seeded;
}

async function seedDemoOrdersAndDeliveries(pool = defaultPool, designs = {}) {
  const userRows = await pool.query('SELECT id, email FROM users');
  const userMap = Object.fromEntries(userRows.rows.map((r) => [r.email, Number(r.id)]));
  const deliveryPartnerId = userMap['delivery@cakelytix.com'] || null;

  const ordersToSeed = [
    {
      id: 1,
      customerEmail: 'kishojeyapragash@gmail.com',
      cakeName: 'Ivory Wedding Pearl',
      amount: 12450.0,
      address: 'No. 15 Inner Harbour Road, Trincomalee',
      phone: '+94771234560',
      status: 'Processing',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: false,
      kitchenStage3: false,
      deliveryStatus: 'PREPARING',
      assignedPartnerId: null,
      pickup: { lat: 8.5874, lng: 81.2152 },
      destination: { lat: 8.571, lng: 81.226 },
      current: null,
      etaMinutes: null,
      remainingKm: null,
      deliveredAt: null,
    },
    {
      id: 2,
      customerEmail: 'nimasha.perera@gmail.com',
      cakeName: 'Double Chocolate Ganache Deluxe',
      amount: 8900.0,
      address: 'No. 42 Galle Road, Kollupitiya, Colombo 03',
      phone: '+94771234567',
      status: 'Processing',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: false,
      deliveryStatus: 'READY_FOR_PICKUP',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 6.9271, lng: 79.8612 },
      destination: { lat: 6.8985, lng: 79.855 },
      current: null,
      etaMinutes: 25,
      remainingKm: 4.5,
      deliveredAt: null,
    },
    {
      id: 3,
      customerEmail: 'anura.senanayake@gmail.com',
      cakeName: 'Zesty Lemon Blueberry Tiered',
      amount: 7650.0,
      address: '18 Inner Harbour Road, Trincomalee',
      phone: '+94712345678',
      status: 'Processing',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'OUT_FOR_DELIVERY',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 8.5874, lng: 81.2152 },
      destination: { lat: 8.5672, lng: 81.2334 },
      current: { lat: 8.578, lng: 81.222 },
      etaMinutes: 12,
      remainingKm: 1.8,
      deliveredAt: null,
    },
    {
      id: 4,
      customerEmail: 'dilani.wick@gmail.com',
      cakeName: 'Red Velvet Cream Cheese Celebration',
      amount: 9800.0,
      address: '75 Flower Road, Cinnamon Gardens, Colombo 07',
      phone: '+94763456789',
      status: 'Completed',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'DELIVERED',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 6.9271, lng: 79.8612 },
      destination: { lat: 6.9015, lng: 79.862 },
      current: { lat: 6.9015, lng: 79.862 },
      etaMinutes: 0,
      remainingKm: 0.0,
      deliveredAt: new Date(Date.now() - 2 * 86400000),
    },
    {
      id: 5,
      customerEmail: 'm.rizwan@gmail.com',
      cakeName: 'Golden Caramel Butterscotch Drip',
      amount: 6850.0,
      address: '102 Dockyard Road, Trincomalee',
      phone: '+94754567890',
      status: 'Completed',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'DELIVERED',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 8.5874, lng: 81.2152 },
      destination: { lat: 8.569, lng: 81.231 },
      current: { lat: 8.569, lng: 81.231 },
      etaMinutes: 0,
      remainingKm: 0.0,
      deliveredAt: new Date(Date.now() - 3 * 86400000),
    },
    {
      id: 6,
      customerEmail: 'tharindu.fernando@gmail.com',
      cakeName: 'Wild Berry Vanilla Tiered',
      amount: 14200.0,
      address: '25/4 Havelock Road, Colombo 05',
      phone: '+94725678901',
      status: 'Completed',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'DELIVERED',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 6.9271, lng: 79.8612 },
      destination: { lat: 6.887, lng: 79.8625 },
      current: { lat: 6.887, lng: 79.8625 },
      etaMinutes: 0,
      remainingKm: 0.0,
      deliveredAt: new Date(Date.now() - 4 * 86400000),
    },
    {
      id: 7,
      customerEmail: 'priyanka.j@gmail.com',
      cakeName: 'Espresso Mocha Truffle Tiered',
      amount: 8400.0,
      address: '88 Kandy Road, Kadawatha',
      phone: '+94786789012',
      status: 'Completed',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'DELIVERED',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 6.9271, lng: 79.8612 },
      destination: { lat: 7.001, lng: 79.953 },
      current: { lat: 7.001, lng: 79.953 },
      etaMinutes: 0,
      remainingKm: 0.0,
      deliveredAt: new Date(Date.now() - 5 * 86400000),
    },
    {
      id: 8,
      customerEmail: 'suren.ratnayake@gmail.com',
      cakeName: 'Classic Black Forest Deluxe',
      amount: 6200.0,
      address: '5 Post Office Road, Trincomalee',
      phone: '+94707890123',
      status: 'Completed',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'DELIVERED',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 8.5874, lng: 81.2152 },
      destination: { lat: 8.572, lng: 81.228 },
      current: { lat: 8.572, lng: 81.228 },
      etaMinutes: 0,
      remainingKm: 0.0,
      deliveredAt: new Date(Date.now() - 6 * 86400000),
    },
    {
      id: 9,
      customerEmail: 'nimasha.perera@gmail.com',
      cakeName: 'Pistachio Rose Water Royal',
      amount: 9500.0,
      address: 'No. 42 Galle Road, Kollupitiya, Colombo 03',
      phone: '+94771234567',
      status: 'Completed',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'DELIVERED',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 6.9271, lng: 79.8612 },
      destination: { lat: 6.8985, lng: 79.855 },
      current: { lat: 6.8985, lng: 79.855 },
      etaMinutes: 0,
      remainingKm: 0.0,
      deliveredAt: new Date(Date.now() - 7 * 86400000),
    },
    {
      id: 10,
      customerEmail: 'anura.senanayake@gmail.com',
      cakeName: 'Tropical Mango Passion Gateau',
      amount: 6950.0,
      address: '18 Inner Harbour Road, Trincomalee',
      phone: '+94712345678',
      status: 'Processing',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: false,
      kitchenStage3: false,
      deliveryStatus: 'CONFIRMED',
      assignedPartnerId: null,
      pickup: { lat: 8.5874, lng: 81.2152 },
      destination: { lat: 8.5672, lng: 81.2334 },
      current: null,
      etaMinutes: null,
      remainingKm: null,
      deliveredAt: null,
    },
    {
      id: 11,
      customerEmail: 'dilani.wick@gmail.com',
      cakeName: 'Golden Caramel Butterscotch Drip',
      amount: 7200.0,
      address: '75 Flower Road, Cinnamon Gardens, Colombo 07',
      phone: '+94763456789',
      status: 'Processing',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: false,
      deliveryStatus: 'READY_FOR_PICKUP',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 6.9271, lng: 79.8612 },
      destination: { lat: 6.9015, lng: 79.862 },
      current: null,
      etaMinutes: 18,
      remainingKm: 3.2,
      deliveredAt: null,
    },
    {
      id: 12,
      customerEmail: 'kishojeyapragash@gmail.com',
      cakeName: 'Double Chocolate Ganache Deluxe',
      amount: 8900.0,
      address: 'No. 15 Inner Harbour Road, Trincomalee',
      phone: '+94771234560',
      status: 'Processing',
      paymentStatus: 'Paid',
      kitchenStage1: true,
      kitchenStage2: true,
      kitchenStage3: true,
      deliveryStatus: 'OUT_FOR_DELIVERY',
      assignedPartnerId: deliveryPartnerId,
      pickup: { lat: 8.5874, lng: 81.2152 },
      destination: { lat: 8.571, lng: 81.226 },
      current: { lat: 8.581, lng: 81.219 },
      etaMinutes: 8,
      remainingKm: 1.2,
      deliveredAt: null,
    },
  ];

  for (const item of ordersToSeed) {
    const userId = userMap[item.customerEmail] || userMap['kishojeyapragash@gmail.com'];
    const matchedDesign = designs[item.cakeName] || null;
    const designId = matchedDesign ? matchedDesign.id : null;
    const designSnapshot = matchedDesign ? matchedDesign.spec : null;
    const priceBreakdown = matchedDesign ? matchedDesign.priceBreakdown : { currency: 'LKR', items: [], total: item.amount };

    await pool.query(
      `INSERT INTO orders (
         id, user_id, design_id, cake_name, amount, delivery_address, customer_phone,
         status, payment_status, kitchen_stage_1, kitchen_stage_2, kitchen_stage_3,
         design_snapshot, price_breakdown, created_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())
       ON CONFLICT (id) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         design_id = EXCLUDED.design_id,
         cake_name = EXCLUDED.cake_name,
         amount = EXCLUDED.amount,
         delivery_address = EXCLUDED.delivery_address,
         customer_phone = EXCLUDED.customer_phone,
         status = EXCLUDED.status,
         payment_status = EXCLUDED.payment_status,
         kitchen_stage_1 = EXCLUDED.kitchen_stage_1,
         kitchen_stage_2 = EXCLUDED.kitchen_stage_2,
         kitchen_stage_3 = EXCLUDED.kitchen_stage_3,
         design_snapshot = EXCLUDED.design_snapshot,
         price_breakdown = EXCLUDED.price_breakdown,
         updated_at = NOW()`,
      [
        item.id,
        userId,
        designId,
        item.cakeName,
        item.amount,
        encryptPII(item.address),
        encryptPII(item.phone),
        item.status,
        item.paymentStatus,
        item.kitchenStage1,
        item.kitchenStage2,
        item.kitchenStage3,
        designSnapshot,
        priceBreakdown,
      ],
    );

    // Matching payment
    await pool.query(
      `INSERT INTO payments (order_id, provider, provider_reference, amount, currency, status, paid_at, created_at, updated_at)
       VALUES ($1, 'stripe', $2, $3, 'LKR', 'Paid', NOW(), NOW(), NOW())
       ON CONFLICT (order_id) DO UPDATE SET
         amount = EXCLUDED.amount,
         status = 'Paid',
         paid_at = NOW(),
         updated_at = NOW()`,
      [item.id, `cs_test_seed_${item.id}`, item.amount],
    );

    // Matching delivery
    await pool.query(
      `INSERT INTO deliveries (
         order_id, delivery_status, estimated_time, assigned_partner_id,
         pickup_latitude, pickup_longitude, destination_latitude, destination_longitude,
         current_latitude, current_longitude, eta_minutes, remaining_distance_km,
         started_at, arrived_at, delivered_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())
       ON CONFLICT (order_id) DO UPDATE SET
         delivery_status = EXCLUDED.delivery_status,
         estimated_time = EXCLUDED.estimated_time,
         assigned_partner_id = EXCLUDED.assigned_partner_id,
         pickup_latitude = EXCLUDED.pickup_latitude,
         pickup_longitude = EXCLUDED.pickup_longitude,
         destination_latitude = EXCLUDED.destination_latitude,
         destination_longitude = EXCLUDED.destination_longitude,
         current_latitude = EXCLUDED.current_latitude,
         current_longitude = EXCLUDED.current_longitude,
         eta_minutes = EXCLUDED.eta_minutes,
         remaining_distance_km = EXCLUDED.remaining_distance_km,
         started_at = EXCLUDED.started_at,
         arrived_at = EXCLUDED.arrived_at,
         delivered_at = EXCLUDED.delivered_at,
         updated_at = NOW()`,
      [
        item.id,
        item.deliveryStatus,
        item.etaMinutes ? new Date(Date.now() + item.etaMinutes * 60000) : null,
        item.assignedPartnerId,
        item.pickup.lat,
        item.pickup.lng,
        item.destination.lat,
        item.destination.lng,
        item.current ? item.current.lat : item.pickup.lat,
        item.current ? item.current.lng : item.pickup.lng,
        item.etaMinutes,
        item.remainingKm,
        item.deliveryStatus === 'OUT_FOR_DELIVERY' || item.deliveryStatus === 'DELIVERED' ? new Date(Date.now() - 3600000) : null,
        item.deliveryStatus === 'DELIVERED' ? new Date(Date.now() - 600000) : null,
        item.deliveredAt,
      ],
    );

    // If completed order, add loyalty points
    if (item.status === 'Completed') {
      const points = Math.floor(item.amount / 100);
      await pool.query(
        `INSERT INTO loyalty_transactions (user_id, order_id, transaction_type, points, description, created_at)
         VALUES ($1, $2, 'Earn', $3, 'Points earned from completed order', NOW())
         ON CONFLICT (order_id) WHERE transaction_type='Earn' DO NOTHING`,
        [userId, item.id, points],
      );
    }
  }

  // Advance primary key sequences safely
  await pool.query(`SELECT setval(pg_get_serial_sequence('orders', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM orders), 1))`);
  await pool.query(`SELECT setval(pg_get_serial_sequence('payments', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM payments), 1))`);
  await pool.query(`SELECT setval(pg_get_serial_sequence('deliveries', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM deliveries), 1))`);
  await pool.query(`SELECT setval(pg_get_serial_sequence('cake_designs', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM cake_designs), 1))`);
}

async function seedDemoFeedbackAndNotes(pool = defaultPool) {
  const userRows = await pool.query('SELECT id, email FROM users');
  const userMap = Object.fromEntries(userRows.rows.map((r) => [r.email, Number(r.id)]));

  // Authentic 4-star and 5-star reviews linked to completed orders
  const reviews = [
    { orderId: 4, email: 'dilani.wick@gmail.com', rating: 5, comments: 'Rich red velvet with authentic cream cheese frosting. Loved the handcrafted edible pearls!' },
    { orderId: 5, email: 'm.rizwan@gmail.com', rating: 5, comments: 'Caramel drip was executed to perfection. Kids and adults loved every single bite.' },
    { orderId: 6, email: 'tharindu.fernando@gmail.com', rating: 5, comments: 'The 3-tier wedding cake was the centerpiece of our reception. Incredibly moist and flavorful!' },
    { orderId: 7, email: 'priyanka.j@gmail.com', rating: 4, comments: 'Moist dark espresso sponge and velvety truffle finish. Arrived in pristine condition.' },
    { orderId: 8, email: 'suren.ratnayake@gmail.com', rating: 5, comments: 'Classic Black Forest with fresh cherries and dark chocolate curls. Best bakery experience in Trincomalee.' },
    { orderId: 9, email: 'nimasha.perera@gmail.com', rating: 5, comments: 'Subtle rose water aroma and roasted pistachios. Outstanding artisan craft and prompt delivery.' },
  ];

  for (const rev of reviews) {
    const userId = userMap[rev.email];
    if (!userId) continue;
    await pool.query(
      `INSERT INTO customer_feedback (user_id, order_id, rating, comments, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, order_id) DO UPDATE SET
         rating = EXCLUDED.rating,
         comments = EXCLUDED.comments`,
      [userId, rev.orderId, rev.rating, rev.comments],
    );
  }

  // Realistic internal bakery CRM notes
  const crmNotes = [
    { email: 'nimasha.perera@gmail.com', notes: 'VIP regular customer. Prefers light floral cake motifs and pastel color palettes for celebrations.' },
    { email: 'anura.senanayake@gmail.com', notes: 'Prefers eggless options due to dietary preferences. Orders custom cakes for family birthdays.' },
    { email: 'dilani.wick@gmail.com', notes: 'Corporate and event planner. Usually orders 2-tier or 3-tier cakes with branded accents.' },
    { email: 'm.rizwan@gmail.com', notes: 'Prefers nut-free recipes. Always requests early morning delivery windows for events.' },
    { email: 'tharindu.fernando@gmail.com', notes: 'High-value wedding client. Requested extra-sturdy tiered dowel support for transport.' },
    { email: 'priyanka.j@gmail.com', notes: 'Prefers rich dark chocolate and mocha profiles. Often adds custom celebration candle sets.' },
    { email: 'suren.ratnayake@gmail.com', notes: 'Local Trincomalee repeat customer. Prefers contactless afternoon deliveries.' },
    { email: 'kishojeyapragash@gmail.com', notes: 'Key platform tester and VIP client. Handle extra carefully - delicate fondant flowers and custom toppers.' },
  ];

  for (const note of crmNotes) {
    const userId = userMap[note.email];
    if (!userId) continue;
    await pool.query(
      `INSERT INTO crm_notes (user_id, notes, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         notes = EXCLUDED.notes,
         updated_at = NOW()`,
      [userId, note.notes],
    );
  }

  // Customer preferences
  const preferences = [
    { email: 'nimasha.perera@gmail.com', occasion: 'birthday', flavor: 'vanilla', dietary: 'nutFree' },
    { email: 'anura.senanayake@gmail.com', occasion: 'birthday', flavor: 'lemon', dietary: 'eggless' },
    { email: 'dilani.wick@gmail.com', occasion: 'wedding', flavor: 'red-velvet', dietary: '' },
    { email: 'm.rizwan@gmail.com', occasion: 'anniversary', flavor: 'caramel', dietary: 'nutFree' },
    { email: 'tharindu.fernando@gmail.com', occasion: 'wedding', flavor: 'strawberry', dietary: '' },
    { email: 'priyanka.j@gmail.com', occasion: 'corporate', flavor: 'chocolate', dietary: '' },
    { email: 'suren.ratnayake@gmail.com', occasion: 'birthday', flavor: 'chocolate', dietary: '' },
    { email: 'kishojeyapragash@gmail.com', occasion: 'celebration', flavor: 'chocolate', dietary: '' },
  ];

  for (const pref of preferences) {
    const userId = userMap[pref.email];
    if (!userId) continue;
    await pool.query(
      `INSERT INTO customer_preferences (user_id, preferred_occasion, preferred_flavor, dietary_needs, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         preferred_occasion = EXCLUDED.preferred_occasion,
         preferred_flavor = EXCLUDED.preferred_flavor,
         dietary_needs = EXCLUDED.dietary_needs,
         updated_at = NOW()`,
      [userId, pref.occasion, pref.flavor, pref.dietary],
    );
  }

  await pool.query(`SELECT setval(pg_get_serial_sequence('customer_feedback', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM customer_feedback), 1))`);
}

async function seedAllDemoData(pool = defaultPool, env = process.env) {
  const accounts = await seedDemoAccounts(pool, env);
  const customers = await seedDemoCustomers(pool, env);
  const inventory = await seedDemoInventory(pool);
  const designs = await seedDemoDesigns(pool);
  await seedDemoOrdersAndDeliveries(pool, designs);
  await seedDemoFeedbackAndNotes(pool);

  return {
    accountsCount: accounts.length,
    customersCount: customers.length,
    inventoryCount: inventory.length,
    designsCount: Object.keys(designs).length,
  };
}

async function run() {
  console.log('Seeding demo database tables...');
  const result = await seedAllDemoData();
  await defaultPool.end();
  console.log(`Database seeding completed successfully!`, result);
}

if (require.main === module) {
  run().catch((error) => {
    console.error('Seeding error:', error);
    process.exitCode = 1;
  });
}

module.exports = {
  demoAccounts,
  demoCustomers,
  demoInventoryItems,
  demoDesignTemplates,
  seedDemoAccounts,
  seedDemoCustomers,
  seedDemoInventory,
  seedDemoDesigns,
  seedDemoOrdersAndDeliveries,
  seedDemoFeedbackAndNotes,
  seedAllDemoData,
};

