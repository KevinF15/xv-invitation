export interface AppEventMap {
  "xv:bg-3d-ready": undefined;
  "xv:book-3d-progress": { progress: number };
  "xv:book-3d-state": { ready: boolean };
  "xv:open-book": { deferButtonReveal: boolean };
  "xv:opening-approaching": undefined;
  "xv:story-revealed": undefined;
  "xv:story-restored": undefined;
}

export type AppEventName = keyof AppEventMap;

export function dispatchAppEvent<K extends AppEventName>(
  name: K,
  ...args: AppEventMap[K] extends undefined ? [] : [detail: AppEventMap[K]]
): void {
  const detail = args[0];
  window.dispatchEvent(new CustomEvent(name, { detail }));
}

export function onAppEvent<K extends AppEventName>(
  name: K,
  handler: (detail: AppEventMap[K]) => void,
  options?: AddEventListenerOptions
): () => void {
  const listener = (event: Event) => {
    const customEvent = event as CustomEvent<AppEventMap[K]>;
    handler(customEvent.detail);
  };
  window.addEventListener(name, listener, options);
  return () => window.removeEventListener(name, listener, options);
}
