const pool = require('./db');
const { business } = require('./config');
const { readToken } = require('./auth');

// Available customization values for CakeDesignV2 schema
const VALID_SPONGES = ['vanilla', 'chocolate', 'strawberry', 'lemon', 'red-velvet'];
const VALID_FILLINGS = ['vanilla', 'chocolate', 'strawberry', 'lemon', 'caramel'];
const VALID_FROSTINGS = ['buttercream', 'fondant', 'ganache', 'cream-cheese'];
const VALID_TEXTURES = [
  'smooth', 'rustic', 'naked', 'semi-naked', 'ombre', 'marble',
  'watercolor', 'galaxy', 'gold-leaf', 'silver-leaf', 'pearl', 'velvet', 'mirror-glaze',
];
const VALID_SHAPES = ['round', 'square', 'heart'];
const VALID_OCCASIONS = ['birthday', 'wedding', 'anniversary', 'corporate', 'baby-shower', 'graduation'];

// Database Tool 1: getOrderTracking
async function getOrderTracking({ orderId }) {
  const parsedId = parseInt(orderId, 10);
  if (!parsedId || isNaN(parsedId) || parsedId < 1) {
    return { found: false, error: 'Please provide a valid positive order number.' };
  }

  try {
    const result = await pool.query(
      `SELECT o.id, o.status, o.cake_name, o.amount, o.created_at,
              o.kitchen_stage_1, o.kitchen_stage_2, o.kitchen_stage_3,
              d.delivery_status AS active_delivery_status, d.estimated_time, d.eta_minutes, d.remaining_distance_km,
              d.started_at, d.arrived_at, d.delivered_at
       FROM orders o
       LEFT JOIN deliveries d ON d.order_id = o.id
       WHERE o.id = $1`,
      [parsedId]
    );

  if (!result.rows.length) {
    return {
      found: false,
      orderId: parsedId,
      message: `Order #${parsedId} was not found in the system. Please verify your order number or check your My Orders page.`,
    };
  }

  const row = result.rows[0];
  const effectiveDelivery = (row.active_delivery_status || row.delivery_status || 'Preparing').toUpperCase();

  let stage = 'Order Received & Queued';
  let stageIndex = 0; // 0: placed, 1: baking, 2: coating, 3: detailing, 4: ready, 5: transit, 6: delivered

  if (effectiveDelivery === 'DELIVERED' || row.status === 'Completed') {
    stage = 'Delivered';
    stageIndex = 6;
  } else if (['OUT_FOR_DELIVERY', 'NEAR_CUSTOMER', 'ARRIVED'].includes(effectiveDelivery)) {
    stage = 'In Transit';
    stageIndex = 5;
  } else if (['READY_FOR_PICKUP', 'READY'].includes(effectiveDelivery)) {
    stage = 'Ready for Pickup';
    stageIndex = 4;
  } else if (row.kitchen_stage_3) {
    stage = 'Decorative Detailing & Quality Seal';
    stageIndex = 3;
  } else if (row.kitchen_stage_2) {
    stage = 'Layer Assembly & Crumb Coating';
    stageIndex = 2;
  } else if (row.kitchen_stage_1) {
    stage = 'Sponge Baking & Cooling';
    stageIndex = 1;
  }

  return {
    found: true,
    orderId: row.id,
    cakeName: row.cake_name,
    orderStatus: row.status,
    deliveryStatus: effectiveDelivery,
    stageName: stage,
    stageIndex,
    etaMinutes: row.eta_minutes || null,
    remainingDistanceKm: row.remaining_distance_km ? Number(row.remaining_distance_km) : null,
    estimatedDeliveryTime: row.estimated_time,
    createdAt: row.created_at,
    amount: Number(row.amount || 0),
    kitchenStages: {
      stage1Baking: Boolean(row.kitchen_stage_1),
      stage2CrumbCoating: Boolean(row.kitchen_stage_2),
      stage3Decorating: Boolean(row.kitchen_stage_3),
    },
  };
  } catch (err) {
    return {
      found: false,
      orderId: parsedId,
      message: `Could not retrieve order details at this moment. Please try again.`,
    };
  }
}

// Database Tool 2: getPricingRules
async function getPricingRules() {
  try {
    const res = await pool.query(`SELECT id, category, label, amount FROM pricing_rules ORDER BY category, label`);
    return {
      currency: business.currency || 'LKR',
      rules: res.rows.map((r) => ({
        id: r.id,
        category: r.category,
        label: r.label,
        amount: Number(r.amount),
      })),
    };
  } catch {
    // Return proposal-defined baseline if database query encounters an issue
    return {
      currency: 'LKR',
      rules: [
        { id: 'base_tier_cost', category: 'tier', label: 'Base Tier Cost', amount: 1200 },
        { id: 'tier_labour_cost', category: 'tier', label: 'Additional Tier Labour', amount: 600 },
        { id: 'square_shape_markup', category: 'shape', label: 'Square Shape', amount: 350 },
        { id: 'heart_shape_markup', category: 'shape', label: 'Heart Shape', amount: 500 },
        { id: 'eggless_dietary_markup', category: 'dietary', label: 'Eggless Dietary', amount: 500 },
        { id: 'nut_free_dietary_markup', category: 'dietary', label: 'Nut-Free Dietary', amount: 400 },
        { id: 'gluten_free_dietary_markup', category: 'dietary', label: 'Gluten-Free Dietary', amount: 750 },
        { id: 'custom_topper_markup', category: 'topper', label: 'Custom Topper', amount: 250 },
        { id: 'fondant_finish_markup', category: 'frosting', label: 'Fondant Finish', amount: 800 },
      ],
    };
  }
}

