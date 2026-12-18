import "dotenv/config";
import { sql } from "drizzle-orm";
import { db, closeDb } from "../../db";
import { tournaments } from "../../db/schema";
import { fetchCalendar } from "./clients";
import { toRow, TournamentInsert } from "./mapper";

const CIRCUITS = ["MT"]; // TODO: add more circuits when needed, e.g., "WT", "JUNIOR", "SENIOR", "WHEELCHAIR"
const BATCH_SIZE = 100;

async function upsertBatch(rows: TournamentInsert[]) {
  if (rows.length === 0) return;

  await db
    .insert(tournaments)
    .values(rows)
    .onConflictDoUpdate({
      target: [tournaments.source, tournaments.sourceId],
      set: {
        name: sql`excluded.name`,
        level: sql`excluded.level`,
        prizeMoney: sql`excluded.prize_money`,
        surface: sql`excluded.surface`,
        indoorOrOutdoor: sql`excluded.indoor_or_outdoor`,
        circuitCode: sql`excluded.circuit_code`,
        city: sql`excluded.city`,
        countryCode: sql`excluded.country_code`,
        countryName: sql`excluded.country_name`,
        continent: sql`case
          when nullif(btrim(excluded.country_code), '') is null
            or upper(btrim(${tournaments.countryCode})) = upper(btrim(excluded.country_code))
          then coalesce(${tournaments.continent}, excluded.continent)
          else excluded.continent
        end`,
        startDate: sql`excluded.start_date`,
        endDate: sql`excluded.end_date`,
        sourceUrl: sql`excluded.source_url`,
        statusDesc: sql`excluded.status_desc`,
        isActive: sql`excluded.is_active`,
        lastScrapedAt: sql`now()`,
      },
    });
}

async function main() {
  const year = process.argv[2] ?? String(new Date().getFullYear());
  if (!/^\d{4}$/.test(year) || year === "0000") {
    throw new Error(`Invalid year: ${year}. Use a four-digit year.`);
  }
  const dateFrom = `${year}-01-01`;
  const dateTo = `${year}-12-31`;

  let total = 0;

  for (const circuit of CIRCUITS) {
    // Map por sourceId: evita duplicados dentro de un mismo lote
    let batch = new Map<string, TournamentInsert>();

    for await (const t of fetchCalendar(circuit, dateFrom, dateTo)) {
      const row = toRow(t);
      batch.set(row.sourceId, row);

      if (batch.size >= BATCH_SIZE) {
        await upsertBatch([...batch.values()]);
        total += batch.size;
        batch = new Map();
      }
    }

    await upsertBatch([...batch.values()]);
    total += batch.size;
    console.log(`[${circuit}] procesado`);
  }

  console.log(`Torneos guardados/actualizados: ${total}`);
}

main()
  .finally(closeDb)
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
