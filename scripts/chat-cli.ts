import "dotenv/config"; // debe ir primero: la conexión a la base lee DATABASE_URL al importarse
import { createInterface } from "node:readline";

import { errorMessage } from "../src/services/chat/http";
import { createChat } from "../src/services/chat/llm";
import { planTour } from "../src/services/chat/plan-tour";
import { catalogLimit, type TourRequest } from "../src/services/chat/schema";
import { findTournaments } from "../src/services/tournament-catalog";

async function main() {
  const chat = createChat();

  let request: TourRequest | undefined;

  const terminal = createInterface({ input: process.stdin, output: process.stdout, prompt: "> " });
  let terminalOpen = true;
  terminal.once("close", () => { terminalOpen = false; });
  console.log("Ask for a tournament tour, or type `default tour` to search from today through one year from today. Type exit to quit.");
  if (process.stdin.isTTY) terminal.prompt();
  for await (const line of terminal) {
    const question = line.trim();
    if (/^(exit|quit)$/i.test(question)) break;
    if (question) {
      try {
        const useDefaults = question.toLowerCase() === "default tour";
        const result = await planTour(
          { message: question, request: useDefaults ? undefined : request },
          {
            findTournaments,
            chat,
            // "default tour" se salta el modelo y busca con la configuración por defecto
            ...(useDefaults ? { interpret: async (_question, current) => current } : {}),
          },
        );
        request = result.request;

        console.log(`\n${result.message}`);
        if (result.candidateCount === catalogLimit) {
          console.log(`Search used the first ${catalogLimit} matching tournaments.`);
        }
        for (const [index, event] of result.tournaments.entries()) {
          const details = [event.city, event.countryCode, event.level, event.surface].filter(Boolean).join(" · ");
          console.log(`${index + 1}. ${event.startDate} through ${event.endDate}  ${event.name}${details ? ` (${details})` : ""}`);
        }

        // In case I want to summarize the selected events, but this is not currently used because it can be slow and expensive.

        // if (!useDefaults && result.tournaments.length > 0) {
        //   const summary = await chat(
        //     "Briefly summarize this selected tennis itinerary using only the supplied events. " +
        //     "Keep the events in order. Use one or two sentences and avoid guessing about travel or registration.",
        //     { requestedCount: result.request.count, tournaments: result.tournaments },
        //   );
        //   console.log(`\n${summary}`);
        // }
      } catch (error) {
        console.error(`\n${errorMessage(error)}`);
      }
    }
    if (terminalOpen && process.stdin.isTTY) terminal.prompt();
  }
  terminal.close();
}

main()
  .catch((error: unknown) => {
    console.error(errorMessage(error));
    process.exitCode = 1;
  })
  // El pool de la base de datos mantiene vivo el proceso; esto lo cierra y respeta exitCode.
  .finally(() => process.exit());
