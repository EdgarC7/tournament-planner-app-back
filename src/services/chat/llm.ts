import { geminiChat } from "./gemini";
import { createOllamaChat } from "./ollama";

export type Chat = (system: string, input: unknown, format?: object) => Promise<string>;

export function createChat(): Chat {
  const provider = process.env.LLM_PROVIDER ?? "gemini";
  if (provider === "gemini") return geminiChat;
  if (provider === "ollama") return createOllamaChat();
  throw new Error(`LLM_PROVIDER must be "gemini" or "ollama" (got "${provider}")`);
}