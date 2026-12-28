import { dispatchAppEvent } from "@shared/types/events";
import type { BookTextureUrls } from "./book-3d-textures";

export function reportBootProgress(progress: number): void {
  const prev = window.__xvBootState ?? { progress: 0, bookDone: false, is3D: false };
  const next = Math.max(prev.progress, Math.min(1, progress));
  window.__xvBootState = { ...prev, progress: next };
  dispatchAppEvent("xv:book-3d-progress", { progress: next });
}

export function reportBootDone(is3D: boolean): void {
  window.__xvBootState = { progress: 1, bookDone: true, is3D };
  dispatchAppEvent("xv:book-3d-state", { ready: is3D });
}

export function readBookTextureUrls(canvas: HTMLCanvasElement): BookTextureUrls | null {
  const {
    closedCover,
    crest,
    innerCover,
    blankPage,
    spine,
    pageEdges,
    pageLeft,
    pageRight,
    illusRapunzel,
    illusAlice,
    illusKingdomRapunzel,
    illusKingdomAlice,
    openingBabies,
    openingChildArianna,
    openingChildArianny,
    openingXvArianna,
    openingXvArianny,
    coverTitle,
    coverNames,
    storyTitle,
    storyBody,
    parentsEyebrow,
    parentsFirst,
    parentsSecond,
    parentsConjunction,
    parentsNames,
    inviteEyebrow,
    twinFirst,
    twinSecond,
    inviteClosing,
  } = canvas.dataset;

  if (
    !closedCover ||
    !crest ||
    !innerCover ||
    !blankPage ||
    !spine ||
    !pageEdges ||
    !pageLeft ||
    !pageRight ||
    !illusRapunzel ||
    !illusAlice ||
    !illusKingdomRapunzel ||
    !illusKingdomAlice ||
    !openingBabies ||
    !openingChildArianna ||
    !openingChildArianny ||
    !openingXvArianna ||
    !openingXvArianny
  ) {
    return null;
  }

  return {
    closedCover,
    crest,
    innerCover,
    blankPage,
    spine,
    pageEdges,
    pageLeft,
    pageRight,
    illusRapunzel,
    illusAlice,
    illusKingdomRapunzel,
    illusKingdomAlice,
    openingBabies,
    openingChildArianna,
    openingChildArianny,
    openingXvArianna,
    openingXvArianny,
    coverTitle: coverTitle || "XV AÑOS",
    coverNames: coverNames || "Arianna y Arianny",
    storyTitle: storyTitle || "Dos historias, un mismo capítulo",
    storyBody: storyBody || "",
    parentsEyebrow: parentsEyebrow || "",
    parentsFirst: parentsFirst || "",
    parentsSecond: parentsSecond || "",
    parentsConjunction: parentsConjunction || "e",
    parentsNames: parentsNames || "",
    inviteEyebrow: inviteEyebrow || "",
    twinFirst: twinFirst || "",
    twinSecond: twinSecond || "",
    inviteClosing: inviteClosing || "",
  };
}
