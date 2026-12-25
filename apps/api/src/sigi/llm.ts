export type LlmChunk = {
  text: string;
};

export type LlmAdapter = {
  complete: (input: {
    question: string;
    chunks: string[];
    locale: 'tr' | 'en';
  }) => Promise<string>;
  stream: (input: {
    question: string;
    chunks: string[];
    locale: 'tr' | 'en';
  }) => AsyncIterable<LlmChunk>;
};

export function createMockLlmAdapter(options?: { fail?: boolean }): LlmAdapter {
  async function complete(input: { question: string; chunks: string[]; locale: 'tr' | 'en' }): Promise<string> {
    if (options?.fail) {
      throw new Error('LLM sağlayıcısı yanıt vermedi');
    }
    if (input.chunks.length === 0) {
      return input.locale === 'en'
        ? 'I could not find a verified source for this question.'
        : 'Bu soru için doğrulanmış kaynak bulamadım.';
    }
    return input.chunks.join(' ');
  }

  return {
    complete,
    async *stream(input) {
      const text = await complete(input);
      const parts = text.split(' ');
      for (const part of parts) {
        yield { text: `${part} ` };
      }
    },
  };
}
