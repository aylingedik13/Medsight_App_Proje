import { MAX_IMAGE_EDGE, MAX_UPLOAD_BYTES } from '@medsight/shared';

import { base64ByteLength, IMAGE_COMPRESS, resizeForMaxEdge } from './prepare-image';

describe('görsel hazırlama sınırları', () => {
  it('en uzun kenarı 1600 ile sınırlar', () => {
    expect(IMAGE_COMPRESS).toBe(0.8);
    expect(resizeForMaxEdge(3200, 1800)).toEqual({ width: MAX_IMAGE_EDGE });
    expect(resizeForMaxEdge(1200, 2400)).toEqual({ height: MAX_IMAGE_EDGE });
    expect(resizeForMaxEdge(800, 600)).toBeNull();
  });

  it('base64 boyutunu bayta çevirir ve yükleme tavanını bilir', () => {
    expect(base64ByteLength('abcd')).toBe(3);
    expect(MAX_UPLOAD_BYTES).toBe(8 * 1024 * 1024);
  });
});