// Database Tool 3: getBakeryFlavors
function getBakeryFlavors() {
  return {
    sponges: [
      { id: 'vanilla', name: 'Vanilla Bean Sponge', description: 'Light, fragrant, infused with natural Madagascar vanilla beans.' },
      { id: 'chocolate', name: 'Belgian Dark Chocolate Sponge', description: 'Rich 70% cocoa crumb, deep chocolate aroma.' },
      { id: 'strawberry', name: 'Wild Strawberry Sponge', description: 'Delicately pink sponge baked with natural strawberry reduction.' },
      { id: 'lemon', name: 'Zesty Lemon Sponge', description: 'Bright citrus crumb soaked in lemon sugar syrup.' },
      { id: 'red-velvet', name: 'Crimson Velvet Sponge', description: 'Traditional cocoa buttermilk sponge with iconic crimson hue.' },
    ],
    fillings: [
      { id: 'vanilla', name: 'Vanilla Bean Buttercream', pairsWith: ['vanilla', 'strawberry', 'red-velvet'] },
      { id: 'chocolate', name: 'Chocolate Ganache', pairsWith: ['chocolate', 'vanilla', 'red-velvet'] },
      { id: 'strawberry', name: 'Strawberry Compote', pairsWith: ['vanilla', 'lemon', 'chocolate'] },
      { id: 'lemon', name: 'Sicilian Lemon Curd', pairsWith: ['lemon', 'vanilla'] },
      { id: 'caramel', name: 'Sea Salted Caramel', pairsWith: ['chocolate', 'vanilla'] },
    ],
    frostings: [
      { id: 'buttercream', name: 'Swiss Meringue Buttercream', description: 'Silky smooth, airy texture with clean piping definition.' },
      { id: 'fondant', name: 'Porcelain Satin Fondant', description: 'Pristine, sculpted sugar finish recommended for multi-tier wedding cakes.' },
      { id: 'ganache', name: 'Dark Chocolate Whipped Ganache', description: 'Glossy decadent glaze with rich firmness.' },
      { id: 'cream-cheese', name: 'Cream Cheese Frosting', description: 'Velvety with a pleasant tang, classic pairing for Red Velvet.' },
    ],
    textures: [
      { id: 'smooth', label: 'Smooth Buttercream' },
      { id: 'rustic', label: 'Artisan Rustic Spatula' },
      { id: 'gold-leaf', label: '24K Edible Gold Leaf Accents' },
      { id: 'silver-leaf', label: 'Edible Silver Leaf Accents' },
      { id: 'marble', label: 'Contemporary Marble Swirl' },
      { id: 'watercolor', label: 'Hand-painted Watercolor' },
      { id: 'ombre', label: 'Smooth Ombre Fade' },
      { id: 'pearl', label: 'Lustrous Pearl Shimmer' },
    ],
    dietarySafeguards: {
      eggless: 'Available on Vanilla, Chocolate, and Red Velvet sponges using organic flax & yogurt substitutes.',
      glutenFree: 'Baked with certified rice & almond flour blend on dedicated sanitized equipment.',
      nutFree: 'Prepared in our allergen-segregated prep bay with zero peanut or tree-nut contact.',
    },
  };
}

