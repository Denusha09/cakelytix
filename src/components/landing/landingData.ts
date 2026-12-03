import {
  Box,
  CreditCard,
  FileCheck2,
  Layers3,
  MapPinned,
  MousePointer2,
  Palette,
  Save,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { OCCASION_PRESETS, type CakeDesign, type OccasionType } from '../../types/cakeDesign';

export type CakeListing = {
  id: string | number;
  slug?: string;
  name: string;
  occasion: OccasionType;
  price: number;
  serves: string;
  tag: string;
  description: string;
  colors: string[];
  preset: Partial<CakeDesign>;
  image_url?: string | null;
  imageUrl?: string | null;
  image?: string | null;
  thumbnail_url?: string | null;
  category?: string;
  is_featured?: boolean;
  is_available?: boolean;
  status?: string;
  updated_at?: string | null;
  updatedAt?: string | null;
};

export const fallbackCakes: CakeListing[] = [
  {
    id: 'blush-birthday', name: 'Blush Birthday Rosette', occasion: 'birthday', price: 6800,
    serves: '10-14', tag: 'Celebration', description: 'Strawberry cream, rosette piping and a soft blush finish.',
    colors: ['#d96f58', '#f7d7cf', '#fff4e6'], preset: { ...OCCASION_PRESETS.birthday, size: '8', tiers: 2, shape: 'round' },
  },
  {
    id: 'ivory-wedding', name: 'Ivory Wedding Pearl', occasion: 'wedding', price: 14500,
    serves: '24-36', tag: 'Signature', description: 'Tall ivory tiers with pearl details and restrained gold accents.',
    colors: ['#fff7e8', '#c89b4b', '#efe1cd'], preset: { ...OCCASION_PRESETS.wedding, size: '10', tiers: 3, shape: 'round' },
  },
  {
    id: 'cocoa-graduation', name: 'Midnight Cocoa', occasion: 'graduation', price: 10200,
    serves: '18-24', tag: 'Rich cocoa', description: 'Deep chocolate layers with a polished gold celebration finish.',
    colors: ['#24130d', '#b87639', '#e0b35d'], preset: { ...OCCASION_PRESETS.graduation, size: '10', tiers: 2, shape: 'hexagon' },
  },
  {
    id: 'mint-baby', name: 'Mint Garden Bloom', occasion: 'baby-shower', price: 7600,
    serves: '10-14', tag: 'Soft pastel', description: 'A gentle mint finish with florals and pearl details.',
    colors: ['#9db9a4', '#f0c1bd', '#fffaf0'], preset: { ...OCCASION_PRESETS['baby-shower'], size: '8', tiers: 2, shape: 'oval' },
  },
  {
    id: 'caramel-heart', name: 'Caramel Heart', occasion: 'anniversary', price: 8200,
    serves: '10-14', tag: 'Sculpted', description: 'A heart-shaped caramel cake with warm metallic details.',
    colors: ['#a75a37', '#d2a35d', '#f8e8d5'], preset: { ...OCCASION_PRESETS.anniversary, size: '8', tiers: 2, shape: 'heart' },
  },
  {
    id: 'sage-corporate', name: 'Sage Office Launch', occasion: 'corporate', price: 8400,
    serves: '18-24', tag: 'Modern', description: 'A clean square cake designed for launches and team celebrations.',
    colors: ['#6f8872', '#f6eee2', '#563729'], preset: { ...OCCASION_PRESETS.corporate, size: '10', tiers: 2, shape: 'square' },
  },
];

export type LandingItem = { number: string; title: string; copy: string; icon: LucideIcon };

export const workflow: LandingItem[] = [
  { number: '01', title: 'Describe or choose', copy: 'Begin with a catalogue cake, a shaped template or a clear prompt for the celebration.', icon: Sparkles },
  { number: '02', title: 'Make every detail yours', copy: 'Set tiers, shape, sponge, filling, frosting, colour, decoration and surface text.', icon: Palette },
  { number: '03', title: 'Review before baking', copy: 'Orbit the live 3D cake while the connected design and price stay visible.', icon: Box },
  { number: '04', title: 'Order with confidence', copy: 'Save the design, review server-verified pricing and continue to secure checkout.', icon: CreditCard },
];

export const capabilities: LandingItem[] = [
  { number: '01', title: 'Prompt-to-cake concepts', copy: 'Turn a shaped-cake idea into a supported starting point for customisation.', icon: Sparkles },
  { number: '02', title: '2D surface design', copy: 'Arrange messages, uploaded imagery and decorative surface elements.', icon: MousePointer2 },
  { number: '03', title: 'Interactive 3D preview', copy: 'Inspect tiers, proportions, colours and details from every angle.', icon: Layers3 },
  { number: '04', title: 'Server-verified pricing', copy: 'Pricing is recalculated by the backend before an order is accepted.', icon: ShieldCheck },
  { number: '05', title: 'Secure Stripe checkout', copy: 'Checkout sessions are created through the protected payment flow.', icon: CreditCard },
  { number: '06', title: 'Live delivery updates', copy: 'Follow confirmed deliveries through the existing tracking experience.', icon: MapPinned },
];

export interface LandingTemplateItem {
  id: string;
  name: string;
  status: string;
  copy: string;
  thumbnailUrl: string;
}

export const templates: readonly LandingTemplateItem[] = [
  { id: 'candy-covered', name: 'Candy-Covered', status: 'Local 3D model', copy: 'A vibrant celebration cake covered in colourful candies and confectionery.', thumbnailUrl: '/models/cakes/candy-covered/thumbnail.webp' },
  { id: 'cream-cake', name: 'Cream & Headphones', status: 'Local 3D model', copy: 'A modern sculpted music celebration cake featuring frosted headphones.', thumbnailUrl: '/models/cakes/cream-cake/thumbnail.webp' },
  { id: 'chocolate-strawberry', name: 'Chocolate Strawberry', status: 'Local 3D model', copy: 'Rich chocolate cake layered with luscious chocolate-dipped strawberries.', thumbnailUrl: '/models/cakes/chocolate-strawberry/thumbnail.webp' },
  { id: 'marzipan-holiday', name: 'Marzipan Holiday', status: 'Local 3D model', copy: 'A festive holiday celebration cake handcrafted with almond marzipan.', thumbnailUrl: '/models/cakes/marzipan-holiday/thumbnail.webp' },
  { id: 'animal', name: 'Animal Figurines', status: 'Local 3D model', copy: 'Playful sculpted animal characters for safari and jungle celebrations.', thumbnailUrl: '/models/cakes/animal/thumbnail.webp' },
  { id: 'wedding', name: 'Floral Wedding', status: 'Local 3D model', copy: 'An elegant multi-tiered white cake crowned with handcrafted sugar roses.', thumbnailUrl: '/models/cakes/wedding/thumbnail.webp' },
  { id: 'fish', name: 'Koi Pond Fish', status: 'Local 3D model', copy: 'Artisanal sculpted koi pond with realistic aquatic landscape details.', thumbnailUrl: '/models/cakes/fish/thumbnail.webp' },
  { id: 'car', name: 'Racing Car', status: 'Local 3D model', copy: 'Streamlined sports racer cake sculpted with aerodynamics and spoilers.', thumbnailUrl: '/models/cakes/car/thumbnail.webp' },
  { id: 'football', name: 'Sports Football', status: 'Local 3D model', copy: 'A classic sports celebration cake ready for custom team colours.', thumbnailUrl: '/models/cakes/football/thumbnail.webp' },
  { id: 'lion', name: 'Lion', status: 'Procedural fallback', copy: 'A supported sculpted starting point for safari celebrations.', thumbnailUrl: '' },
  { id: 'butterfly', name: 'Butterfly', status: 'Procedural fallback', copy: 'A soft, symmetrical concept for garden celebrations.', thumbnailUrl: '' },
  { id: 'rabbit', name: 'Rabbit', status: 'Procedural fallback', copy: 'A gentle character direction for birthdays and baby showers.', thumbnailUrl: '' },
  { id: 'dinosaur', name: 'Dinosaur', status: 'Procedural fallback', copy: 'A bold prehistoric silhouette for playful celebrations.', thumbnailUrl: '' },
  { id: 'castle', name: 'Castle', status: 'Procedural fallback', copy: 'A tiered fairytale concept with architectural decoration.', thumbnailUrl: '' },
];

export const trustPoints = [
  ['Verified at the server', 'Cake totals are checked again by backend pricing logic.', ShieldCheck],
  ['Saved as a real specification', 'Design choices remain available for reopening and bakery review.', Save],
  ['Production-ready handoff', 'Staff can work from the same structured design the customer approved.', FileCheck2],
  ['Connected delivery workflow', 'Order status, map tracking and live updates stay part of one system.', MapPinned],
] as const;
