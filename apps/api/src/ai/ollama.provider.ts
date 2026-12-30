import { AiProvider, AiClassificationResult } from './provider';

export class OllamaProvider extends AiProvider {
  private readonly baseUrl = process.env.OLLAMA_URL ?? 'http://localhost:11434';

  async classify(text: string): Promise<AiClassificationResult> {
    const prompt = `
You are an IT service management assistant. Given the following incident description, return a JSON object with:
- "category": one of [ "Hardware", "Software", "Network", "Access", "Policy", "Other" ]
- "severity": one of [ "P1", "P2", "P3" ]
- "confidence": a number 0-1

Incident description: "${text}"
`;

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama3:8b',
        messages: [{ role: 'user', content: prompt }],
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama request failed: ${response.status}`);
    }
    const data = await response.json();
    const content = data.message?.content?.trim() ?? '';
    try {
      const parsed = JSON.parse(content);
      return {
        category: parsed.category || 'Other',
        severity: parsed.severity,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : undefined,
      };
    } catch {
      return { category: 'Other', severity: undefined, confidence: 0 };
    }
  }
}
