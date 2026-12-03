import type { CakeDesign } from '../types/cakeDesign';

const SIZE_PROFILE = {
  '6': { servings: [6, 8], weight: 0.9, calories: 310 },
  '8': { servings: [10, 14], weight: 1.5, calories: 330 },
  '10': { servings: [18, 24], weight: 2.4, calories: 350 },
  '12': { servings: [28, 36], weight: 3.5, calories: 370 },
} as const;

export interface CakeNutritionEstimate {
  weightKg: number;
  servings: string;
  calories: string;
  allergens: string[];
}

export function estimateCakeNutrition(design: CakeDesign): CakeNutritionEstimate {
  const profile = SIZE_PROFILE[design.size];
  const tierFactor = 1 + (design.tiers - 1) * 0.62;
  const heightFactor = design.tierHeight / 0.55;
  const textureFactor =
    design.frostingTexture === 'naked' ? 0.92 :
      design.frostingTexture === 'semi-naked' ? 0.96 :
        ['mirror-glaze', 'drip', 'gold-leaf', 'silver-leaf'].includes(design.frostingTexture) ? 1.08 :
          design.frostingTexture === 'ombre' ? 1.05 : 1;
  const dietaryFactor = design.eggless ? 0.97 : 1;
  const weightKg = profile.weight * tierFactor * heightFactor * textureFactor;
  const minimumCalories = Math.round(profile.calories * dietaryFactor * (design.glutenFree ? 1.04 : 1));
  const maximumCalories = Math.round(minimumCalories * (design.frostingStyle === 'drip' || design.frostingTexture === 'mirror-glaze' ? 1.28 : 1.18));
  const allergens = [
    !design.glutenFree && 'Gluten',
    !design.eggless && 'Egg',
    'Dairy',
    !design.nutFree && 'May contain nuts',
  ].filter(Boolean) as string[];

  return {
    weightKg: Math.round(weightKg * 10) / 10,
    servings: `${profile.servings[0]}–${profile.servings[1]}`,
    calories: `${minimumCalories}–${maximumCalories} kcal`,
    allergens,
  };
}
