import { animate, inView } from "motion";
import { ROYAL_EASE } from "@shared/constants/motion";
import { onDomReady, prefersReducedMotion } from "@shared/utils/dom";

export function initRevealAnimations(): void {
  const cards = document.querySelectorAll<HTMLElement>(".reveal-card");
  if (prefersReducedMotion()) {
    cards.forEach((card) => {
      card.style.opacity = "1";
      card.style.transform = "none";
    });
    return;
  }

  cards.forEach((card) => {
    card.style.opacity = "0";
    card.style.transform = "translateY(22px)";
  });

  inView(".reveal-card", (element) => {
    animate(
      element,
      { opacity: [0, 1], y: [22, 0] },
      { duration: 0.65, ease: ROYAL_EASE }
    );
  });
}

export function bootstrapRevealAnimations(): void {
  onDomReady(initRevealAnimations);
}
