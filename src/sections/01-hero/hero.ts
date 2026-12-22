import { animate } from "motion";

const ROYAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const BOOK_OPENED_KEY = "xv:book-opened";
const BOOK_SCROLL_KEY = "xv:scroll-y";

function readSessionValue(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionValue(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function removeSessionValue(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function clearInlineRevealStyles(elements: HTMLElement[]): void {
  elements.forEach((el) => {
    el.style.removeProperty("opacity");
    el.style.removeProperty("filter");
    el.style.removeProperty("transform");
    el.style.removeProperty("will-change");
  });
}

function initHeroBook() {
  const heroSection = document.getElementById("seccion-hero");
  const bookTrigger = document.getElementById("hero-book-trigger");
  const bookCard = document.getElementById("hero-book-card");
  const openBtn = document.getElementById("hero-open-btn");
  const sparkleBurst = document.getElementById("hero-sparkle-burst");
  const storySection = document.getElementById("seccion-cuento");

  if (!heroSection || !bookTrigger || !bookCard || !openBtn) return;

  const wasDiscarded = Boolean(
    (document as Document & { wasDiscarded?: boolean }).wasDiscarded
  );
  const saveCurrentScroll = () => {
    if (!document.body.classList.contains("book-locked")) {
      writeSessionValue(BOOK_SCROLL_KEY, String(Math.round(window.scrollY)));
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) saveCurrentScroll();
  });
  window.addEventListener("pagehide", saveCurrentScroll);

  if (wasDiscarded && readSessionValue(BOOK_OPENED_KEY) === "1") {
    const savedScroll = Number(readSessionValue(BOOK_SCROLL_KEY) ?? "0");
    heroSection.classList.add("is-opened");
    storySection?.classList.remove("is-awaiting-reveal");
    document.body.classList.remove("book-locked");
    document.body.style.overflowY = "auto";
    window.dispatchEvent(new CustomEvent("xv:story-restored"));

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (Number.isFinite(savedScroll) && savedScroll > 0) {
          window.scrollTo({ top: savedScroll, behavior: "instant" as ScrollBehavior });
        }
        window.dispatchEvent(new Event("resize"));
      });
    });
    return;
  }

  removeSessionValue(BOOK_OPENED_KEY);
  removeSessionValue(BOOK_SCROLL_KEY);

  if (document.body.classList.contains("book-locked")) {
    window.scrollTo(0, 0);
  }

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let isOpening = false;

  // Animación de flotación solo para el fallback 2D (cuando WebGL 3D no está activo)
  let idleFallbackAnim =
    prefersReducedMotion || document.documentElement.classList.contains("has-book-3d")
      ? null
      : animate(
          bookCard,
          { y: [0, -7, 0] },
          { duration: 4.2, repeat: Infinity, ease: "easeInOut" }
        );

  const onBook3DState = (event: Event) => {
    const ready = Boolean((event as CustomEvent<{ ready?: boolean }>).detail?.ready);
    if (ready) {
      idleFallbackAnim?.stop();
      idleFallbackAnim = null;
    }
  };
  window.addEventListener("xv:book-3d-state", onBook3DState);

  const runEnchantedInkReveal = async (is3D: boolean): Promise<void> => {
    if (!storySection) {
      window.dispatchEvent(new CustomEvent("xv:story-revealed"));
      return;
    }

    const targets: { el: HTMLElement | null; delay: number; duration: number }[] = [
      { el: storySection.querySelector<HTMLElement>(".story-header"), delay: 0, duration: 0.6 },
      ...(is3D
        ? []
        : [
            { el: storySection.querySelector<HTMLElement>(".story-left-title"), delay: 0.14, duration: 0.6 },
            {
              el: storySection.querySelector<HTMLElement>(".story-page-left .story-divider"),
              delay: 0.24,
              duration: 0.55,
            },
            { el: storySection.querySelector<HTMLElement>(".story-left-body"), delay: 0.34, duration: 0.65 },
          ]),
      { el: storySection.querySelector<HTMLElement>(".story-controls"), delay: 0.48, duration: 0.55 },
      { el: storySection.querySelector<HTMLElement>(".story-scroll-hint"), delay: 0.48, duration: 0.55 },
    ];

    const animatedEls: HTMLElement[] = [];
    const animations: Promise<unknown>[] = [];

    const audioRevealTimer = window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("xv:story-revealed"));
    }, 480);

    for (const item of targets) {
      if (!item.el) continue;
      animatedEls.push(item.el);
      animations.push(
        animate(
          item.el,
          {
            opacity: [0, 1],
            filter: ["blur(6px)", "blur(0px)"],
            y: [10, 0],
          },
          { duration: item.duration, delay: item.delay, ease: ROYAL_EASE }
        ).finished
      );
    }

    await Promise.all(animations);
    window.clearTimeout(audioRevealTimer);
    window.dispatchEvent(new CustomEvent("xv:story-revealed"));

    storySection.classList.remove("is-awaiting-reveal");
    clearInlineRevealStyles(animatedEls);
  };

  const unlockStoryScroll = () => {
    heroSection.classList.add("is-opened");
    document.body.classList.remove("book-locked");
    document.body.style.overflowY = "auto";
    writeSessionValue(BOOK_OPENED_KEY, "1");
    window.dispatchEvent(new Event("resize"));
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  const focusStoryHeading = () => {
    const storyHeading = document.getElementById("seccion-cuento-heading");
    storyHeading?.focus({ preventScroll: true });
  };

  const handleOpenBook = async () => {
    if (isOpening || document.body.classList.contains("is-loading")) return;
    isOpening = true;

    idleFallbackAnim?.stop();
    idleFallbackAnim = null;

    const book3D = window.__xvBook3D;
    const use3D = !prefersReducedMotion && Boolean(book3D?.isReady());

    // 1. Iniciar reproducción de música dentro del gesto del usuario
    window.dispatchEvent(
      new CustomEvent("xv:open-book", { detail: { deferButtonReveal: use3D } })
    );

    // 2. Ruta 3D unificada (Three.js con transparencia real)
    if (use3D && book3D) {
      heroSection.style.pointerEvents = "none";

      // Desvanecer el botón CTA mientras el libro 3D se nivela y abre
      animate(
        openBtn,
        { opacity: [1, 0], y: [0, 14] },
        { duration: 0.32, ease: "easeIn" }
      );

      if (sparkleBurst) {
        animate(
          sparkleBurst,
          { opacity: [0, 0.32, 0], scale: [0.92, 1.12] },
          { duration: 1.8, delay: 0.75, ease: "easeOut" }
        );
      }

      await book3D.open();

      unlockStoryScroll();
      await Promise.all([book3D.revealInk(), runEnchantedInkReveal(true)]);
      focusStoryHeading();
      return;
    }

    // 3. Fallback 2D limpio (sin WebGL o prefers-reduced-motion)
    storySection?.classList.remove("is-awaiting-reveal");

    if (prefersReducedMotion) {
      await animate(heroSection, { opacity: [1, 0] }, { duration: 0.25, ease: "easeOut" }).finished;
    } else {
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
    window.dispatchEvent(new CustomEvent("xv:story-revealed"));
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

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initHeroBook);
} else {
  initHeroBook();
}
