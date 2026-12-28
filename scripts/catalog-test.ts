// Checks findTournaments against the real database.
// Usage: npx tsx scripts/catalog-test.ts [from] [to]     (default: 2027-03-01 2027-04-30)
import "dotenv/config"; 
import { eq } from "drizzle-orm";
import { db } from "../src/db";
import { tournaments } from "../src/db/schema";
import { findTournaments, type CatalogQuery } from "../src/services/tournament-catalog";

const [from = "2027-03-01", to = "2027-04-30"] = process.argv.slice(2);
const year = from.slice(0, 4);

const base: CatalogQuery = { from, to, level: null, surface: null, continent: null, limit: 200 };
const wholeYear: CatalogQuery = { ...base, from: `${year}-01-01`, to: `${year}-12-31` };

const expectedKeys = [
  "city", "continent", "countryCode", "countryName", "endDate", "id", "isActive",
  "level", "name", "registrationDeadline", "startDate", "surface",
];

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const info = (message: string) => console.log(`INFO  ${message}`);

async function main() {
  console.log(`Range under test: ${from} to ${to}\n`);

  // 1. Basic query
  const rows = await findTournaments(base);
  info(`${rows.length} tournaments are fully inside the range`);
  if (rows.length === 0) {
    info("No rows: pick a range that has data, e.g. npx tsx scripts/catalog-test.ts 2027-01-01 2027-12-31");
  } else {
    console.log("Sample row:", rows[0]);
    check("each row has exactly the expected fields", JSON.stringify(Object.keys(rows[0]).sort()) === JSON.stringify(expectedKeys),
      Object.keys(rows[0]).sort().join(", "));
    check("all rows are active", rows.every((r) => r.isActive === true));
    check("every row is fully inside the range (contained)", rows.every((r) => r.startDate >= from && r.endDate <= to));
    check(
      "rows are ordered by start date, then id",
      rows.every((r, i) => i === 0 || rows[i - 1].startDate < r.startDate || (rows[i - 1].startDate === r.startDate && rows[i - 1].id <= r.id)),
    );
  }

  // 2. The two date rules
  const startsWithin = await findTournaments({ ...base, dateMatch: "starts-within" });
  check("starts-within returns at least as many rows as contained", startsWithin.length >= rows.length, `${startsWithin.length} vs ${rows.length}`);
  check("every starts-within row starts inside the range", startsWithin.every((r) => r.startDate >= from && r.startDate <= to));
  const crossing = startsWithin.filter((r) => r.endDate > to);
  info(`${crossing.length} tournaments start inside the range but end after it${crossing.length ? ": " + crossing.map((r) => r.name).join("; ") : ""}`);

  // 3. Limit and empty range
  const limited = await findTournaments({ ...wholeYear, limit: 3 });
  check("limit is respected", limited.length <= 3, `${limited.length} rows`);
  const empty = await findTournaments({ ...base, from: "1990-01-01", to: "1990-01-31" });
  check("a range with no tournaments returns an empty list, not an error", empty.length === 0);

  // 4. Filters ignore letter case
  const yearRows = await findTournaments(wholeYear);
  info(`${yearRows.length} tournaments in ${year}${yearRows.length === 200 ? " (capped at 200)" : ""}`);
  for (const field of ["surface", "level", "continent"] as const) {
    const sample = yearRows.find((r) => r[field]);
    const value = sample?.[field];
    if (!value) {
      info(`no ${field} values found in ${year}; skipped`);
      continue;
    }
    const counts: number[] = [];
    for (const variant of [value, value.toLowerCase(), value.toUpperCase()]) {
      const query: CatalogQuery = { ...wholeYear };
      query[field] = variant;
      counts.push((await findTournaments(query)).length);
    }
    check(
      `${field}: "${value}", "${value.toLowerCase()}" and "${value.toUpperCase()}" find the same rows`,
      counts[0] > 0 && counts.every((c) => c === counts[0]),
      counts.join(" / "),
    );
  }

  // 5. Values stored in the database (useful for the enums planned for step 6)
  console.log("\nDistinct values among active tournaments:");
  const surfaces = await db.selectDistinct({ value: tournaments.surface }).from(tournaments).where(eq(tournaments.isActive, true)).orderBy(tournaments.surface);
  const levels = await db.selectDistinct({ value: tournaments.level }).from(tournaments).where(eq(tournaments.isActive, true)).orderBy(tournaments.level);
  const continents = await db.selectDistinct({ value: tournaments.continent }).from(tournaments).where(eq(tournaments.isActive, true)).orderBy(tournaments.continent);
  for (const [name, list] of [["surface", surfaces], ["level", levels], ["continent", continents]] as const) {
    console.log(`  ${name}: ${list.map((r) => r.value ?? "(null)").join(", ") || "(none)"}`);
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
  process.exitCode = failures === 0 ? 0 : 1;
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => process.exit()); // the connection pool keeps the process alive otherwise