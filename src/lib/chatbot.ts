import { api } from './api';
import type { CakeDesign } from '../types/cakeDesign';

export type ChatMessage = { role: 'user' | 'assistant'; content: string; suggestion?: Partial<CakeDesign> };
type ChatResponse = { reply: string; suggestion?: Partial<CakeDesign> };

export async function sendChatMessage(message: string, history: { role: 'user' | 'assistant'; content: string }[]): Promise<ChatResponse> {
  return api<ChatResponse>('/chatbot', { method: 'POST', body: JSON.stringify({ message, history }) });
}
