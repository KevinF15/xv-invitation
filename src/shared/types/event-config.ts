export interface TwinIdentity {
  short: string;
  display: string;
  full: string;
}

export interface EventConfig {
  twins: {
    first: TwinIdentity;
    second: TwinIdentity;
    shortPair: string;
  };
  parents: {
    first: string;
    second: string;
    conjunction: string;
    display: string;
  };
  dates: {
    timeZone: string;
    receptionISO: string;
    receptionEndISO: string;
    entranceISO: string;
    displayDate: string;
    receptionStart: string;
    receptionRange: string;
    entranceHour: string;
    entranceTime24: string;
  };
  rsvp: {
    whatsappPhone: string;
    deadlineISO: string;
    deadlineDisplay: string;
    deadlineShort: string;
  };
  venue: {
    name: string | null;
    address: string | null;
    mapsUrl: string | null;
  };
  album: {
    url: string | null;
    qrImageUrl: string | null;
  };
  audio: {
    src: string;
  };
  defaults: {
    guest: string;
    passes: number;
    table: string;
  };
  inviteGenerator: {
    minPasses: number;
    maxPasses: number;
    tableCount: number;
    defaultPinFallback: string;
  };
}
