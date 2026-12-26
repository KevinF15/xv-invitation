/**
 * Dependency-free PDF 1.4 writer that embeds an RGB JPEG (DCTDecode)
 * with exact byte-level xref offsets.
 */
export function buildPdfFromJpeg(
  jpegBytes: Uint8Array,
  imgW: number,
  imgH: number
): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.byteLength;
  };
  const pushText = (text: string) => pushBytes(encoder.encode(text));

  const pageW = 576; // 8 inches in PDF points (72 dpi)
  const pageH = Math.round((pageW * imgH) / imgW);
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  const contentBytes = encoder.encode(contentStream);

  // Header plus binary marker recommended by the PDF 1.4 specification
  pushText("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const offsets: number[] = [0];

  // Obj 1: Catalog
  offsets.push(offset);
  pushText("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // Obj 2: Pages
  offsets.push(offset);
  pushText("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

  // Obj 3: Page
  offsets.push(offset);
  pushText(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // Obj 4: JPEG Image XObject
  offsets.push(offset);
  pushText(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText("\nendstream\nendobj\n");

  // Obj 5: Content stream
  offsets.push(offset);
  pushText(`5 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
  pushBytes(contentBytes);
  pushText("endstream\nendobj\n");

  // Xref table with exact 10-digit offsets
  const xrefOffset = offset;
  pushText(`xref\n0 ${offsets.length}\n`);
  pushText("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushText(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }

  pushText(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  const blobParts: BlobPart[] = chunks.map((chunk) => {
    const copy = new Uint8Array(chunk.byteLength);
    copy.set(chunk);
    return copy;
  });
  return new Blob(blobParts, { type: "application/pdf" });
}

export async function canvasToPdfBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  try {
    // Composite over a dark backdrop to guarantee no white edges from transparency
    let targetCanvas = canvas;
    const flatCanvas = document.createElement("canvas");
    flatCanvas.width = canvas.width;
    flatCanvas.height = canvas.height;
    const flatCtx = flatCanvas.getContext("2d");
    if (flatCtx) {
      flatCtx.fillStyle = "#130b24";
      flatCtx.fillRect(0, 0, flatCanvas.width, flatCanvas.height);
      flatCtx.drawImage(canvas, 0, 0);
      targetCanvas = flatCanvas;
    }

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      targetCanvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.94)
    );
    if (!jpegBlob) return null;

    const jpegBytes = new Uint8Array(await jpegBlob.arrayBuffer());
    return buildPdfFromJpeg(jpegBytes, targetCanvas.width, targetCanvas.height);
  } catch {
    return null;
  }
}
