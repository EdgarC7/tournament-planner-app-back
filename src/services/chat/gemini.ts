import { GoogleGenAI } from "@google/genai";

// Same signature as the Ollama chat() function in interpret.ts:
//   chat(system, input, format?) -> text
// When `format` (a JSON Schema) is passed, the answer is JSON returned as text.

// The SDK reads the key from the GEMINI_API_KEY environment variable.
// The client is created on first use, so Ollama keeps working without a key.
let client: GoogleGenAI | undefined;

// z.toJSONSchema() adds `$schema` and a long `pattern` for ISO dates.
// They are removed as a precaution (it was not verified whether Gemini accepts them);
// Zod validates the answer again afterwards, so no guarantee is lost.
export function cleanSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cleanSchema);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "$schema" && key !== "pattern")
        .map(([key, nested]) => [key, cleanSchema(nested)]),
    );
  }
  return value;
}

export async function geminiChat(system: string, input: unknown, format?: object): Promise<string> {
  const model = process.env.GEMINI_MODEL?.trim();
  if (!model) throw new Error("Set GEMINI_MODEL to a model name listed in Google AI Studio.");
  if (!process.env.GEMINI_API_KEY) throw new Error("Set GEMINI_API_KEY in back-end/.env.");

  client ??= new GoogleGenAI({});

  let text: string | undefined;
  try {
    const interaction = await client.interactions.create({
      model,
      system_instruction: system,
      input: JSON.stringify(input),
      generation_config: {
        temperature: 0, // also try without this line and compare the score
        thinking_level: "low", // equivalent to think: false in Ollama
      },
      ...(format
        ? {
            response_format: {
              type: "text" as const,
              mime_type: "application/json",
              schema: cleanSchema(format) as object,
            },
          }
        : {}),
    });
    text = interaction.output_text?.trim();
  } catch (error) {
    throw new Error(`Gemini request failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!text) {
    const step = format ? "interpreting your request" : "summarizing the itinerary above";
    throw new Error(`Gemini model ${model} returned an empty answer while ${step}.`);
  }
  return text;
}
