export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiProvider {
  readonly id: 'local' | 'ollama' | 'openai';
  readonly model: string;
  chat(messages: ChatMessage[], options?: { json?: boolean; temperature?: number; timeoutMs?: number }): Promise<string>;
}

export interface Citation {
  id: string;
  title: string;
  type: 'KB' | 'INCIDENT';
  score?: number;
}

export interface TriageResult {
  category: string;
  priority: 'P1' | 'P2' | 'P3' | 'P4';
  impact: 'LOW' | 'MEDIUM' | 'HIGH';
  urgency: 'LOW' | 'MEDIUM' | 'HIGH';
  confidence: number;
  reasoning: string;
  provider: string;
}

export interface ScoredDocument {
  id: string;
  title: string;
  content: string;
  score: number;
  meta?: Record<string, unknown>;
}
