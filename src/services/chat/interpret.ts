import { z } from "zod";
import { tourRequest, type TourRequest } from "./schema";
import { createChat, type Chat } from "./llm";

export async function interpretRequest(
  question: string,
  current: TourRequest,
  chat: Chat = createChat(),
): Promise<TourRequest> {
  const interpreted = await chat(
    "Convert the tennis tour request to search settings. Return only a JSON object with the same keys as current. " +
    "Preserve current settings unless the question changes them. Use the current start year when a month has no year. " +
    "For whole months use the first and last calendar day. For a whole year, use January 1 to December 31 of that year. " +
    "Count means the number of tournaments. " +
    "from and to are always valid ISO dates (YYYY-MM-DD), never null or empty. " +
    "Optional filters are level (e.g. M15), surface (e.g. Clay), and continent (e.g. Europe). " +
    "Only level, surface and continent can be cleared; use null for each filter the user clears. " +
    "'Clear all filters' sets those three to null and keeps from, to and count.",
    { question, current },
    z.toJSONSchema(tourRequest),
  );
  return tourRequest.parse(JSON.parse(interpreted));
}