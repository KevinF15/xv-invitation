import { animate } from "motion";
import { ROYAL_EASE } from "@shared/constants/motion";
import { dispatchAppEvent } from "@shared/types/events";

function clearInlineRevealStyles(elements: HTMLElement[]): void {
  elements.forEach((el) => {
    el.style.removeProperty("opacity");
    el.style.removeProperty("filter");
    el.style.removeProperty("transform");
    el.style.removeProperty("will-change");
  });
}

export async function runEnchantedInkReveal(
  storySection: HTMLElement | null,
  is3D: boolean
): Promise<void> {
  if (!storySection) {
    dispatchAppEvent("xv:story-revealed");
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
    dispatchAppEvent("xv:story-revealed");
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
  dispatchAppEvent("xv:story-revealed");

  storySection.classList.remove("is-awaiting-reveal");
  clearInlineRevealStyles(animatedEls);
}
