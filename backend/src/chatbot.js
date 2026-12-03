const { readToken } = require('./auth');
const { business } = require('./config');

// Mirrors the customization catalog used by the frontend's Design Studio (src/types/cakeDesign.ts).
// Duplicated here (ids only, no pricing) so the backend can validate any design suggestion —
// from the AI model or the offline fallback — before it ever reaches the client.
const VALID = {
  occasion: new Set(['birthday', 'wedding', 'anniversary', 'corporate', 'baby-shower', 'graduation']),
  shape: new Set(['round', 'square', 'heart', 'hexagon', 'oval']),
  size: new Set(['6', '8', '10', '12']),
  tiers: new Set([1, 2, 3, 4]),
  filling: new Set(['vanilla', 'chocolate', 'strawberry', 'lemon', 'caramel']),
  frostingStyle: new Set(['smooth', 'rosette', 'drip', 'sculpted']),
  frostingTexture: new Set(['smooth', 'rustic', 'naked', 'semi-naked', 'ombre', 'marble', 'watercolor', 'galaxy', 'gold-leaf', 'silver-leaf', 'pearl', 'velvet', 'mirror-glaze']),
  decoration: new Set(['none', 'cherries', 'flowers', 'orchids', 'leaves', 'pearls', 'sprinkles', 'chocolate', 'macarons', 'cookies', 'oreos', 'kitkat', 'donuts', 'gold-balls', 'silver-balls', 'stars', 'hearts', 'ribbons', 'bows', 'crown']),
  topper: new Set(['none', 'candles', 'spark-candles', 'figurine', 'heart', 'star', 'grad-cap', 'number', 'photo', 'custom']),
};
const HEX = /^#[0-9a-f]{6}$/i;

function sanitizeSuggestion(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = {};
  for (const key of Object.keys(VALID)) {
    if (key in raw && VALID[key].has(raw[key])) out[key] = raw[key];
  }
  if (typeof raw.message === 'string') out.message = raw.message.slice(0, 60);
  if (typeof raw.frostingColor === 'string' && HEX.test(raw.frostingColor)) out.frostingColor = raw.frostingColor;
  if (typeof raw.decorationColor === 'string' && HEX.test(raw.decorationColor)) out.decorationColor = raw.decorationColor;
  return Object.keys(out).length ? out : undefined;
}

// --- Offline fallback: used whenever OPENAI_API_KEY is not configured, or if the live call fails. ---
// Keeps the assistant fully functional in local/demo environments with no external dependency.
function buildOfflineReply(message) {
  const text = message.toLowerCase();

  // Note: intentionally no trailing \b on most alternatives, so "hours", "opening", "pricing",
  // "allergic" etc. still match their root keyword — only the leading boundary is enforced.
  const faq = [
    { test: /\b(hi|hello|hey)\b/, reply: `Hi! I'm the ${business.name} assistant. I can suggest a cake design, or answer questions about pricing, delivery, and hours. What would you like?` },
    { test: /\b(hour|open|clos|timing)/, reply: `${business.name} is open ${business.openingHours}.` },
    { test: /\b(deliver)/, reply: `We currently deliver within ${business.deliveryArea}. You can track an active order from the Delivery Tracking page once it's placed.` },
    { test: /\b(contact|phone|call|email|reach)/, reply: `You can reach us at ${business.phone} or ${business.adminEmail}.` },
    { test: /\b(price|cost|how much)/, reply: 'Pricing depends on size, tiers, filling, and decorations — the Design Studio shows a live estimate as you customize, or check the Pricing page for a general breakdown.' },
    { test: /\b(egg|vegan|nut|allerg|gluten|dietary)/, reply: 'Eggless, nut-free, and gluten-free options are available as add-ons in the Design Studio when you customize a cake.' },
    { test: /\b(track|status of my order|where is my order)/, reply: "I can't look up individual orders here, but you can check live status from the My Orders and Delivery Tracking pages once you're signed in." },
  ];
  const matchedFaq = faq.find((entry) => entry.test.test(text));

  const wantsSuggestion = /\b(suggest|recommend|idea|design|build|creat|make me|cake for)/.test(text)
    || /\b(birthday|wedding|anniversary|corporate|graduat|baby)/.test(text);

  if (!wantsSuggestion) {
    return { reply: matchedFaq ? matchedFaq.reply : "I can suggest a cake design for an occasion (try \"suggest a wedding cake\") or answer questions about pricing, delivery, and hours — what would you like?" };
  }

  let suggestion = { occasion: 'birthday', shape: 'round', size: '8', tiers: 2, filling: 'vanilla', frostingStyle: 'smooth', frostingTexture: 'watercolor', decoration: 'flowers', topper: 'custom', frostingColor: '#f472b6' };
  let occasionLabel = 'birthday';

  if (/\b(princess|pink)\b/.test(text)) {
    suggestion = { occasion: 'birthday', shape: 'heart', size: '8', tiers: 2, filling: 'strawberry', frostingStyle: 'smooth', frostingTexture: 'pearl', decoration: 'crown', topper: 'custom', frostingColor: '#f472b6', decorationColor: '#eab308' };
    occasionLabel = 'princess-themed birthday';
  } else if (/\b(black|gold|luxury|elegant)\b/.test(text)) {
    const isWedding = /\bwedding\b/.test(text);
    suggestion = { occasion: isWedding ? 'wedding' : 'anniversary', shape: 'round', size: '10', tiers: isWedding ? 4 : 3, filling: 'chocolate', frostingStyle: 'sculpted', frostingTexture: 'gold-leaf', decoration: 'gold-balls', topper: 'custom', frostingColor: '#18110d', decorationColor: '#eab308' };
    occasionLabel = isWedding ? 'luxury wedding' : 'luxury anniversary';
  } else if (/\bbaby\b/.test(text)) {
    suggestion = { occasion: 'baby-shower', shape: 'oval', size: '8', tiers: 2, filling: 'vanilla', frostingStyle: 'smooth', frostingTexture: 'semi-naked', decoration: 'flowers', topper: 'figurine', frostingColor: '#86efac', decorationColor: '#f9a8d4' };
    occasionLabel = 'baby shower';
  } else if (/\bwedding\b/.test(text)) {
    suggestion = { occasion: 'wedding', shape: 'round', size: '12', tiers: 4, filling: 'vanilla', frostingStyle: 'smooth', frostingTexture: 'ombre', decoration: 'orchids', topper: 'none', frostingColor: '#ffffff', decorationColor: '#c084fc' };
    occasionLabel = 'wedding';
  } else if (/\b(corporate|graduat)/.test(text)) {
    const isGrad = /\bgraduat/.test(text);
    suggestion = { occasion: isGrad ? 'graduation' : 'corporate', shape: 'square', size: '10', tiers: 2, filling: 'chocolate', frostingStyle: 'smooth', frostingTexture: 'smooth', decoration: 'none', topper: isGrad ? 'grad-cap' : 'none', frostingColor: '#1f2937' };
    occasionLabel = isGrad ? 'graduation' : 'corporate';
  } else if (/\banniversary\b/.test(text)) {
    suggestion = { occasion: 'anniversary', shape: 'heart', size: '10', tiers: 2, filling: 'caramel', frostingStyle: 'rosette', frostingTexture: 'ombre', decoration: 'hearts', topper: 'heart', frostingColor: '#f43f5e', decorationColor: '#f43f5e' };
    occasionLabel = 'anniversary';
  }

  const article = /^[aeiou]/i.test(occasionLabel) ? 'an' : 'a';
  return {
    reply: `Here's ${article} ${occasionLabel} cake idea to get you started — open it in the Design Studio to fine-tune the colors, size, and decorations.`,
    suggestion: sanitizeSuggestion(suggestion),
  };
}

