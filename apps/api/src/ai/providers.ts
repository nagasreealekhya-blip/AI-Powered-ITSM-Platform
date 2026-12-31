import { Logger } from '@nestjs/common';
import { env } from '../config/env';
import type { AiProvider, ChatMessage } from './ai.types';

async function postJson(url: string, body: unknown, headers: Record<string, string>, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`LLM provider responded ${res.status}: ${text.slice(0, 300)}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export class OllamaProvider implements AiProvider {
  readonly id = 'ollama' as const;
  readonly model = env.OLLAMA_MODEL;
  private readonly logger = new Logger('OllamaProvider');

  async chat(messages: ChatMessage[], options?: { json?: boolean; temperature?: number; timeoutMs?: number }): Promise<string> {
    const data = await postJson(
      `${env.OLLAMA_BASE_URL.replace(/\/$/, '')}/api/chat`,
      {
        model: this.model,
        messages,
        stream: false,
        think: false, // qwen3-style models otherwise spend time on hidden reasoning
        ...(options?.json ? { format: 'json' } : {}),
        options: { temperature: options?.temperature ?? 0.2 },
      },
      {},
      options?.timeoutMs ?? 25000,
    );
    return (data?.message?.content ?? '').trim();
  }

  async health(): Promise<boolean> {
    try {
      const res = await fetch(`${env.OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(3000) });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export class OpenAiProvider implements AiProvider {
  readonly id = 'openai' as const;
  readonly model = env.OPENAI_MODEL;

  async chat(messages: ChatMessage[], options?: { json?: boolean; temperature?: number; timeoutMs?: number }): Promise<string> {
    if (!env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY is not configured');
    const data = await postJson(
      'https://api.openai.com/v1/chat/completions',
      {
        model: this.model,
        messages,
        temperature: options?.temperature ?? 0.2,
        ...(options?.json ? { response_format: { type: 'json_object' } } : {}),
      },
      { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      options?.timeoutMs ?? 20000,
    );
    return (data?.choices?.[0]?.message?.content ?? '').trim();
  }
}
