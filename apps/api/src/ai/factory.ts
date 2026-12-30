import { AiProvider } from './provider';
import { OpenAIProvider } from './openai.provider';
import { OllamaProvider } from './ollama.provider';

let providerInstance: AiProvider;

export function initProvider(): void {
  const mode = process.env.AI_PROVIDER?.toLowerCase() ?? 'ollama';
  switch (mode) {
    case 'openai':
      providerInstance = new OpenAIProvider();
      break;
    case 'ollama':
    default:
      providerInstance = new OllamaProvider();
      break;
  }
}

export function getProvider(): AiProvider {
  if (!providerInstance) {
    throw new Error('AI provider not initialized. Call initProvider() first.');
  }
  return providerInstance;
}
