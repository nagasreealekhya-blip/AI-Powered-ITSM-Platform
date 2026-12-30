import { AiController } from './ai.controller';
import { getProvider, initProvider } from './factory';

describe('AI Controller', () => {
  beforeAll(() => {
    // Use ollama for test deterministic behaviour
    process.env.AI_PROVIDER = 'ollama';
    initProvider();
  });

  it('should classify a simple incident text via the controller', async () => {
    // We cannot instantiate the controller directly without Nest, but we can test the factory
    const provider = getProvider();
    expect(provider).toBeDefined();
    expect(typeof provider.classify).toBe('function');
    // Call classify with a dummy text
    const result = await provider.classify('My laptop wont connect to Wi‑Fi.');
    expect(result).toHaveProperty('category');
    expect(typeof result.category).toBe('string');
  });
});
