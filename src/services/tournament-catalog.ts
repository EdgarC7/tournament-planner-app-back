import { and, AnyColumn, asc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "../db/index"
import { tournaments } from "../db/schema";

export type DateMatch = "contained" | "starts-within";
 
export type CatalogQuery = {
  from: string;
  to: string;
  level: string | null;
  surface: string | null;
  continent: string | null;
  limit: number;
  dateMatch?: DateMatch;
};

export const tournamentFields = {
  id: tournaments.id,
  name: tournaments.name,
  level: tournaments.level,
  surface: tournaments.surface,
  city: tournaments.city,
  countryCode: tournaments.countryCode,
  countryName: tournaments.countryName,  
  continent: tournaments.continent,
  startDate: tournaments.startDate,
  endDate: tournaments.endDate,
  registrationDeadline: tournaments.registrationDeadline,
  isActive: tournaments.isActive,
};

const equalsIgnoreCase = (column: AnyColumn, value: string) => sql`lower(${column}) = lower(${value})`;

export async function findTournaments(query: CatalogQuery) {
  const dateMatch = query.dateMatch ?? "contained";
  const dateConditions = [
    gte(tournaments.startDate, query.from),
    lte(dateMatch === "starts-within" ? tournaments.startDate : tournaments.endDate, query.to),
  ];
  
  return db
    .select(tournamentFields)
    .from(tournaments)
    .where(and(
      eq(tournaments.isActive, true),
      ...dateConditions,
      query.level ? equalsIgnoreCase(tournaments.level, query.level) : undefined,
      query.surface ? equalsIgnoreCase(tournaments.surface, query.surface) : undefined,
      query.continent ? equalsIgnoreCase(tournaments.continent, query.continent) : undefined,
    ))
    .orderBy(asc(tournaments.startDate), asc(tournaments.id))
    .limit(query.limit);
}

export type CatalogTournament = Awaited<ReturnType<typeof findTournaments>>[number];