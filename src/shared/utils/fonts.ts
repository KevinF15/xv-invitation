import { wait } from "./dom";

const CANVAS_FONT_FACES = [
  '400 1em "Cinzel Decorative"',
  '700 1em "Cinzel Decorative"',
  '600 1em "Cormorant Garamond"',
  '700 1em "Cormorant Garamond"',
  'italic 600 1em "Cormorant Garamond"',
  'italic 700 1em "Cormorant Garamond"',
  '400 1em "Great Vibes"',
] as const;

export function waitForFonts(timeoutMs = 2000): Promise<void> {
  if (!("fonts" in document)) {
    return Promise.resolve();
  }

  const loads = CANVAS_FONT_FACES.map((font) =>
    document.fonts.load(font, "Érase una vez ÁÉÍÓÚñ").catch(() => undefined)
  );

  return Promise.race([
    Promise.all([...loads, document.fonts.ready])
      .then(() => undefined)
      .catch(() => undefined),
    wait(timeoutMs),
  ]);
}
