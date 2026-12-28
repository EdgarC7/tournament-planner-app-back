import { tournaments } from "../../db/schema";
import { ITF_BASE, ItfTournament } from "./clients";
import { continentForCountryCode } from "./continents";

export type TournamentInsert = typeof tournaments.$inferInsert;

// AJUSTA según los valores reales que veas en tourStatusDesc
function isCancelled(status: string | null): boolean {
  return !!status && /cancel/i.test(status);
}

function toDate(value: unknown, field: string, tournamentKey: string): string {
  const date = typeof value === "string" ? value.slice(0, 10) : "";
  const parsed = new Date(`${date}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    date.startsWith("0000-") ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error(`ITF: ${field} inválida para el torneo ${tournamentKey}`);
  }
  return date;
}

export function toRow(t: ItfTournament): TournamentInsert {
  const url = t.tournamentLink ? new URL(t.tournamentLink, ITF_BASE) : null;
  const continent = continentForCountryCode(t.hostNationCode);
  if (t.hostNationCode && !continent) {
    console.warn(`ITF: no continent for country code ${t.hostNationCode} (tournament ${t.tournamentKey})`);
  }

  return {
    source: "ITF",
    sourceId: t.tournamentKey,
    name: t.tournamentName,
    level: t.category,
    prizeMoney: t.prizeMoney,
    surface: t.surfaceDesc,
    indoorOrOutdoor: t.indoorOrOutDoor,
    circuitCode: t.tennisCategoryCode,
    city: t.location,
    countryCode: t.hostNationCode,
    countryName: t.hostNation,
    continent,
    startDate: toDate(t.startDate, "startDate", t.tournamentKey),
    endDate: toDate(t.endDate, "endDate", t.tournamentKey),
    sourceUrl: url?.protocol === "https:" || url?.protocol === "http:" ? url.href : null,
    statusDesc: t.tourStatusDesc,
    isActive: !isCancelled(t.tourStatusDesc),
  };
}
