import { api } from './api';
import type { CakeDesignV2 } from '../types/cakeDesign';

export type AssistantRole = 'user' | 'assistant';

export type OrderTrackingData = {
  found: boolean;
  orderId?: number;
  cakeName?: string;
  orderStatus?: string;
  deliveryStatus?: string;
  stageName?: string;
  stageIndex?: number;
  etaMinutes?: number | null;
  remainingDistanceKm?: number | null;
  estimatedDeliveryTime?: string | null;
  createdAt?: string;
  amount?: number;
  message?: string;
  kitchenStages?: {
    stage1Baking: boolean;
    stage2CrumbCoating: boolean;
    stage3Decorating: boolean;
  };
};

export type ServingCalculationData = {
  guests: number;
  tiers: number;
  diameterDesc: string;
  weightKg: number;
  coffeePortions: number;
  dessertPortions: number;
};

export type BudgetOptimizationData = {
  budget: number;
  estimatedTotal: number;
  tiers: number;
};

export type AssistantToolAction =
  | { type: 'orderTracking'; data: OrderTrackingData }
  | { type: 'servingCalculation'; data: ServingCalculationData }
  | { type: 'budgetOptimization'; data: BudgetOptimizationData }
  | { type: 'flavorSommelier'; data: { isDietary?: boolean } }
  | { type: 'promptTo3D'; data: { designName: string } }
  | { type: string; data: any };

export type AssistantMessage = {
  id: string;
  role: AssistantRole;
  content: string;
  suggestedDesign?: CakeDesignV2;
  toolAction?: AssistantToolAction;
  timestamp: string;
};

export type AssistantChatResponse = {
  reply: string;
  suggestedDesign?: CakeDesignV2;
  toolAction?: AssistantToolAction;
};

export async function sendAssistantChat(
  message: string,
  history: Array<{ role: string; content: string }>,
  context?: { currentDesign?: any; currentOrderId?: number }
): Promise<AssistantChatResponse> {
  return api<AssistantChatResponse>('/assistant/chat', {
    method: 'POST',
    body: JSON.stringify({
      message,
      history: history.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
        content: m.content,
      })),
      context,
    }),
  });
}
