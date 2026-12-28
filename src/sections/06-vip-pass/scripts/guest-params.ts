import { decodeInviteToken } from "@shared/utils/invite-link";

export interface ResolvedGuestParams {
  guest: string;
  passesNumber: number;
  table: string;
  passesWord: string;
  passesWordLower: string;
}

export function resolveGuestParams(
  search: string,
  defaults: { guest: string; passes: string; table: string }
): ResolvedGuestParams {
  const params = new URLSearchParams(search);
  // Query parameter keys remain in Spanish for backwards compatibility with shared links
  const rawToken = params.get("p")?.trim();
  const decodedToken = rawToken ? decodeInviteToken(rawToken) : null;
  const rawGuest = params.get("invitado")?.trim();
  const rawPasses = params.get("pases")?.trim();
  const rawTable = params.get("mesa")?.trim();

  const guest = rawGuest || decodedToken?.guest || defaults.guest;
  const parsedPasses = Number(rawPasses);
  const passesNumber =
    rawPasses && Number.isFinite(parsedPasses) && parsedPasses > 0
      ? Math.floor(parsedPasses)
      : (decodedToken?.passes ?? Number(defaults.passes));
  const table = rawTable || decodedToken?.table || defaults.table;

  return {
    guest,
    passesNumber,
    table,
    passesWord: passesNumber === 1 ? "Persona" : "Personas",
    passesWordLower: passesNumber === 1 ? "persona" : "personas",
  };
}

export function buildRsvpWhatsAppUrl(
  phone: string,
  eventDate: string,
  params: ResolvedGuestParams
): string {
  const message = `¡Hola! Confirmo nuestra asistencia a los XV Años de Arianna y Arianny (${eventDate}). Invitación a nombre de ${params.guest}, somos ${params.passesNumber} ${params.passesWordLower} (Mesa #${params.table}). ¡Ahí estaremos!`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
