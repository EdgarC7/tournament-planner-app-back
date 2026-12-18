import { z } from "zod";

export const catalogLimit = 200;
export const tourRequest = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  count: z.number().int().min(1).max(catalogLimit),
  level: z.string().trim().min(1).nullable(),
  surface: z.string().trim().min(1).nullable(),
  continent: z.string().trim().min(1).nullable(),
});
export type TourRequest = z.infer<typeof tourRequest>;

export const defaultRequest: TourRequest = {
  from: "2027-02-01", to: "2027-04-30", count: 4,
  level: null, surface: null, continent: null,
};

const chatResponse = z.object({
  message: z.object({ content: z.string().trim() }),
  done_reason: z.string().optional(),
});

export async function fetchJson(url: URL, service: string, options?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    throw new Error(`${service} request to ${url.origin} failed: ${errorMessage(error)}`);
  }
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`${service} returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  return response.json();
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function createChat() {
  const model = process.env.OLLAMA_MODEL?.trim();
  const ollamaUrl = new URL("/api/chat", process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434");

  async function chat(system: string, input: unknown, format?: object) {
    if (!model) throw new Error("Set OLLAMA_MODEL to the exact name shown by `ollama list`, or type `default tour`.");
    const response = await fetchJson(ollamaUrl, "Ollama", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(120_000),
      body: JSON.stringify({
        model,
        stream: false,
        think: false,
        format,
        options: { temperature: 0 },
        messages: [
          { role: "system", content: system },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
    });
    const result = chatResponse.parse(response);
    if (!result.message.content) {
      const step = format ? "interpreting your request" : "summarizing the itinerary above";
      const reason = result.done_reason ? ` (finish reason: ${result.done_reason})` : "";
      const fallback = format ? " Type `default tour` to query the catalog directly." : "";
      throw new Error(`Ollama model ${model} returned an empty answer while ${step}${reason}.${fallback}`);
    }
    return result.message.content;
  }

  return chat;
}

export async function interpretRequest(
  question: string,
  current: TourRequest,
  chat = createChat(),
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
