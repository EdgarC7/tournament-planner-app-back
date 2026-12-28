import { GoogleGenAI } from "@google/genai";

// Misma firma que la función chat() de Ollama en interpret.ts:
//   chat(system, input, format?) -> texto
// Si se pasa `format` (JSON Schema), la respuesta es un JSON como texto.

// El SDK lee la llave de la variable de entorno GEMINI_API_KEY.
// El cliente se crea al usarlo, para que Ollama siga funcionando sin llave.
let client: GoogleGenAI | undefined;

// z.toJSONSchema() agrega `$schema` y un `pattern` largo para las fechas ISO.
// Se quitan por precaución (no se verificó si Gemini los acepta); Zod vuelve a
// validar la respuesta después, así que no se pierde ninguna garantía.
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
        temperature: 0, // prueba también sin esta línea y compara el puntaje
        thinking_level: "low", // equivalente a think: false en Ollama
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