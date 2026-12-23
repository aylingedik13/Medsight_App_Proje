import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const workerRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('worker başlangıcı', () => {
  it('eksik ortam değişkeninde açık hata ile kapanır', async () => {
    const result = await new Promise<{ code: number | null; output: string }>((resolve, reject) => {
      const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], {
        cwd: workerRoot,
        env: { NODE_ENV: 'test', PATH: process.env.PATH },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      child.stderr.on('data', (chunk: Buffer) => {
        output += chunk.toString();
      });
      child.on('error', reject);
      child.on('close', (code) => resolve({ code, output }));
    });

    expect(result.code).toBe(1);
    expect(result.output).toMatch(/Eksik veya geçersiz ortam değişkeni/);
  }, 20_000);
});
