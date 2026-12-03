import { api } from './api';
import rawCatalogue from '../../backend/data/cake-assets.production.json';

export interface AssetLicense {
  name: string;
  author: string;
  source: string;
}

export interface DesignAsset {
  id: string;
  name: string;
  type: 'cake' | 'decoration';
  category: string;
  keywords: string[];
  colors: string[];
  modelPath: string;
  thumbnailPath: string | null;
  price: number | null;
  enabled: boolean;
  conversionRequired: boolean;
  fileSizeBytes?: number;
  formattedSize?: string;
  license: AssetLicense;
}

export interface DesignAssetListResponse {
  assets: DesignAsset[];
  total: number;
  types: string[];
  categories: string[];
}

export interface DesignAssetFilter {
  search?: string;
  type?: 'cake' | 'decoration' | 'all';
  category?: string;
  color?: string;
  limit?: number;
}

// Static catalogue of all approved 35 assets for immediate client-side availability
export const CURATED_ASSETS: DesignAsset[] = (rawCatalogue.assets as DesignAsset[]).filter((a) => a.enabled);

export const CURATED_ASSETS_BY_ID = new Map<string, DesignAsset>(
  CURATED_ASSETS.map((asset) => [asset.id, asset])
);

export function getCuratedAssetById(id: string): DesignAsset | null {
  return CURATED_ASSETS_BY_ID.get(id) || null;
}

export function getDecorationModelPath(assetId: string): string | null {
  const asset = CURATED_ASSETS_BY_ID.get(assetId);
  if (asset && asset.type === 'decoration') {
    return asset.modelPath;
  }
  return null;
}

export function isCuratedDecoration(assetId: string): boolean {
  const asset = CURATED_ASSETS_BY_ID.get(assetId);
  return Boolean(asset && asset.type === 'decoration');
}

export function isCuratedTemplate(templateId: string): boolean {
  const asset = CURATED_ASSETS_BY_ID.get(templateId);
  return Boolean(asset && asset.type === 'cake');
}

export function formatAssetPrice(price: number | null): string {
  if (price === null || price === undefined) {
    return 'Price pending';
  }
  return `Rs. ${price.toLocaleString()}`;
}

export async function fetchDesignAssets(filters: DesignAssetFilter = {}): Promise<DesignAssetListResponse> {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.color) params.set('color', filters.color);
  if (filters.limit) params.set('limit', String(filters.limit));

  const query = params.toString();
  try {
    return await api<DesignAssetListResponse>(`/design-assets${query ? `?${query}` : ''}`);
  } catch (error) {
    console.warn('[DesignAssets] API fetch failed, using curated offline catalogue:', error);
    // Offline fallback
    let filtered = [...CURATED_ASSETS];
    if (filters.type && filters.type !== 'all') {
      filtered = filtered.filter((a) => a.type === filters.type);
    }
    if (filters.category && filters.category !== 'all') {
      filtered = filtered.filter((a) => a.category.toLowerCase() === filters.category!.toLowerCase());
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.keywords.some((k) => k.toLowerCase().includes(q)) ||
          a.colors.some((color) => color.toLowerCase().includes(q))
      );
    }
    return {
      assets: filters.limit ? filtered.slice(0, filters.limit) : filtered,
      total: filtered.length,
      types: ['cake', 'decoration'],
      categories: Array.from(new Set(CURATED_ASSETS.map((a) => a.category))),
    };
  }
}

export async function fetchDesignAssetById(id: string): Promise<DesignAsset | null> {
  try {
    return await api<DesignAsset>(`/design-assets/${encodeURIComponent(id)}`);
  } catch {
    return getCuratedAssetById(id);
  }
}
