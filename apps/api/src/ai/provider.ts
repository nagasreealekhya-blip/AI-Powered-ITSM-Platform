export interface AiClassificationResult {
  category: string;
  severity?: string;
  confidence?: number;
}

/**
 * Abstract base class for AI classification providers.
 * Subclasses must implement the `classify` method.
 */
export abstract class AiProvider {
  /**
   * Given a free‑text incident description, return the predicted category
   * (and optional severity) together with a confidence score.
   */
  abstract classify(text: string): Promise<AiClassificationResult>;
}
