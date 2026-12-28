// Gentle data use: a model file (glb or bin) that has NOT started downloading yet waits while the tab is hidden (screen off, another tab, another app) and starts when the tab is visible again.
// Nothing is dropped: a request that is waiting is simply started later, and a request that is cancelled while it waits (for example by the Stop button of the offline window) never starts.
// A download that is already running is not interrupted (a browser cannot pause a running fetch; it finishes). This covers the loading of layers in the background and "Save everything for offline use".
// Changing the anatomy model (Settings) reloads the page, and a reload cancels every running download by itself.
export interface DocLike {
  hidden: boolean;
  addEventListener(type: string, fn: () => void): void;
  removeEventListener(type: string, fn: () => void): void;
}
export interface WinLike { document: DocLike; fetch: typeof fetch; __dataSaver?: boolean }

const MODEL_FILE = /(?:^|\/)models\/[^?#]*\.(?:glb|bin)(?:[?#]|$)/i;

export function urlOf(input: unknown): string {
  if (typeof input === 'string') return input;
  const u = (input as { url?: unknown } | null | undefined)?.url;
  return typeof u === 'string' ? u : String(input ?? '');
}
export const isModelRequest = (input: unknown): boolean => MODEL_FILE.test(urlOf(input));

/** Resolves when the tab is visible (at once when it already is). Rejects with an AbortError when the signal is aborted first. */
export function whenVisible(doc: DocLike, signal?: AbortSignal | null): Promise<void> {
  if (!doc.hidden) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const done = (): void => { doc.removeEventListener('visibilitychange', onChange); signal?.removeEventListener('abort', onAbort); };
    const onChange = (): void => { if (!doc.hidden) { done(); resolve(); } };
    const onAbort = (): void => { done(); reject(new DOMException('Aborted', 'AbortError')); };
    if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
    doc.addEventListener('visibilitychange', onChange);
    signal?.addEventListener('abort', onAbort);
  });
}

export function wrapFetch(original: typeof fetch, doc: DocLike): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (doc.hidden && isModelRequest(input)) await whenVisible(doc, init?.signal ?? (input as { signal?: AbortSignal }).signal);
    return original(input as RequestInfo, init);
  }) as typeof fetch;
}

/** Wraps window.fetch once. */
export function startDataSaver(win: WinLike = window as unknown as WinLike): void {
  if (win.__dataSaver || typeof win.fetch !== 'function') return;
  win.__dataSaver = true;
  win.fetch = wrapFetch(win.fetch.bind(win), win.document);
}
