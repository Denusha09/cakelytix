# Curated 3D Asset Pricing Review

This file documents the Phase 1 customer pricing applied in
`cake-assets.production.json`.

All prices are in LKR and follow the existing CakeDesignV2 conventions:

- Existing shaped cake template sculpting charges use roughly Rs. 2,100 to
  Rs. 3,200.
- Existing simple decoration add-ons use roughly Rs. 120 to Rs. 500 each.
- Prices are server-authoritative. The frontend may display them, but save,
  cart, checkout, and order snapshots must use backend recalculation.

## Template Prices

- Koi pond sculpted cake: Rs. 2,200
- Sports football sculpted cake: Rs. 2,100
- Stylized racer cake: Rs. 2,600
- Retrowave low-poly cruiser cake: Rs. 2,400
- Little pond mini sculpted cake: Rs. 2,200

## Decoration Price Bands

- Small simple accents, stars, hearts, coins, cookies, fruit, flowers:
  Rs. 160 to Rs. 220
- Food and nature pieces with more detail: Rs. 220 to Rs. 350
- Banners, flags, keys, balloons, trains, vehicles, roses: Rs. 300 to Rs. 500
- Larger royal/castle toppers: Rs. 500 to Rs. 650

These are reviewable bakery configuration values, not customer-submitted
prices. Any future bakery-specific override should be applied server-side.
