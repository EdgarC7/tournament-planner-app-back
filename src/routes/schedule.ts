import { zValidator } from "@hono/zod-validator";
import { and, asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db";
import { players, scheduleEntries, tournaments } from "../db/schema";
import type { Env } from "../middleware/auth";
import { tournamentFields } from "../services/tournament-catalog"

const statusSchema = z.enum(["Planned", "Registered", "Played"]);
const idParam = z.object({ id: z.uuid() });
const route = new Hono<Env>();
const entryFields = {
  id: scheduleEntries.id,
  tournamentId: scheduleEntries.tournamentId,
  status: scheduleEntries.status,
};

function getEntries(playerId: string) {
  return db.select({ id: scheduleEntries.id, status: scheduleEntries.status, tournament: tournamentFields })
    .from(scheduleEntries)
    .innerJoin(tournaments, eq(tournaments.id, scheduleEntries.tournamentId))
    .where(eq(scheduleEntries.playerId, playerId))
    .orderBy(asc(tournaments.startDate), asc(tournaments.id));
}

function mostCommon(values: (string | null)[]) {
  const counts = new Map<string, number>();
  for (const value of values) {
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts].sort(([a, aCount], [b, bCount]) => bCount - aCount || a.localeCompare(b))[0]?.[0] ?? null;
}

route.get("/", async (c) => c.json({ data: await getEntries(c.get("playerId")) }));

route.get("/conflicts", async (c) => {
  const entries = await getEntries(c.get("playerId"));
  const conflicts: { a: (typeof entries)[number]; b: (typeof entries)[number] }[] = [];
  for (const [index, a] of entries.entries()) {
    for (let next = index + 1; next < entries.length; next++) {
      const b = entries[next];
      if (b.tournament.startDate > a.tournament.endDate) break;
      conflicts.push({ a, b });
    }
  }
  return c.json({ data: conflicts });
});

route.get("/summary", zValidator("query", z.object({ today: z.iso.date().optional() })), async (c) => {
  const entries = await getEntries(c.get("playerId"));
  const today = c.req.valid("query").today ?? new Date().toISOString().slice(0, 10);
  const year = today.slice(0, 4);
  const season = entries.filter(({ tournament }) =>
    tournament.startDate <= year + "-12-31" && tournament.endDate >= year + "-01-01",
  );

  return c.json({
    data: {
      nextTournament: entries.find(({ tournament, status }) =>
        status !== "Played" && tournament.startDate >= today,
      ) ?? null,
      seasonYear: Number(year),
      tournamentCount: season.length,
      mostCommonSurface: mostCommon(season.map(({ tournament }) => tournament.surface)),
      mostCommonContinent: mostCommon(season.map(({ tournament }) => tournament.continent)),
    },
  });
});

route.post("/", zValidator("json", z.object({
  tournamentId: z.uuid(),
  status: statusSchema.default("Planned"),
})), async (c) => {
  const { tournamentId, status } = c.req.valid("json");
  const playerId = c.get("playerId");
  const result = await db.transaction(async (tx) => {
    const [tournament] = await tx.select({ id: tournaments.id })
      .from(tournaments)
      .where(and(eq(tournaments.id, tournamentId), eq(tournaments.isActive, true)))
      .for("share");

    if (!tournament) return { kind: "missing" } as const;

    await tx.insert(players).values({ clerkUserId: playerId }).onConflictDoNothing();
    const [entry] = await tx.insert(scheduleEntries)
      .values({ playerId, tournamentId, status })
      .onConflictDoNothing({ target: [scheduleEntries.playerId, scheduleEntries.tournamentId] })
      .returning(entryFields);

    return entry ? { kind: "created", entry } as const : { kind: "duplicate" } as const;
  });

  if (result.kind === "missing") return c.json({ error: "Active tournament not found" }, 404);
  if (result.kind === "duplicate") return c.json({ error: "Tournament already in schedule" }, 409);
  return c.json({ data: result.entry }, 201);
});

route.patch("/:id", zValidator("param", idParam), zValidator("json", z.object({
  status: statusSchema,
})), async (c) => {
  const [data] = await db.update(scheduleEntries)
    .set({ status: c.req.valid("json").status, updatedAt: new Date() })
    .where(and(eq(scheduleEntries.id, c.req.valid("param").id), eq(scheduleEntries.playerId, c.get("playerId"))))
    .returning(entryFields);

  if (!data) return c.json({ error: "Entry not found" }, 404);
  return c.json({ data });
});

route.delete("/:id", zValidator("param", idParam), async (c) => {
  const [deleted] = await db.delete(scheduleEntries)
    .where(and(eq(scheduleEntries.id, c.req.valid("param").id), eq(scheduleEntries.playerId, c.get("playerId"))))
    .returning({ id: scheduleEntries.id });

  if (!deleted) return c.json({ error: "Entry not found" }, 404);
  return c.body(null, 204);
});

export default route;
