export type OcrQuality = 'ok' | 'rotated' | 'blurry';

export type OcrResult = {
  text: string;
  quality: OcrQuality;
};

export type OcrAdapter = {
  read: (bytes: Uint8Array, mime: string) => Promise<OcrResult>;
};

export function createMockOcrAdapter(options?: {
  fail?: boolean;
  text?: string;
  quality?: OcrQuality;
}): OcrAdapter {
  return {
    async read() {
      if (options?.fail) {
        throw new Error('OCR servisi yanıt vermedi');
      }
      return {
        text: options?.text ?? '',
        quality: options?.quality ?? 'ok',
      };
    },
  };
}
