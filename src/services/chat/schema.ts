import { z } from "zod"; 

export const catalogLimit = 200;

export const tourRequest = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  count: z.number().int().min(1).max(catalogLimit),
  level: z.string().trim().min(1).nullable(),
  surface: z.string().trim().min(1).nullable(),
  continent: z.string().trim().min(1).nullable(),
});

export type TourRequest = z.infer<typeof tourRequest>;

export const defaultRequest: TourRequest = {
  from: "2027-02-01", to: "2027-04-30", count: 4,
  level: null, surface: null, continent: null,
};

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