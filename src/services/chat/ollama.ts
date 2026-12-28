import { z } from "zod"; 
import { fetchJson } from "./http";

const chatResponse = z.object({
  message: z.object({ content: z.string().trim() }),
  done_reason: z.string().optional(),
});

export function createOllamaChat() {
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
