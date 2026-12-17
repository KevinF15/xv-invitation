async function initPreline() {
  const { HSStaticMethods } = await import("preline/non-auto");
  HSStaticMethods?.autoInit();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initPreline);
} else {
  initPreline();
}

document.addEventListener("astro:page-load", initPreline);
