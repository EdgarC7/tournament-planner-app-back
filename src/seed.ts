import { sql } from "drizzle-orm";
import { db } from "./db";
import { tournaments } from "./db/schema";

// dummy data for seeding the tournaments table
const data = [
  { source: "seed", sourceId: "1", name: "Saarlouis Open", level: "M15", surface: "Clay", city: "Saarlouis", countryCode: "DE", continent: "Europe", startDate: "2027-05-24", endDate: "2027-06-06", registrationDeadline: "2027-04-20" },
  { source: "seed", sourceId: "2", name: "Saarlouis International", level: "M25", surface: "Clay", city: "Saarlouis", countryCode: "DE", continent: "Europe", startDate: "2027-05-31", endDate: "2027-06-06", registrationDeadline: "2027-05-03" }, // se traslapa con el 1
  { source: "seed", sourceId: "3", name: "Alkmaar Open", level: "M25", surface: "Clay", city: "Alkmaar", countryCode: "NL", continent: "Europe", startDate: "2027-07-05", endDate: "2027-07-11", registrationDeadline: "2027-06-01" },
  { source: "seed", sourceId: "4", name: "Orlando Open", level: "M15", surface: "Hard", city: "Orlando", countryCode: "US", continent: "North America", startDate: "2027-09-06", endDate: "2027-09-12", registrationDeadline: "2027-08-02" },
  { source: "seed", sourceId: "5", name: "Tampa International", level: "M25", surface: "Clay", city: "Tampa", countryCode: "US", continent: "North America", startDate: "2027-03-08", endDate: "2027-03-14", registrationDeadline: "2027-02-08" },
  { source: "seed", sourceId: "6", name: "Abierto de Buenos Aires", level: "M15", surface: "Clay", city: "Buenos Aires", countryCode: "AR", continent: "South America", startDate: "2027-02-15", endDate: "2027-02-21", registrationDeadline: "2027-01-18" },
];

await db.insert(tournaments).values(data).onConflictDoUpdate({
  target: [tournaments.source, tournaments.sourceId],
  set: { continent: sql`excluded.continent` },
});
console.log(`Seeded ${data.length} tournaments`);
process.exit(0);