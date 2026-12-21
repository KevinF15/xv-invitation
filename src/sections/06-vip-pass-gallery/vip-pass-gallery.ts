type Html2CanvasFn = (
  element: HTMLElement,
  options?: {
    scale?: number;
    backgroundColor?: string | null;
    useCORS?: boolean;
    logging?: boolean;
  }
) => Promise<HTMLCanvasElement>;

declare global {
  interface Window {
    html2canvas?: Html2CanvasFn;
  }
}

const HTML2CANVAS_SRC = "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";
let html2canvasPromise: Promise<Html2CanvasFn> | null = null;

function loadHtml2Canvas(): Promise<Html2CanvasFn> {
  if (typeof window.html2canvas === "function") {
    return Promise.resolve(window.html2canvas);
  }
  if (html2canvasPromise) {
    return html2canvasPromise;
  }

  html2canvasPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = HTML2CANVAS_SRC;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => {
      if (typeof window.html2canvas === "function") {
        resolve(window.html2canvas);
      } else {
        html2canvasPromise = null;
        reject(new Error("html2canvas unavailable after load"));
      }
    };
    script.onerror = () => {
      html2canvasPromise = null;
      reject(new Error("Failed to load html2canvas"));
    };
    document.head.appendChild(script);
  });

  return html2canvasPromise;
}

function initVipPass() {
  const section = document.getElementById("seccion-pase");
  const guestNameEl = document.getElementById("pass-guest-name");
  const guestsCountEl = document.getElementById("pass-guests-count");
  const tableNumberEl = document.getElementById("pass-table-number");
  const whatsappBtn = document.getElementById("btn-whatsapp") as HTMLAnchorElement | null;
  const downloadBtn = document.getElementById("btn-download-pass") as HTMLButtonElement | null;
  const downloadLabel = document.getElementById("download-btn-label");
  const downloadFeedback = document.getElementById("download-feedback");
  const passElement = document.getElementById("pase-descargable");

  if (!section || !guestNameEl || !guestsCountEl || !tableNumberEl || !whatsappBtn) {
    return;
  }

  const defaultGuest = section.dataset.defaultGuest || "Invitado Especial";
  const defaultPasses = section.dataset.defaultPasses || "2";
  const defaultTable = section.dataset.defaultTable || "1";
  const whatsappPhone = section.dataset.whatsappPhone || "584127397934";

  const params = new URLSearchParams(window.location.search);
  const rawGuest = params.get("invitado")?.trim();
  const rawPasses = params.get("pases")?.trim();
  const rawTable = params.get("mesa")?.trim();

  const guest = rawGuest || defaultGuest;
  const parsedPasses = Number(rawPasses);
  const passesNumber =
    rawPasses && Number.isFinite(parsedPasses) && parsedPasses > 0
      ? Math.floor(parsedPasses)
      : Number(defaultPasses);
  const table = rawTable || defaultTable;

  const passesWord = passesNumber === 1 ? "Persona" : "Personas";
  const passesWordLower = passesNumber === 1 ? "persona" : "personas";

  guestNameEl.textContent = guest;
  guestsCountEl.textContent = `Válido para: ${passesNumber} ${passesWord}`;
  tableNumberEl.textContent = `Mesa #${table}`;

  const whatsappMessage = `¡Hola! Confirmo nuestra asistencia a los XV Años de Arianna y Arianny el 13 de febrero. Invitación a nombre de ${guest}, somos ${passesNumber} ${passesWordLower} (Mesa #${table}). ¡Ahí estaremos!`;
  whatsappBtn.href = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappMessage)}`;

  if (downloadBtn && passElement) {
    downloadBtn.addEventListener("click", async () => {
      downloadBtn.disabled = true;
      if (downloadLabel) downloadLabel.textContent = "Generando pase...";
      if (downloadFeedback) downloadFeedback.classList.add("hidden");

      try {
        const passImg = passElement.querySelector("img");
        if (passImg && !passImg.complete) {
          await passImg.decode().catch(() => undefined);
        }

        const [html2canvas] = await Promise.all([
          loadHtml2Canvas(),
          document.fonts?.ready ?? Promise.resolve(),
        ]);

        const canvas = await html2canvas(passElement, {
          scale: 3,
          backgroundColor: null,
          useCORS: true,
          logging: false,
        });

        const link = document.createElement("a");
        link.download = "Pase_XV_Arianna_Arianny.png";
        link.href = canvas.toDataURL("image/png");
        link.click();

        if (downloadFeedback) {
          downloadFeedback.textContent = "¡Tu pase real se descargó correctamente!";
          downloadFeedback.classList.remove("hidden");
        }
      } catch {
        if (downloadFeedback) {
          downloadFeedback.textContent =
            "No pudimos generar la imagen automáticamente. Puedes tomar una captura de pantalla de tu pase.";
          downloadFeedback.classList.remove("hidden");
        }
      } finally {
        downloadBtn.disabled = false;
        if (downloadLabel) downloadLabel.textContent = "Descargar Pase";
      }
    });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initVipPass);
} else {
  initVipPass();
}