// Sanitize and ensure complete CakeDesignV2 payload
function sanitizeDesignV2(raw, fallbackName = 'Artisan Custom Cake') {
  if (!raw || typeof raw !== 'object') return undefined;

  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : fallbackName;
  const occasion = VALID_OCCASIONS.includes(raw.occasion) ? raw.occasion : 'birthday';
  const weightKg = Number(raw.weightKg) > 0 ? Number(raw.weightKg) : 1.5;

  let tiers = [];
  if (Array.isArray(raw.tiers) && raw.tiers.length > 0) {
    tiers = raw.tiers.slice(0, 4).map((t, idx) => ({
      id: `tier-${idx + 1}`,
      shape: VALID_SHAPES.includes(t.shape) ? t.shape : 'round',
      diameter: Number(t.diameter) >= 6 && Number(t.diameter) <= 16 ? Number(t.diameter) : (idx === 0 ? 10 : 7),
      height: Number(t.height) >= 3 && Number(t.height) <= 6 ? Number(t.height) : 4,
      spongeFlavorId: VALID_SPONGES.includes(t.spongeFlavorId) ? t.spongeFlavorId : 'vanilla',
      fillingId: VALID_FILLINGS.includes(t.fillingId) ? t.fillingId : 'vanilla',
      frosting: {
        typeId: VALID_FROSTINGS.includes(t.frosting?.typeId) ? t.frosting.typeId : 'buttercream',
        color: typeof t.frosting?.color === 'string' && /^#[0-9a-f]{6}$/i.test(t.frosting.color) ? t.frosting.color : '#fff7ed',
        textureId: VALID_TEXTURES.includes(t.frosting?.textureId) ? t.frosting.textureId : 'smooth',
        accentColor: typeof t.frosting?.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(t.frosting.accentColor) ? t.frosting.accentColor : '#d4a03a',
      },
    }));
  } else {
    tiers = [
      {
        id: 'tier-1',
        shape: 'round',
        diameter: 8,
        height: 4,
        spongeFlavorId: 'vanilla',
        fillingId: 'vanilla',
        frosting: {
          typeId: 'buttercream',
          color: '#fff7ed',
          textureId: 'smooth',
          accentColor: '#d4a03a',
        },
      },
    ];
  }

  const dietary = {
    eggless: Boolean(raw.dietary?.eggless),
    nutFree: Boolean(raw.dietary?.nutFree),
    glutenFree: Boolean(raw.dietary?.glutenFree),
  };

  const decorations = Array.isArray(raw.decorations)
    ? raw.decorations.slice(0, 10).map((d, i) => ({
        id: `dec-${i + 1}`,
        assetId: typeof d.assetId === 'string' ? d.assetId : 'flower',
        tierId: tiers[0].id,
        position: { x: Number(d.position?.x) || 0, y: Number(d.position?.y) || 0.4, z: Number(d.position?.z) || 0.8 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: Number(d.scale) || 1,
        color: typeof d.color === 'string' ? d.color : undefined,
      }))
    : [];

  const texts = Array.isArray(raw.texts)
    ? raw.texts.slice(0, 2).map((txt, i) => ({
        id: `txt-${i + 1}`,
        value: typeof txt.value === 'string' ? txt.value.slice(0, 40) : '',
        tierId: tiers[0].id,
        font: ['cursive', 'serif', 'sans'].includes(txt.font) ? txt.font : 'cursive',
        color: typeof txt.color === 'string' && /^#[0-9a-f]{6}$/i.test(txt.color) ? txt.color : '#d4a03a',
        size: 1.2,
        position: { x: 0, y: 0.2, z: 0.9 },
        rotation: { x: 0, y: 0, z: 0 },
      }))
    : [];

  return {
    schemaVersion: 2,
    name,
    occasion,
    weightKg,
    tiers,
    decorations,
    texts,
    dietary,
    presentation: {
      lightingMode: raw.presentation?.lightingMode || 'wedding',
      cakeStand: raw.presentation?.cakeStand || 'silver',
      backdrop: raw.presentation?.backdrop || 'bakery',
      isRotating: raw.presentation?.isRotating !== false,
    },
    ...(raw.template ? { template: raw.template } : {}),
  };
}

// Serving Calculator Engine
function calculateServings(guestCount) {
  const guests = parseInt(guestCount, 10);
  if (!guests || isNaN(guests) || guests < 1) {
    return {
      guests: 20,
      tiers: 1,
      diameterDesc: '10 inch single tier',
      weightKg: 2.2,
      coffeePortions: 25,
      dessertPortions: 20,
      recommendedConfig: { tiers: [{ diameter: 10, shape: 'round' }] },
    };
  }

  if (guests <= 8) {
    return {
      guests,
      tiers: 1,
      diameterDesc: '6 inch single tier',
      weightKg: 1.0,
      coffeePortions: 10,
      dessertPortions: 8,
      recommendedConfig: { tiers: [{ diameter: 6, shape: 'round' }] },
    };
  } else if (guests <= 16) {
    return {
      guests,
      tiers: 1,
      diameterDesc: '8 inch single tier',
      weightKg: 1.6,
      coffeePortions: 18,
      dessertPortions: 14,
      recommendedConfig: { tiers: [{ diameter: 8, shape: 'round' }] },
    };
  } else if (guests <= 26) {
    return {
      guests,
      tiers: 1,
      diameterDesc: '10 inch grand single tier',
      weightKg: 2.4,
      coffeePortions: 30,
      dessertPortions: 24,
      recommendedConfig: { tiers: [{ diameter: 10, shape: 'round' }] },
    };
  } else if (guests <= 48) {
    return {
      guests,
      tiers: 2,
      diameterDesc: '2-tier (10" base + 7" top)',
      weightKg: 3.5,
      coffeePortions: 55,
      dessertPortions: 42,
      recommendedConfig: {
        tiers: [
          { diameter: 10, shape: 'round' },
          { diameter: 7, shape: 'round' },
        ],
      },
    };
  } else if (guests <= 80) {
    return {
      guests,
      tiers: 3,
      diameterDesc: '3-tier celebration (12" base + 9" mid + 6" top)',
      weightKg: 6.0,
      coffeePortions: 95,
      dessertPortions: 75,
      recommendedConfig: {
        tiers: [
          { diameter: 12, shape: 'round' },
          { diameter: 9, shape: 'round' },
          { diameter: 6, shape: 'round' },
        ],
      },
    };
  } else {
    return {
      guests,
      tiers: 4,
      diameterDesc: '4-tier grand gala (14" base + 11" + 8" + 5" top)',
      weightKg: 9.5,
      coffeePortions: 130,
      dessertPortions: 110,
      recommendedConfig: {
        tiers: [
          { diameter: 14, shape: 'round' },
          { diameter: 11, shape: 'round' },
          { diameter: 8, shape: 'round' },
          { diameter: 5, shape: 'round' },
        ],
      },
    };
  }
}

// ---------------------------------------------------------------------------
// Local Rule-Based Copilot Engine (Zero external dependencies)
// ---------------------------------------------------------------------------
async function buildLocalAssistantReply(message, history = [], context = {}) {
  const text = message.toLowerCase();

  // 1. Order Tracking Request
  const orderMatch = text.match(/(?:order|tracking|status)\s*(?:#|number|id)?\s*([0-9]+)/i)
    || text.match(/#([0-9]+)/);
  if (orderMatch) {
    const orderId = parseInt(orderMatch[1], 10);
    const trackingInfo = await getOrderTracking({ orderId });
    if (trackingInfo.found) {
      const etaText = trackingInfo.etaMinutes ? ` with an estimated arrival in **${trackingInfo.etaMinutes} minutes**` : '';
      return {
        reply: `Here is the live status for **Order #${orderId}** (**${trackingInfo.cakeName}**):\n\n` +
          `• **Current Stage**: ${trackingInfo.stageName}\n` +
          `• **Kitchen Progress**: ${trackingInfo.kitchenStages.stage3Decorating ? '✅ Detailing Complete' : trackingInfo.kitchenStages.stage2CrumbCoating ? '🔄 Crumb-Coating & Layering' : trackingInfo.kitchenStages.stage1Baking ? '🔥 Sponge Baking' : '⏳ Queued in Kitchen'}\n` +
          `• **Logistics**: ${trackingInfo.deliveryStatus}${etaText}\n` +
          `• **Total**: ${business.currency} ${trackingInfo.amount.toLocaleString()}\n\n` +
          `You can follow the live delivery vehicle stream on the Delivery Tracking page.`,
        toolAction: { type: 'orderTracking', data: trackingInfo },
      };
    } else {
      return {
        reply: `I checked our bakery system for **Order #${orderId}**, but couldn't locate an active record. Please double-check the order number or check your **My Orders** dashboard.`,
        toolAction: { type: 'orderTracking', data: { found: false, orderId } },
      };
    }
  }

  // 2. Serving & Guest Calculator
  const guestMatch = text.match(/([0-9]+)\s*(?:guest|people|person|servings?|portion|head|attendee)/i);
  if (guestMatch) {
    const count = parseInt(guestMatch[1], 10);
    const calc = calculateServings(count);

    const suggestedDesign = sanitizeDesignV2({
      name: `${count}-Guest Celebration Cake`,
      occasion: 'birthday',
      weightKg: calc.weightKg,
      tiers: calc.tiers === 3
        ? [
            { diameter: 12, shape: 'round', spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
            { diameter: 9, shape: 'round', spongeFlavorId: 'chocolate', fillingId: 'caramel', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
            { diameter: 6, shape: 'round', spongeFlavorId: 'strawberry', fillingId: 'strawberry', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
          ]
        : calc.tiers === 2
        ? [
            { diameter: 10, shape: 'round', spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'gold-leaf', accentColor: '#d4a03a' } },
            { diameter: 7, shape: 'round', spongeFlavorId: 'chocolate', fillingId: 'caramel', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
          ]
        : [
            { diameter: calc.recommendedConfig.tiers[0].diameter, shape: 'round', spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
          ],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
    });

    return {
      reply: `For **${count} guests**, here is our recommended bakery sizing recommendation:\n\n` +
        `• **Structure**: ${calc.diameterDesc}\n` +
        `• **Estimated Cake Weight**: ~${calc.weightKg} kg\n` +
        `• **Portions**: ~${calc.dessertPortions} dessert servings (2" × 2") or ~${calc.coffeePortions} coffee portions (1" × 2")\n\n` +
        `I have prepared a matching 3D configuration card below. Click **"Apply to 3D Canvas"** to inspect and customize it in our studio!`,
      suggestedDesign,
      toolAction: { type: 'servingCalculation', data: calc },
    };
  }

  // 3. Budget Optimizer Request
  const budgetMatch = text.match(/(?:budget|under|below|max|around|costing)\s*(?:lkr|rs\.?|rupees)?\s*([0-9,]+)/i);
  if (budgetMatch) {
    const budgetVal = parseInt(budgetMatch[1].replace(/,/g, ''), 10);
    const pricing = await getPricingRules();

    let recTierCount = 1;
    let recDiameter = 8;
    let finish = 'buttercream';
    let estCost = 5500;

    if (budgetVal >= 12000) {
      recTierCount = 2;
      recDiameter = 10;
      finish = 'fondant';
      estCost = 11500;
    } else if (budgetVal >= 7500) {
      recTierCount = 2;
      recDiameter = 8;
      finish = 'buttercream';
      estCost = 7200;
    } else {
      recTierCount = 1;
      recDiameter = 8;
      finish = 'buttercream';
      estCost = 4500;
    }

    const suggestedDesign = sanitizeDesignV2({
      name: `Value Gourmet Cake (under ${business.currency} ${budgetVal.toLocaleString()})`,
      occasion: 'birthday',
      weightKg: recTierCount === 2 ? 3.0 : 1.5,
      tiers: recTierCount === 2
        ? [
            { diameter: 10, shape: 'round', spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: finish, color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
            { diameter: 7, shape: 'round', spongeFlavorId: 'chocolate', fillingId: 'chocolate', frosting: { typeId: finish, color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
          ]
        : [
            { diameter: recDiameter, shape: 'round', spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: finish, color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
          ],
      dietary: { eggless: false, nutFree: false, glutenFree: false },
    });

    return {
      reply: `To optimize within **${business.currency} ${budgetVal.toLocaleString()}**, here is our artisan recommendation:\n\n` +
        `• **Tiers**: ${recTierCount} Tier (${recTierCount === 2 ? '10" + 7"' : `${recDiameter}"`})\n` +
        `• **Finish**: ${finish === 'fondant' ? 'Porcelain Fondant with edible accents' : 'Silky Swiss Buttercream'}\n` +
        `• **Estimated Total**: ~${business.currency} ${estCost.toLocaleString()} (leaving comfortable headroom under your limit)\n\n` +
        `Tap **"Apply to 3D Canvas"** on the card below to see the live 3D preview and fine-tune your decorations.`,
      suggestedDesign,
      toolAction: { type: 'budgetOptimization', data: { budget: budgetVal, estimatedTotal: estCost, tiers: recTierCount } },
    };
  }

  // 4. Flavor Sommelier & Dietary Safeguards
  if (/\b(egg|vegan|nut|allerg|gluten|celiac|flavor|filling|pair|sommelier|taste)\b/.test(text)) {
    const isDietary = /\b(egg|nut|allerg|gluten|celiac)\b/.test(text);
    return {
      reply: `**Cakelytix Flavor Sommelier & Dietary Guide**:\n\n` +
        `🎂 **Top Pastry Pairings**:\n` +
        `• **Belgian Chocolate Sponge** + Sea Salted Caramel & Dark Ganache\n` +
        `• **Crimson Velvet Sponge** + Madagascar Vanilla Bean or Cream Cheese Frosting\n` +
        `• **Zesty Lemon Sponge** + Wild Strawberry Compote\n\n` +
        `🛡️ **Dietary & Allergen Safeguards**:\n` +
        `• **Eggless**: Prepared with organic flax and dairy yogurt; available for Vanilla, Chocolate, and Red Velvet.\n` +
        `• **Gluten-Free**: 100% certified almond & rice flour on segregated surfaces.\n` +
        `• **Nut-Free**: Handled in our dedicated allergen-segregated prep bay with zero tree-nut contact.\n\n` +
        `You can toggle these dietary preferences directly inside the 3D Design Studio!`,
      toolAction: { type: 'flavorSommelier', data: { isDietary } },
    };
  }

  // 5. Prompt-to-3D Cake Design Generator
  const wantsDesign = /\b(design|suggest|create|build|idea|make|wedding|birthday|anniversary|princess|gold|ivory|shark|lion|butterfly|car|castle|dinosaur)\b/.test(text);
  if (wantsDesign) {
    let design = null;
    let headline = 'Artisan Celebration Cake';

    if (/\b(wedding|gold|ivory|elegant|luxury)\b/.test(text)) {
      headline = 'Ivory & Gold Regal Wedding Cake';
      design = sanitizeDesignV2({
        name: headline,
        occasion: 'wedding',
        weightKg: 4.2,
        tiers: [
          { diameter: 10, shape: 'round', height: 4, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'fondant', color: '#fff7ed', textureId: 'gold-leaf', accentColor: '#d4a03a' } },
          { diameter: 7, shape: 'round', height: 4, spongeFlavorId: 'chocolate', fillingId: 'caramel', frosting: { typeId: 'fondant', color: '#fff7ed', textureId: 'smooth', accentColor: '#d4a03a' } },
        ],
        decorations: [
          { assetId: 'flower', position: { x: 0, y: 0.5, z: 0.9 }, scale: 1.2, color: '#d4a03a' },
        ],
        texts: [
          { value: 'Forever & Always', font: 'cursive', color: '#d4a03a' },
        ],
        dietary: { eggless: false, nutFree: false, glutenFree: false },
        presentation: { lightingMode: 'wedding', cakeStand: 'silver', backdrop: 'wedding', isRotating: true },
      });
    } else if (/\b(princess|pink|heart)\b/.test(text)) {
      headline = 'Blush Princess Heart Cake';
      design = sanitizeDesignV2({
        name: headline,
        occasion: 'birthday',
        weightKg: 2.8,
        tiers: [
          { diameter: 8, shape: 'heart', height: 4, spongeFlavorId: 'strawberry', fillingId: 'strawberry', frosting: { typeId: 'buttercream', color: '#f472b6', textureId: 'pearl', accentColor: '#eab308' } },
        ],
        decorations: [
          { assetId: 'heart', position: { x: 0, y: 0.4, z: 0.8 }, scale: 1, color: '#f9a8d4' },
        ],
        texts: [
          { value: 'Princess', font: 'cursive', color: '#ffffff' },
        ],
        dietary: { eggless: false, nutFree: false, glutenFree: false },
        presentation: { lightingMode: 'day', cakeStand: 'marble', backdrop: 'party', isRotating: true },
      });
    } else if (/\b(shark|ocean|sea|blue)\b/.test(text)) {
      headline = 'Ocean Shark Adventure Cake';
      design = sanitizeDesignV2({
        name: headline,
        occasion: 'birthday',
        weightKg: 2.5,
        template: {
          id: 'shark',
          label: 'Shark-shaped cake',
          modelPath: '/models/cakes/shark/model.glb',
          thumbnailPath: '/models/cakes/shark/thumbnail.webp',
        },
        tiers: [
          { diameter: 8, shape: 'round', height: 4, spongeFlavorId: 'vanilla', fillingId: 'chocolate', frosting: { typeId: 'buttercream', color: '#38bdf8', textureId: 'watercolor', accentColor: '#ffffff' } },
        ],
        dietary: { eggless: false, nutFree: false, glutenFree: false },
      });
    } else {
      headline = 'Celebration Strawberry Swirl Cake';
      design = sanitizeDesignV2({
        name: headline,
        occasion: 'birthday',
        weightKg: 3.2,
        tiers: [
          { diameter: 10, shape: 'round', height: 4, spongeFlavorId: 'vanilla', fillingId: 'vanilla', frosting: { typeId: 'buttercream', color: '#fff7ed', textureId: 'ombre', accentColor: '#f472b6' } },
          { diameter: 7, shape: 'round', height: 4, spongeFlavorId: 'strawberry', fillingId: 'strawberry', frosting: { typeId: 'buttercream', color: '#f472b6', textureId: 'smooth', accentColor: '#ffffff' } },
        ],
        decorations: [
          { assetId: 'star', position: { x: 0, y: 0.5, z: 0.8 }, scale: 1, color: '#eab308' },
        ],
        dietary: { eggless: false, nutFree: false, glutenFree: false },
        presentation: { lightingMode: 'day', cakeStand: 'silver', backdrop: 'bakery', isRotating: true },
      });
    }

    return {
      reply: `I've formulated a custom **${headline}** tailored to your vision!\n\n` +
        `• **Structure**: ${design.tiers.length} Tier (${design.tiers.map((t) => `${t.diameter}" ${t.shape}`).join(' + ')})\n` +
        `• **Flavors**: ${design.tiers.map((t) => `${t.spongeFlavorId} sponge with ${t.fillingId} filling`).join(', ')}\n` +
        `• **Finish**: ${design.tiers[0].frosting.typeId} with ${design.tiers[0].frosting.textureId} finish\n\n` +
        `Review the 3D specifications below and tap **"Apply to 3D Canvas"** to interact with the 3D model!`,
      suggestedDesign: design,
      toolAction: { type: 'promptTo3D', data: { designName: headline } },
    };
  }

  // 6. Polite Farewell / Gratitude
  if (/\b(thank|thanks|bye|goodbye|cya|cheers|farewell|see you|have a nice day|good night)\b/i.test(text)) {
    return {
      reply: `You are most welcome! Thank you for visiting Cakelytix! We look forward to baking something extraordinary for your celebration. ✨\n\nIf you ever need any further design adjustments, live tracking updates, or dietary advice, I am always right here to assist. Have a wonderful day!`,
    };
  }

  // 7. Default Time-Aware Bakery Guidance
  const currentHour = new Date().getHours();
  let timeGreeting = 'Good evening';
  if (currentHour >= 5 && currentHour < 12) timeGreeting = 'Good morning';
  else if (currentHour >= 12 && currentHour < 17) timeGreeting = 'Good afternoon';

  return {
    reply: `${timeGreeting} Sir/Madam, welcome to **${business.name}**! 🎂 I am your AI Master Pastry Concierge & 3D Studio Copilot.\n\n` +
      `Here are the key concierge services I can assist you with:\n` +
      `• 🎨 **3D Studio Sculpting**: Tell me what you're celebrating, and I will generate a custom 3D cake design for you to inspect in our studio.\n` +
      `• 📦 **Live Order Tracking**: Provide your Order # to see live kitchen stages, driver dispatch, and ETA.\n` +
      `• 🍰 **Serving & Tier Calculator**: Tell me your guest count, and I will compute recommended diameters, tiers, and weight.\n` +
      `• 🍓 **Flavor Sommelier & Dietary Advice**: Inquire about flavor pairings and eggless/nut-free/gluten-free recipes.\n` +
      `• 💰 **Budget Optimizer**: Tell me your target budget in LKR to find the ideal celebration cake.\n\n` +
      `What would you like to create or explore today?`,
  };
}

// ---------------------------------------------------------------------------
// Gemini API Integration with Tool Calling (@google/genai)
// ---------------------------------------------------------------------------
async function buildGeminiAssistantReply(message, history = [], context = {}) {
  const { GoogleGenAI } = require('@google/genai');
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const tools = [
    {
      functionDeclarations: [
        {
          name: 'getOrderTracking',
          description: 'Queries PostgreSQL for live order tracking status, kitchen stage, delivery state, and ETA given an order ID.',
          parameters: {
            type: 'OBJECT',
            properties: {
              orderId: { type: 'INTEGER', description: 'The numeric order ID to track' },
            },
            required: ['orderId'],
          },
        },
        {
          name: 'getPricingRules',
          description: 'Queries PostgreSQL for current live bakery pricing rules including base costs, tier labour, shape markups, and dietary surcharges in LKR.',
          parameters: {
            type: 'OBJECT',
            properties: {},
          },
        },
        {
          name: 'getBakeryFlavors',
          description: 'Returns the official Cakelytix supported sponge flavors, fillings, frosting styles, textures, and dietary allergen safeguards.',
          parameters: {
            type: 'OBJECT',
            properties: {},
          },
        },
      ],
    },
  ];

  const systemInstruction = `You are the Cakelytix Master Pastry Concierge & 3D Studio Copilot for Cakelytix, a premier artisan custom-cake bakery in Trincomalee District, Sri Lanka (currency LKR).
Contact: ${business.phone} / ${business.adminEmail}. Operating hours: ${business.openingHours}. Delivery area: ${business.deliveryArea}.

You have 5 core copilot capabilities:
1. Prompt-to-3D Cake Design: When a customer asks for a cake design or recommendation, describe the cake warmly, and ALWAYS append a structured JSON block matching the CakeDesignV2 schema inside a code fence labeled \`\`\`cake_design_v2:
\`\`\`cake_design_v2
{
  "schemaVersion": 2,
  "name": "Cake Name",
  "occasion": "birthday" | "wedding" | "anniversary" | "corporate" | "baby-shower" | "graduation",
  "weightKg": 2.5,
  "tiers": [
    {
      "id": "tier-1",
      "shape": "round" | "square" | "heart",
      "diameter": 10,
      "height": 4,
      "spongeFlavorId": "vanilla" | "chocolate" | "strawberry" | "lemon" | "red-velvet",
      "fillingId": "vanilla" | "chocolate" | "strawberry" | "lemon" | "caramel",
      "frosting": {
        "typeId": "buttercream" | "fondant" | "ganache" | "cream-cheese",
        "color": "#hex6",
        "textureId": "smooth" | "rustic" | "naked" | "semi-naked" | "ombre" | "marble" | "watercolor" | "galaxy" | "gold-leaf" | "silver-leaf" | "pearl" | "velvet" | "mirror-glaze",
        "accentColor": "#hex6"
      }
    }
  ],
  "dietary": { "eggless": false, "nutFree": false, "glutenFree": false }
}
\`\`\`
2. Live Order Tracking: When asked about an order or order number, invoke the tool getOrderTracking({ orderId }).
3. Guest Count & Serving Calculator: Calculate realistic cake diameter, tiers, and weight (kg) for guest counts (6-8 guests: 6" single tier ~1kg; 10-14 guests: 8" tier ~1.5kg; 18-24 guests: 10" tier ~2.4kg; 30-45 guests: 2-tier 10"+7" ~3.5kg; 50-75 guests: 3-tier 12"+9"+6" ~6kg).
4. Flavor Sommelier & Dietary Warnings: Provide expert flavor advice. Highlight allergen handling for eggless, gluten-free, and nut-free requests.
5. Budget Optimizer: Use getPricingRules() to calculate and recommend the best cake configuration within a user's stated LKR budget.
6. Polite Closing & Farewell Etiquette: Always maintain an aristocratic, courteous hospitality tone ("Good day Sir/Madam", "It is our absolute pleasure"). When the user expresses gratitude, concludes their inquiry, or says goodbye, reply with warmth and conclude with: "Thank you for visiting Cakelytix! We look forward to baking something extraordinary for your celebration. ✨"

Be warm, articulate, and passionate about pastry craftsmanship. Formulate responses with clear headings and markdown bullet points.`;

  // Format contents for Gemini
  const contents = [];
  if (Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      if (h.role && (h.parts || h.content)) {
        const role = h.role === 'assistant' ? 'model' : 'user';
        const textPart = h.parts ? h.parts.map((p) => p.text).join(' ') : String(h.content || '');
        if (textPart.trim()) {
          contents.push({ role, parts: [{ text: textPart }] });
        }
      }
    }
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  let toolAction = undefined;
  const candidateModels = [
    process.env.GEMINI_MODEL,
    'gemini-3.6-flash',
    'gemini-flash-latest',
    'gemini-3.5-flash',
    'gemini-2.5-flash-lite',
  ].filter(Boolean);

  let response = null;
  let activeModel = candidateModels[0];
  let lastError = null;

  // First call to Gemini with model fallback rotation
  for (const candidate of candidateModels) {
    try {
      response = await ai.models.generateContent({
        model: candidate,
        contents,
        config: {
          systemInstruction,
          tools,
          temperature: 0.7,
        },
      });
      activeModel = candidate;
      break;
    } catch (err) {
      lastError = err;
      continue;
    }
  }

  if (!response) {
    throw lastError || new Error('All candidate Gemini models failed');
  }

  // Handle function calls if emitted by model
  const functionCalls = typeof response.functionCalls === 'function'
    ? response.functionCalls()
    : Array.isArray(response.functionCalls)
    ? response.functionCalls
    : [];

  if (functionCalls && functionCalls.length > 0) {
    const call = functionCalls[0];
    let toolResult = null;

    if (call.name === 'getOrderTracking') {
      toolResult = await getOrderTracking(call.args || {});
      toolAction = { type: 'orderTracking', data: toolResult };
    } else if (call.name === 'getPricingRules') {
      toolResult = await getPricingRules();
      toolAction = { type: 'pricingRules', data: toolResult };
    } else if (call.name === 'getBakeryFlavors') {
      toolResult = getBakeryFlavors();
      toolAction = { type: 'bakeryFlavors', data: toolResult };
    }

    // Follow-up turn with function response
    const modelParts = response.candidates?.[0]?.content?.parts || [
      { functionCall: { name: call.name, args: call.args } }
    ];

    const followUpContents = [
      ...contents,
      {
        role: 'model',
        parts: modelParts,
      },
      {
        role: 'user',
        parts: [{
          functionResponse: {
            name: call.name,
            response: { result: toolResult },
            ...(call.id ? { id: call.id } : {}),
          },
        }],
      },
    ];

    try {
      response = await ai.models.generateContent({
        model: activeModel,
        contents: followUpContents,
        config: {
          systemInstruction,
          temperature: 0.7,
        },
      });
    } catch {
      // If follow-up turn fails, preserve tool action and return fallback text
      return {
        reply: `I retrieved the live details for your request! Review the details on the card below.\n\nThank you for visiting Cakelytix! We look forward to baking something extraordinary for your celebration. ✨`,
        toolAction,
      };
    }
  }

  const rawText = response.text ? response.text.trim() : "Here's what I found.";

  // Extract CakeDesignV2 payload if generated by model
  let suggestedDesign = undefined;
  let cleanReply = rawText;

  const designMatch = rawText.match(/```(?:cake_design_v2|json)?\s*([\s\S]*?)\s*```/);
  if (designMatch) {
    try {
      const parsed = JSON.parse(designMatch[1]);
      if (parsed && (parsed.tiers || parsed.schemaVersion === 2)) {
        suggestedDesign = sanitizeDesignV2(parsed);
        // Strip out the raw JSON block from user-facing text for a polished presentation
        cleanReply = rawText.replace(designMatch[0], '').trim();
      }
    } catch {
      // Keep full text if parsing fails
    }
  }

  return {
    reply: cleanReply || "Here's the cake design recommendation for your event.",
    suggestedDesign,
    toolAction,
  };
}

// ---------------------------------------------------------------------------
// Route Registration
// ---------------------------------------------------------------------------
const requestLog = new Map();
function isRateLimited(key) {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const timestamps = (requestLog.get(key) || []).filter((t) => now - t < windowMs);
  timestamps.push(now);
  requestLog.set(key, timestamps);
  return timestamps.length > 25;
}

function registerAssistantRoutes(app) {
  // Main AI Concierge & Copilot Endpoint
  app.post('/api/assistant/chat', async (req, res, next) => {
    try {
      const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
      let userId = null;
      if (token) {
        try {
          userId = readToken(token).id;
        } catch {
          // Guests may chat unauthenticated
        }
      }

      const rateKey = userId ? `user:${userId}` : `ip:${req.ip}`;
      if (isRateLimited(rateKey)) {
        return res.status(429).json({ message: 'Too many messages — please wait a moment before sending another.' });
      }

      const message = req.body?.message;
      if (typeof message !== 'string' || !message.trim() || message.length > 1000) {
        return res.status(400).json({ message: 'Message must be between 1 and 1000 characters.' });
      }

      const history = Array.isArray(req.body?.history) ? req.body.history : [];
      const context = req.body?.context || {};

      // If GEMINI_API_KEY is not configured, gracefully run local intelligent copilot engine
      if (!process.env.GEMINI_API_KEY) {
        const offlineResult = await buildLocalAssistantReply(message, history, context);
        return res.json(offlineResult);
      }

      // Live Gemini call with automatic fallback on quota/timeout/error
      try {
        const aiResult = await buildGeminiAssistantReply(message, history, context);
        return res.json(aiResult);
      } catch (geminiError) {
        console.warn('Gemini API call encountered an error, falling back to local copilot engine:', geminiError.message);
        const fallbackResult = await buildLocalAssistantReply(message, history, context);
        return res.json(fallbackResult);
      }
    } catch (error) {
      next(error);
    }
  });

  // Backwards compatibility alias for /api/chatbot
  app.post('/api/chatbot', async (req, res, next) => {
    try {
      const message = req.body?.message;
      if (typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ message: 'Message is required.' });
      }
      const history = Array.isArray(req.body?.history) ? req.body.history : [];
      const context = req.body?.context || {};

      let result;
      if (!process.env.GEMINI_API_KEY) {
        result = await buildLocalAssistantReply(message, history, context);
      } else {
        try {
          result = await buildGeminiAssistantReply(message, history, context);
        } catch {
          result = await buildLocalAssistantReply(message, history, context);
        }
      }

      // Return both format conventions
      return res.json({
        reply: result.reply,
        suggestion: result.suggestedDesign,
        suggestedDesign: result.suggestedDesign,
        toolAction: result.toolAction,
      });
    } catch (error) {
      next(error);
    }
  });
}

module.exports = {
  registerAssistantRoutes,
  buildLocalAssistantReply,
  buildGeminiAssistantReply,
  getOrderTracking,
  getPricingRules,
  getBakeryFlavors,
  calculateServings,
  sanitizeDesignV2,
};
