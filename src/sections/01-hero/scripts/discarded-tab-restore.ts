import { STORAGE_KEYS } from "@shared/constants/storage";
import { dispatchAppEvent } from "@shared/types/events";
import type { DiscardableDocument } from "@shared/types/window";
import { readStorage, removeStorage, writeStorage } from "@shared/utils/storage";

export function attachScrollPersistence(): void {
  const saveCurrentScroll = () => {
    if (!document.body.classList.contains("book-locked")) {
      writeStorage("session", STORAGE_KEYS.scrollY, String(Math.round(window.scrollY)));
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) saveCurrentScroll();
  });
  window.addEventListener("pagehide", saveCurrentScroll);
}

export function markBookOpenedSession(): void {
  writeStorage("session", STORAGE_KEYS.bookOpened, "1");
}

export function tryRestoreDiscardedStory(
  heroSection: HTMLElement,
  storySection: HTMLElement | null
): boolean {
  const wasDiscarded = Boolean((document as DiscardableDocument).wasDiscarded);
  if (!wasDiscarded || readStorage("session", STORAGE_KEYS.bookOpened) !== "1") {
    removeStorage("session", STORAGE_KEYS.bookOpened);
    removeStorage("session", STORAGE_KEYS.scrollY);
    return false;
  }

  const savedScroll = Number(readStorage("session", STORAGE_KEYS.scrollY) ?? "0");
  heroSection.classList.add("is-opened");
  storySection?.classList.remove("is-awaiting-reveal");
  document.body.classList.remove("book-locked");
  document.body.style.overflowY = "auto";
  dispatchAppEvent("xv:story-restored");

  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      if (Number.isFinite(savedScroll) && savedScroll > 0) {
        window.scrollTo({ top: savedScroll, behavior: "instant" as ScrollBehavior });
      }
      window.dispatchEvent(new Event("resize"));
    });
  });

  return true;
}
