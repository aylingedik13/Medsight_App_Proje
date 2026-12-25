export function createMutex() {
  let chain = Promise.resolve();
  return async function withLock<T>(fn: () => Promise<T> | T): Promise<T> {
    let release: () => void = () => undefined;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = chain;
    chain = previous.then(() => next);
    await previous;
    try {
      return await fn();
    } finally {
      release();
    }
  };
}
