import { db } from "./db/index";
import { tournaments } from "./db/schema";

const rows = await db.select().from(tournaments);
console.log("Torneos:", rows.length);
process.exit(0);