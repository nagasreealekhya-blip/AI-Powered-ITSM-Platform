import { AiProvider, AiClassificationResult } from './provider';
import axios from 'axios';

export class OpenAIProvider extends AiProvider {
  private readonly apiKey: string;
  private readonly endpoint = 'https://api.openai.com/v1/chat/completions';

  constructor() {
    super(); // required for derived class constructor
    // Expect OPENAI_API_KEY in the environment
    this.apiKey = process.env.OPENAI_API_KEY ?? '';
  }

  /**
   * Calls OpenAI's chat completion to get a category/severity suggestion.
   * In a real deployment you would engineer the prompt to return JSON.
   */
  async classify(text: string): Promise<AiClassificationResult> {
    if (!this.apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const prompt = `
You are an IT service management assistant. Given the following incident description, return a JSON object with:
- "category": one of [ "Hardware", "Software", "Network", "Access", "Policy", "Other" ]
- "severity": one of [ "P1", "P2", "P3" ]
- "confidence": a number 0-1

Incident description: "${text}"
`;

    const response = await axios.post(
      this.endpoint,
      {
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0,
      },
      {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        timeout: 8000,
      }
    );

    const content = response.data.choices[0].message.content.trim();
    try {
      const parsed = JSON.parse(content);
      return {
        category: parsed.category || 'Other',
        severity: parsed.severity,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : undefined,
      };
    } catch {
      // Fallback if the model didn't return valid JSON
      return { category: 'Other', severity: undefined, confidence: 0 };
    }
  }
}
