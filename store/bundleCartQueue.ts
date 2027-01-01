let bundleSaveQueue = Promise.resolve();

export function enqueueBundleSave<T>(task: () => Promise<T>): Promise<T> {
  const run = bundleSaveQueue.then(task);
  bundleSaveQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function waitForBundleSaves() {
  return bundleSaveQueue;
}
