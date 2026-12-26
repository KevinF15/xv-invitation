import { wait } from "./dom";

export function waitForFonts(timeoutMs = 2000): Promise<void> {
  if (!("fonts" in document)) {
    return Promise.resolve();
  }
  return Promise.race([
    document.fonts.ready.then(() => undefined).catch(() => undefined),
    wait(timeoutMs),
  ]);
}
