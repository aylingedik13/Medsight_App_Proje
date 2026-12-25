import { describe, expect, it } from 'vitest';
import { detectMimeFromMagic, jpegHasExif, stripJpegExif } from '../src/upload.ts';

function jpegWithExif(): Uint8Array {
  return Uint8Array.from([
    0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9,
  ]);
}

describe('yükleme sihirli bayt ve EXIF', () => {
  it('JPEG imzasını tanır', () => {
    expect(detectMimeFromMagic(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
  });

  it('sahte türü reddeder', () => {
    expect(detectMimeFromMagic(Uint8Array.from([0x00, 0x01, 0x02, 0x03]))).toBeNull();
  });

  it('JPEG EXIF bloğunu siler', () => {
    const input = jpegWithExif();
    expect(jpegHasExif(input)).toBe(true);
    const stripped = stripJpegExif(input);
    expect(jpegHasExif(stripped)).toBe(false);
    expect(stripped[0]).toBe(0xff);
    expect(stripped[1]).toBe(0xd8);
  });
});
