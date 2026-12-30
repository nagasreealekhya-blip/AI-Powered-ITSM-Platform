import { initProvider, getProvider } from './factory';
import { AiProvider, AiClassificationResult } from './provider';

describe('AI Provider Factory', () => {
  beforeAll(() => {
    // Ensure a deterministic provider based on env var
    process.env.AI_PROVIDER = 'ollama'; // use ollama for test suite
    initProvider();
  });

  it('should initialize a provider and return an instance via getProvider', () => {
    const provider = getProvider() as AiProvider;
    expect(provider).toBeDefined();
    // verify it has the classify method
    expect(typeof provider.classify).toBe('function');
  });

  it('should classify a simple incident text and return a result', async () => {
    const provider = getProvider() as AiProvider;
    const result: AiClassificationResult = await provider.classify(
      'My laptop won\'t connect to the corporate Wi‑Fi network.'
    );
    // The Ollama fallback returns a minimal result; just ensure shape is correct
    expect(result).toHaveProperty('category');
    expect(typeof result.category).toBe('string');
    // confidence may be undefined; that's fine
  });
});
