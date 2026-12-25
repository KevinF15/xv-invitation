export interface InvitePayload {
  guest: string;
  passes: number;
  table: string;
}

const BASE64URL_RE = /^[A-Za-z0-9\-_]+$/;
const NUMERIC_TABLE_RE = /^[1-9]\d*$/;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(token: string): Uint8Array | null {
  if (!token || !BASE64URL_RE.test(token)) {
    return null;
  }
  const rem = token.length % 4;
  if (rem === 1) {
    return null;
  }
  const base64 =
    token.replace(/-/g, "+").replace(/_/g, "/") +
    (rem === 0 ? "" : "=".repeat(4 - rem));

  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeInviteToken(payload: InvitePayload): string {
  const guest = payload.guest.replace(/\s+/g, " ").trim();
  const passes = Math.max(1, Math.floor(Number(payload.passes) || 1));
  const table = payload.table.trim();
  const encoder = new TextEncoder();

  if (
    passes >= 1 &&
    passes <= 255 &&
    NUMERIC_TABLE_RE.test(table) &&
    Number(table) <= 255
  ) {
    const guestBytes = encoder.encode(guest);
    const bytes = new Uint8Array(2 + guestBytes.length);
    bytes[0] = passes;
    bytes[1] = Number(table);
    bytes.set(guestBytes, 2);
    return bytesToBase64Url(bytes);
  }

  const bodyBytes = encoder.encode(`${passes}\t${table}\t${guest}`);
  const bytes = new Uint8Array(1 + bodyBytes.length);
  bytes[0] = 0;
  bytes.set(bodyBytes, 1);
  return bytesToBase64Url(bytes);
}

export function decodeInviteToken(token: string): InvitePayload | null {
  try {
    const bytes = base64UrlToBytes(token.trim());
    if (!bytes || bytes.length < 2) {
      return null;
    }

    const decoder = new TextDecoder("utf-8", { fatal: true });

    // Formato compacto v1: [passes (1..255), table (1..255), ...utf8(guest)]
    if (bytes[0] >= 1) {
      if (bytes.length < 3 || bytes[1] < 1) {
        return null;
      }
      const guest = decoder.decode(bytes.subarray(2)).trim();
      if (!guest) {
        return null;
      }
      return {
        guest,
        passes: bytes[0],
        table: String(bytes[1]),
      };
    }

    // Formato respaldo v0: [0, ...utf8("${passes}\t${table}\t${guest}")]
    const text = decoder.decode(bytes.subarray(1));
    const firstTab = text.indexOf("\t");
    if (firstTab === -1) {
      return null;
    }
    const secondTab = text.indexOf("\t", firstTab + 1);
    if (secondTab === -1) {
      return null;
    }

    const rawPasses = text.slice(0, firstTab).trim();
    const table = text.slice(firstTab + 1, secondTab).trim();
    const guest = text.slice(secondTab + 1).trim();
    const passes = Number(rawPasses);

    if (!guest || !table || !Number.isFinite(passes) || passes < 1) {
      return null;
    }

    return {
      guest,
      passes: Math.floor(passes),
      table,
    };
  } catch {
    return null;
  }
}

export function buildShortInviteUrl(origin: string, payload: InvitePayload): string {
  const url = new URL("/", origin);
  url.searchParams.set("p", encodeInviteToken(payload));
  return url.toString();
}

export function buildExpandedInviteUrl(currentUrl: URL, payload: InvitePayload): string {
  const params = new URLSearchParams();
  params.set("invitado", payload.guest);
  params.set("pases", String(payload.passes));
  params.set("mesa", payload.table);
  return `/?${params.toString()}${currentUrl.hash}`;
}

export function expandShortInviteUrl(): InvitePayload | null {
  if (typeof window === "undefined") {
    return null;
  }

  const currentUrl = new URL(window.location.href);
  const token = currentUrl.searchParams.get("p");
  if (!token) {
    return null;
  }

  const payload = decodeInviteToken(token);
  if (!payload) {
    return null;
  }

  const expanded = buildExpandedInviteUrl(currentUrl, payload);
  window.history.replaceState(null, "", expanded);
  return payload;
}

const PLURAL_GUEST_RE =
  /^(familia|flia\.?|esposos|señores|sres\.?|hermanos|tíos|tios|primos|abuelos)\b/i;

const DEFAULT_INVITE_MESSAGE_TEMPLATE = `¡Hola *{{invitado}}*! ✨
Con mucha ilusión {{invitamos}} a celebrar los XV Años de *Arianna y Arianny* (*{{fecha}}*) 👑

Hemos reservado *{{pases}} {{palabraPases}}* {{paraQuien}} en la *Mesa #{{mesa}}*.
📌 *Nota:* {{notaPases}}

{{abrirInvitacion}} invitación personalizada para descubrir la historia, el lugar, los horarios, el código de vestimenta y confirmar {{suTu}} asistencia antes del *{{fechaLimite}}*:
{{enlace}}

{{esperamos}} para vivir juntos esta noche mágica!`;

export function buildWhatsAppInviteMessage(
  payload: InvitePayload,
  shortUrl: string,
  eventDate: string,
  rsvpDeadline = "1 de febrero",
  template = DEFAULT_INVITE_MESSAGE_TEMPLATE
): string {
  const guest = payload.guest.replace(/\s+/g, " ").trim();
  const isGroupName = PLURAL_GUEST_RE.test(guest);

  let noteLine: string;
  if (isGroupName) {
    const personWord = payload.passes === 1 ? "persona" : "personas";
    noteLine = `El número de pases incluye a *${payload.passes} ${personWord} en total*.`;
  } else if (payload.passes === 1) {
    noteLine = "El número de pases te incluye a ti (*1 persona en total*).";
  } else {
    const companions = payload.passes - 1;
    const compWord = companions === 1 ? "acompañante" : "acompañantes";
    noteLine = `El número de pases te incluye a ti (*${payload.passes} personas en total*: tú + ${companions} ${compWord}).`;
  }

  const values: Record<string, string> = {
    invitado: guest,
    invitamos: isGroupName ? "les invitamos" : "te invitamos",
    fecha: eventDate,
    pases: String(payload.passes),
    palabraPases: payload.passes === 1 ? "pase" : "pases",
    paraQuien: isGroupName ? "para ustedes" : "para ti",
    mesa: payload.table,
    notaPases: noteLine,
    abrirInvitacion: isGroupName ? "Abran aquí su" : "Abre aquí tu",
    suTu: isGroupName ? "su" : "tu",
    fechaLimite: rsvpDeadline,
    enlace: shortUrl,
    esperamos: isGroupName ? "¡Les esperamos" : "¡Te esperamos",
  };

  return template
    .replace(/\r\n?/g, "\n")
    .trim()
    .replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
      Object.prototype.hasOwnProperty.call(values, key) ? values[key] : match
    );
}

export function buildWhatsAppInviteShareUrl(
  payload: InvitePayload,
  shortUrl: string,
  eventDate: string,
  rsvpDeadline = "1 de febrero",
  template?: string
): string {
  const message = buildWhatsAppInviteMessage(
    payload,
    shortUrl,
    eventDate,
    rsvpDeadline,
    template
  );
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
