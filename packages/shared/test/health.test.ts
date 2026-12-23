import { describe, expect, it } from 'vitest';
import { checkHealth } from '../src/health.ts';

describe('checkHealth', () => {
  it('bağımlılıklar ayaktayken 200 döner', async () => {
    const result = await checkHealth({
      pingDatabase: async () => true,
      pingRedis: async () => true,
    });
    expect(result.httpStatus).toBe(200);
    expect(result.body.status).toBe('ok');
  });

  it('veritabanı kapalıyken 503 döner', async () => {
    const result = await checkHealth({
      pingDatabase: async () => false,
      pingRedis: async () => true,
    });
    expect(result.httpStatus).toBe(503);
    expect(result.body.database).toBe('down');
  });
});
