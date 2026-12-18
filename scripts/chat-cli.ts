import "dotenv/config";
import { createInterface } from "node:readline";
import { z } from "zod";

import { catalogLimit, createChat, defaultRequest, errorMessage, fetchJson, interpretRequest } from "./lib/interpret";

const catalogResponse = z.object({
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
type Tournament = z.infer<typeof catalogResponse>["data"][number];

function selectTour(candidates: Tournament[], count: number) {
  // Choosing the earliest finish first leaves the most room for the remaining events.
  const ordered = [...candidates].sort((a, b) =>
    a.endDate.localeCompare(b.endDate) || a.startDate.localeCompare(b.startDate),
  );
  const tour: Tournament[] = [];
  for (const event of ordered) {
    const previous = tour.at(-1);
    if (previous && event.startDate <= previous.endDate) continue;
    tour.push(event);
    if (tour.length === count) break;
  }
  return tour;
}

async function main() {
  const apiBase = process.env.TOURNAMENT_API_URL || "http://127.0.0.1:3000";
  const chat = createChat();

  let request = defaultRequest;

  const terminal = createInterface({ input: process.stdin, output: process.stdout, prompt: "> " });
  let terminalOpen = true;
  terminal.once("close", () => { terminalOpen = false; });
  console.log("Ask for a tournament tour, or type `default tour` to search February through April 2027 directly. Type exit to quit.");
  if (process.stdin.isTTY) terminal.prompt();
  for await (const line of terminal) {
    const question = line.trim();
    if (/^(exit|quit)$/i.test(question)) break;
    if (question) {
      try {
        const useDefaults = question.toLowerCase() === "default tour";
        let search = defaultRequest;
        if (!useDefaults) {
          search = await interpretRequest(question, request, chat);
        }
        if (search.from > search.to) throw new Error("The end date must be on or after the start date.");

        const url = new URL("/api/tournaments", apiBase);
        url.search = new URLSearchParams({
          from: search.from, to: search.to, limit: String(catalogLimit),
        }).toString();
        const { data } = catalogResponse.parse(await fetchJson(url, "Tournament API", {
          signal: AbortSignal.timeout(15_000),
        }));
        const filters = ["level", "surface", "continent"] as const;
        const candidates = data.filter((event) => filters.every((filter) =>
          search[filter] === null || search[filter].toLowerCase() === event[filter]?.toLowerCase(),
        ));
        const tour = selectTour(candidates, search.count);
        request = search;

        const filterDescription = filters.map((filter) => search[filter]).filter(Boolean).join(", ");
        console.log(`\n${search.from} through ${search.to}${filterDescription ? ` (${filterDescription})` : ""}`);
        if (data.length === catalogLimit) console.log(`Search used the first ${catalogLimit} active tournaments in the date range.`);

        if (tour.length === 0) {
          console.log("No matching tournaments start in this date range.");
        } else {
          console.log(`${tour.length} of ${search.count} requested tournaments fit without overlapping dates.`);
          for (const [index, event] of tour.entries()) {
            const details = [event.city, event.countryCode, event.level, event.surface].filter(Boolean).join(" · ");
            console.log(`${index + 1}. ${event.startDate} through ${event.endDate}  ${event.name}${details ? ` (${details})` : ""}`);
          }
          if (!useDefaults) {
            const summary = await chat(
              "Briefly summarize this selected tennis itinerary using only the supplied events. " +
              "Keep the events in order. Use one or two sentences and avoid guessing about travel or registration.",
              { requestedCount: search.count, tournaments: tour },
            );
            console.log(`\n${summary}`);
          }
        }
      } catch (error) {
        console.error(`\n${errorMessage(error)}`);
      }
    }
    if (terminalOpen && process.stdin.isTTY) terminal.prompt();
  }
  terminal.close();
}

main().catch((error: unknown) => {
  console.error(errorMessage(error));
  process.exitCode = 1;
});