// --- Live mode: used when OPENAI_API_KEY is configured. ---
async function buildAiReply(message, history) {
  const OpenAI = require('openai');
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const catalog = Object.fromEntries(Object.entries(VALID).map(([key, set]) => [key, [...set]]));

  const systemPrompt = `You are the ${business.name} assistant, a Sri Lankan custom-cake bakery (currency ${business.currency}, open ${business.openingHours}, delivering to ${business.deliveryArea}). Contact: ${business.phone} / ${business.adminEmail}.
Answer bakery questions (pricing basis, hours, delivery, dietary options) briefly and helpfully.
When the customer wants cake ideas, propose ONE concrete design using only these values: ${JSON.stringify(catalog)}. "message" may be a short cake message under 60 characters. Colors must be 6-digit hex.
Always reply with ONLY a JSON object: {"reply": string, "suggestion": object|null}. "suggestion" must be null unless you are proposing a specific design.`;

  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      ...history,
      { role: 'user', content: message },
    ],
    response_format: { type: 'json_object' },
    max_tokens: 500,
    temperature: 0.7,
  });

  const parsed = JSON.parse(completion.choices[0].message.content);
  const reply = typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim().slice(0, 2000) : "Here's what I found.";
  return { reply, suggestion: sanitizeSuggestion(parsed.suggestion) };
}

// Simple in-memory sliding-window limiter: 15 messages per 5 minutes per caller. Adequate for a
// single-process demo deployment; a multi-instance production deployment should move this to Redis.
const requestLog = new Map();
function isRateLimited(key) {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const timestamps = (requestLog.get(key) || []).filter((t) => now - t < windowMs);
  timestamps.push(now);
  requestLog.set(key, timestamps);
  return timestamps.length > 15;
}

function registerChatbotRoutes(app) {
  app.post('/api/chatbot', async (req, res, next) => {
    try {
      const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
      let userId = null;
      if (token) { try { userId = readToken(token).id; } catch { /* guests may chat unauthenticated */ } }

      const rateKey = userId ? `user:${userId}` : `ip:${req.ip}`;
      if (isRateLimited(rateKey)) return res.status(429).json({ message: 'Too many messages — please wait a moment before sending another.' });

      const message = req.body?.message;
      if (typeof message !== 'string' || !message.trim() || message.length > 500) {
        return res.status(400).json({ message: 'Message must be between 1 and 500 characters.' });
      }
      const history = Array.isArray(req.body?.history)
        ? req.body.history
          .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
          .slice(-10)
          .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
        : [];

      if (!process.env.OPENAI_API_KEY) return res.json(buildOfflineReply(message));

      try {
        res.json(await buildAiReply(message, history));
      } catch (aiError) {
        console.error('Chatbot AI call failed, falling back to offline mode:', aiError.message);
        res.json(buildOfflineReply(message));
      }
    } catch (error) { next(error); }
  });
}

module.exports = { registerChatbotRoutes, sanitizeSuggestion, buildOfflineReply };
