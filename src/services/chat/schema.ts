import { z } from "zod"; 
//import { continentNames } from "../../scraper/itf/continents"

export const catalogLimit = 200;

// Maybe adding an enum so we can validate certain fields? [level, surface, continent]
// If we add more circuits maybe not neccesary?
export const tourRequest = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  count: z.number().int().min(1).max(catalogLimit),
  level: z.string().trim().min(1).nullable(),
  surface: z.string().trim().min(1).nullable(),
  continent: z.string().trim().min(1).nullable(),
});

export type TourRequest = z.infer<typeof tourRequest>;

export function createDefaultRequest(today: Date): TourRequest {
  const end = new Date(today.getTime());
  end.setUTCFullYear(end.getUTCFullYear() + 1);
  if (end.getUTCMonth() !== today.getUTCMonth()) {
    end.setUTCDate(0);
  }

  return {
    from: today.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
    count: 4,
    level: null,
    surface: null,
    continent: null,
  };
}

export const catalogResponse = z.object({
  data: z.array(z.object({
    name: z.string(),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    city: z.string().nullable(),
    countryCode: z.string().nullable(),
    continent: z.string().nullable(),
    level: z.string().nullable(),
    surface: z.string().nullable(),
  })),
});

export type Tournament = z.infer<typeof catalogResponse>["data"][number];