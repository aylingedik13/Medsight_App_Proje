export type DevErrorRecord = {
  step: string;
  name: string;
  message: string;
};

let lastError: DevErrorRecord | null = null;
let lastStep: string | null = null;
const listeners = new Set<() => void>();

function isDev(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__ === true;
}

function clip(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 180);
}

export function describeCaughtError(error: unknown): { name: string; message: string } {
  if (error instanceof Error) {
    return {
      name: error.name || 'Error',
      message: clip(error.message || 'hata'),
    };
  }
  if (typeof error === 'string') {
    return { name: 'Error', message: clip(error) };
  }
  return { name: 'Error', message: 'bilinmeyen hata' };
}

export function recordDevStep(step: string): void {
  lastStep = clip(step);
  if (isDev()) {
    console.log(lastStep);
  }
  for (const listener of listeners) listener();
}

export function recordDevError(step: string, error: unknown): void {
  const described = describeCaughtError(error);
  lastError = { step, name: described.name, message: described.message };
  if (isDev()) {
    console.warn(`Son hata: ${lastError.step} / ${lastError.name} / ${lastError.message}`);
  }
  for (const listener of listeners) listener();
}

export function recordDevHttpError(step: string, status: number, message = `HTTP ${status}`): void {
  recordDevError(step, Object.assign(new Error(message), { name: String(status) }));
}

export function getLastDevError(): DevErrorRecord | null {
  return lastError;
}

export function getLastDevStep(): string | null {
  return lastStep;
}

export function formatLastDevError(record: DevErrorRecord | null): string | null {
  if (!record) return null;
  return `${record.step} / ${record.name} / ${record.message}`;
}

export function subscribeDevError(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearLastDevError(): void {
  lastError = null;
  lastStep = null;
  for (const listener of listeners) listener();
}
