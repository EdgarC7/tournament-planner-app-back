import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { geminiChat } from "../../../src/services/chat/gemini";
import { createChat } from "../../../src/services/chat/llm";

describe("createChat", () => {
  it("returns geminiChat when LLM_PROVIDER is gemini", (t) => {
    t.mock.property(process, "env", { ...process.env, LLM_PROVIDER: "gemini" });

    assert.equal(createChat(), geminiChat);
  });

  it("returns a chat that uses the configured Ollama endpoint and model", async (t) => {
    const baseUrl = "http://ollama.test:11434";
    const model = "test-model";
    t.mock.property(process, "env", {
      ...process.env,
      LLM_PROVIDER: "ollama",
      OLLAMA_BASE_URL: baseUrl,
      OLLAMA_MODEL: model,
    });
    const fetchMock = t.mock.method(globalThis, "fetch", async (url: URL, options: RequestInit) => {
      assert.equal(url.href, baseUrl + "/api/chat");
      assert.equal(JSON.parse(String(options.body)).model, model);
      return Response.json({ message: { content: "Ollama response" } });
    });

    assert.equal(await createChat()("Test instruction", {}), "Ollama response");
    assert.equal(fetchMock.mock.callCount(), 1);
  });

  it("names the valid providers and the typo in its error", (t) => {
    t.mock.property(process, "env", { ...process.env, LLM_PROVIDER: "gemni" });

    assert.throws(createChat, {
      message: 'LLM_PROVIDER must be "gemini" or "ollama" (got "gemni")',
    });
  });
});
