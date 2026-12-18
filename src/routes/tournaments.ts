import { zValidator } from "@hono/zod-validator";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db";
import { tournaments } from "../db/schema";
import type { Env } from "../middleware/auth";

export const tournamentFields = {
  id: tournaments.id,
  name: tournaments.name,
  level: tournaments.level,
  surface: tournaments.surface,
  city: tournaments.city,
  countryCode: tournaments.countryCode,
  continent: tournaments.continent,
  startDate: tournaments.startDate,
  endDate: tournaments.endDate,
  registrationDeadline: tournaments.registrationDeadline,
  isActive: tournaments.isActive,
};

const querySchema = z
  .object({
    country: z.string().regex(/^[A-Za-z]{2}$/).transform((value) => value.toUpperCase()).optional(),
    surface: z.string().trim().min(1).optional(),
    level: z.string().trim().min(1).optional(),
    continent: z.string().trim().min(1).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ["to"],
    message: "End of date range must be on or after its start",
  });

const route = new Hono<Env>();

route.get("/", zValidator("query", querySchema), async (c) => {
  const q = c.req.valid("query");
  const filters = [eq(tournaments.isActive, true)];
  if (q.country) filters.push(eq(tournaments.countryCode, q.country));
  if (q.surface) filters.push(eq(tournaments.surface, q.surface));
  if (q.level) filters.push(eq(tournaments.level, q.level));
  if (q.continent) filters.push(eq(tournaments.continent, q.continent));
  if (q.from) filters.push(gte(tournaments.startDate, q.from));
  if (q.to) filters.push(lte(tournaments.startDate, q.to));

  const data = await db.select(tournamentFields)
    .from(tournaments)
    .where(and(...filters))
    .orderBy(asc(tournaments.startDate), asc(tournaments.id))
    .limit(q.limit);

  return c.json({ data });
});

route.get("/:id", zValidator("param", z.object({ id: z.uuid() })), async (c) => {
  const [data] = await db.select(tournamentFields)
    .from(tournaments)
    .where(eq(tournaments.id, c.req.valid("param").id));

  if (!data) return c.json({ error: "Tournament not found" }, 404);
  return c.json({ data });
});

export default route;
