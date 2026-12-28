/**
 * AI Chatbot API service — typed client for the AI chatbot endpoint.
 */
import { api } from '@/lib/api';
import type { ChatbotMessage, ChatbotResponse } from '@/types';

const BASE = '/api/v1/ai/chatbot';

export const chatbotService = {
  /** Send a message to the AI chatbot */
  send: (message: ChatbotMessage) =>
    api.post<ChatbotResponse>(BASE, message),
};
