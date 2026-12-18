import { pgTable, uuid, text, date, boolean, timestamp, varchar, unique, index } from "drizzle-orm/pg-core";

export const players = pgTable("players", {
  clerkUserId: text("clerk_user_id").primaryKey(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tournaments = pgTable(
  "tournaments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    name: text("name").notNull(),
    level: text("level"),
    prizeMoney: text("prize_money"),
    surface: text("surface"),
    indoorOrOutdoor: text("indoor_or_outdoor"),
    circuitCode: text("circuit_code"),
    city: text("city"),
    countryCode: varchar("country_code", { length: 3 }),
    countryName: text("country_name"),
    continent: text("continent"),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    registrationDeadline: date("registration_deadline"),
    sourceUrl: text("source_url"),
    statusDesc: text("status_desc"),
    isActive: boolean("is_active").notNull().default(true),
    lastScrapedAt: timestamp("last_scraped_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("uq_tournament_source").on(t.source, t.sourceId),
    index("idx_tournaments_dates").on(t.startDate, t.endDate),
  ]
);

export const scheduleEntries = pgTable(
  "schedule_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    playerId: text("player_id").notNull().references(() => players.clerkUserId, { onDelete: "cascade" }),
    tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["Planned", "Registered", "Played"] }).notNull().default("Planned"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("uq_player_tournament").on(t.playerId, t.tournamentId)]
);
