import { animate } from "motion";
import { ROYAL_EASE } from "@shared/constants/motion";
import { dispatchAppEvent, onAppEvent } from "@shared/types/events";
import { onDomReady, prefersReducedMotion } from "@shared/utils/dom";
import {
  attachScrollPersistence,
  markBookOpenedSession,
  tryRestoreDiscardedStory,
} from "./discarded-tab-restore";
import { runEnchantedInkReveal } from "./hero-reveal";

function initHeroBook(): void {
  const heroSection = document.getElementById("hero-section");
  const bookTrigger = document.getElementById("hero-book-trigger");
  const bookCard = document.getElementById("hero-book-card");
  const openBtn = document.getElementById("hero-open-btn");
  const sparkleBurst = document.getElementById("hero-sparkle-burst");
  const storySection = document.getElementById("story-section");

  if (!heroSection || !bookTrigger || !bookCard || !openBtn) return;

  attachScrollPersistence();

  if (tryRestoreDiscardedStory(heroSection, storySection)) {
    return;
  }

  if (document.body.classList.contains("book-locked")) {
    window.scrollTo(0, 0);
  }

  const reducedMotion = prefersReducedMotion();
  let isOpening = false;

  // Idle floating animation only runs for the 2D fallback (when WebGL 3D is inactive)
  let idleFallbackAnim =
    reducedMotion || document.documentElement.classList.contains("has-book-3d")
      ? null
      : animate(
          bookCard,
          { y: [0, -7, 0] },
          { duration: 4.2, repeat: Infinity, ease: "easeInOut" }
        );

  onAppEvent("xv:book-3d-state", (detail) => {
    if (detail?.ready) {
      idleFallbackAnim?.stop();
      idleFallbackAnim = null;
    }
  });

  const unlockStoryScroll = () => {
    heroSection.classList.add("is-opened");
    document.body.classList.remove("book-locked");
    document.body.style.overflowY = "auto";
    markBookOpenedSession();
    window.dispatchEvent(new Event("resize"));
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  const focusStoryHeading = () => {
    document.getElementById("story-section-heading")?.focus({ preventScroll: true });
  };

  const handleOpenBook = async () => {
    if (isOpening || document.body.classList.contains("is-loading")) return;
    isOpening = true;

    idleFallbackAnim?.stop();
    idleFallbackAnim = null;

    const book3D = window.__xvBook3D;
    const use3D = !reducedMotion && Boolean(book3D?.isReady());

    // 1. Start background audio inside the user gesture handler
    dispatchAppEvent("xv:open-book", { deferButtonReveal: use3D });

    // 2. Unified 3D path (Three.js canvas with real transparency)
    if (use3D && book3D) {
      heroSection.style.pointerEvents = "none";

      // Fade out the CTA cue and kill its float animation so it never reappears over the book
      openBtn.classList.add("is-hiding");
      animate(
        openBtn,
        { opacity: [1, 0], y: [0, 14] },
        { duration: 0.28, ease: "easeIn" }
      ).finished.then(() => {
        openBtn.hidden = true;
        openBtn.style.opacity = "0";
      });

      if (sparkleBurst) {
        animate(
          sparkleBurst,
          { opacity: [0, 0.32, 0], scale: [0.92, 1.12] },
          { duration: 1.4, delay: 0.45, ease: "easeOut" }
        );
      }

      const skipBtn = document.getElementById(
        "story-skip-opening-btn"
      ) as HTMLButtonElement | null;
      let openingFinished = false;

      const hideSkipButton = () => {
        if (!skipBtn) return;
        skipBtn.classList.remove("is-visible");
        skipBtn.hidden = true;
      };

      const handleSkipClick = () => {
        hideSkipButton();
        book3D.skipOpening();
      };

      const skipRevealTimer = window.setTimeout(() => {
        if (openingFinished || !skipBtn) return;
        skipBtn.hidden = false;
        window.requestAnimationFrame(() => {
          if (!openingFinished) {
            skipBtn.classList.add("is-visible");
          }
        });
      }, 700);

      skipBtn?.addEventListener("click", handleSkipClick, { once: true });

      let revealPromise: Promise<void> | null = null;
      const offApproaching = onAppEvent(
        "xv:opening-approaching",
        () => {
          storySection?.classList.add("is-revealing-ui");
          if (!revealPromise) {
            revealPromise = runEnchantedInkReveal(storySection, true);
          }
        },
        { once: true }
      );

      try {
        await book3D.open();
      } finally {
        offApproaching();
        openingFinished = true;
        window.clearTimeout(skipRevealTimer);
        skipBtn?.removeEventListener("click", handleSkipClick);
        hideSkipButton();
      }

      unlockStoryScroll();
      await (revealPromise ?? runEnchantedInkReveal(storySection, true));
      storySection?.classList.remove("is-revealing-ui");
      focusStoryHeading();
      return;
    }

    // 3. Clean 2D fallback (no WebGL or prefers-reduced-motion)
    storySection?.classList.remove("is-awaiting-reveal");

    if (reducedMotion) {
      await animate(heroSection, { opacity: [1, 0] }, { duration: 0.25, ease: "easeOut" }).finished;
    } else {
      openBtn.classList.add("is-hiding");
      animate(
        openBtn,
        { opacity: [1, 0], y: [0, 12] },
        { duration: 0.3, ease: "easeIn" }
      );
      await animate(
        bookCard,
        {
          rotateY: [0, -76],
          scale: [1, 1.06, 1.1],
          opacity: [1, 0.9, 0],
        },
        { duration: 0.85, ease: ROYAL_EASE }
      ).finished;
      await animate(heroSection, { opacity: [1, 0] }, { duration: 0.3, ease: "easeOut" }).finished;
    }

    unlockStoryScroll();
    dispatchAppEvent("xv:story-revealed");
    focusStoryHeading();
  };

  openBtn.addEventListener("click", handleOpenBook);
  bookTrigger.addEventListener("click", handleOpenBook);
  bookTrigger.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void handleOpenBook();
    }
  });
}

onDomReady(initHeroBook);
