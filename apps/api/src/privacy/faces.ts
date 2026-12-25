export type FaceAdapter = {
  detect: (bytes: Uint8Array, mime: string) => Promise<number | 'failed' | 'uncertain'>;
};

export function createMockFaceAdapter(options?: {
  faces?: number | 'failed' | 'uncertain';
}): FaceAdapter {
  return {
    async detect() {
      return options?.faces ?? 0;
    },
  };
}
