/* global console, process */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const skipDirs = new Set(['.git', 'node_modules', '.expo', 'dist', 'coverage', 'design']);
const skipFiles = new Set(['pnpm-lock.yaml']);
const patterns = [
  { name: 'AWS access key', regex: /AKIA[0-9A-Z]{16}/ },
  { name: 'Private key', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'Generic assigned secret', regex: /(api[_-]?key|secret|password|token)\s*[:=]\s*['"][A-Za-z0-9_-]{16,}['"]/i },
];

async function walk(dir, files = []) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) {
        await walk(full, files);
      }
      continue;
    }
    if (skipFiles.has(entry.name)) {
      continue;
    }
    files.push(full);
  }
  return files;
}

const files = await walk(root);
const findings = [];

for (const file of files) {
  const info = await stat(file);
  if (info.size > 1_000_000) {
    continue;
  }
  const relative = path.relative(root, file);
  if (relative === '.env' || relative.endsWith(`${path.sep}.env`)) {
    continue;
  }
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    continue;
  }
  for (const pattern of patterns) {
    if (pattern.regex.test(text)) {
      findings.push(`${relative}: ${pattern.name}`);
    }
  }
}

if (findings.length > 0) {
  console.error('Gizli anahtar taraması başarısız:');
  for (const finding of findings) {
    console.error(`- ${finding}`);
  }
  process.exit(1);
}

console.log('Gizli anahtar taraması temiz.');
