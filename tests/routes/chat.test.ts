import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";

import { createChatRoute } from "../../src/routes/chat";
import type { PlanTourDeps } from "../../src/services/chat/plan-tour";
import type { TourRequest } from "../../src/services/chat/schema";
import { savedTourRequest } from "../fixtures/tour-request";
// Type-only import: the tests never open a database connection.
import type { CatalogTournament } from "../../src/services/tournament-catalog";

const tournament = (id: string, startDate: string, endDate: string): CatalogTournament => ({
  id,
  name: `Tournament ${id}`,
  level: "M15",
  surface: "Clay",
  city: "City",
  countryCode: "ESP",
  countryName: "Spain",
  continent: "Europe",
  startDate,
  endDate,
  registrationDeadline: null,
  isActive: true,
});

// Mounts the route the way the real server does, under /api/chat, inside an app whose
// global onError answers 500 to everything (like the real one). Each test can replace
// the dependencies it cares about.
function app(overrides: Partial<PlanTourDeps> = {}) {
  const server = new Hono();
  server.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse();
        return c.json({ error: "Internal server error" }, 500);
    }
    );
  server.route(
    "/api/chat",
    createChatRoute({
      interpret: async () => ({ ...savedTourRequest, count: 2 }),
      findTournaments: async () => [
        tournament("A", "2027-03-02", "2027-03-06"),
        tournament("B", "2027-03-10", "2027-03-14"),
      ],
      ...overrides,
    }),
  );
  return server;
}

// Sends a POST. A string body is sent as-is (to test malformed JSON).
const post = (server: Hono, body: unknown) =>
  server.request("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

describe("POST /api/chat", () => {
  describe("successful requests", () => {
    it("returns 200 with the request, the tournaments and a message", async () => {
      const res = await post(app(), { message: "2 clay tournaments" });

      assert.equal(res.status, 200);
      const json = (await res.json()) as { request: TourRequest; tournaments: { id: string }[]; candidateCount: number; message: string };
      assert.deepEqual(json.request, { ...savedTourRequest, count: 2 });
      assert.deepEqual(json.tournaments.map((t) => t.id), ["A", "B"]);
      assert.equal(json.candidateCount, 2);
      assert.equal(json.message, "2 tournaments between 2027-02-01 and 2027-04-30.");
    });

    it("accepts the request saved by the app from a previous reply", async () => {
      let received: TourRequest | undefined;
      const server = app({
        interpret: async (_question, current) => {
          received = current;
          return current;
        },
      });
      const previous = { ...savedTourRequest, surface: "Clay" };

      const res = await post(server, { message: "now in Europe", request: previous });

      assert.equal(res.status, 200);
      assert.deepEqual(received, previous);
    });
  });

  describe("input validation", () => {
    it("returns 400 when the body is not valid JSON", async () => {
      const res = await post(app(), "{not json");
      assert.equal(res.status, 400);
    });

    it("returns 400 when the message is empty or only spaces", async () => {
      const res = await post(app(), { message: "   " });
      assert.equal(res.status, 400);
    });

    it("returns 400 when the message is too long", async () => {
      const res = await post(app(), { message: "a".repeat(501) });
      assert.equal(res.status, 400);
    });

    it("returns 400 and names the field when the previous request is malformed", async () => {
      const res = await post(app(), { message: "hi", request: { ...savedTourRequest, from: "tomorrow" } });

      assert.equal(res.status, 400);
      const json = (await res.json()) as { details: string[] };
      assert.ok(json.details.some((d) => d.startsWith("request.from")));
    });

    it("returns 400 when a filter in the previous request is too long", async () => {
      const res = await post(app(), { message: "hi", request: { ...savedTourRequest, surface: "x".repeat(51) } });
      assert.equal(res.status, 400);
    });
  });

  describe("planning errors", () => {
    it("returns 400 with code invalid_range when the interpreted dates are reversed", async () => {
      const server = app({
        interpret: async () => ({ ...savedTourRequest, from: "2027-05-01", to: "2027-04-01" }),
      });

      const res = await post(server, { message: "anything" });

      assert.equal(res.status, 400);
      assert.equal(((await res.json()) as { code: string }).code, "invalid_range");
    });

    it("returns 422 with code interpretation_failed when the model's answer is unusable", async () => {
      const server = app({
        interpret: async () => {
          throw new SyntaxError("Unexpected token");
        },
      });

      const res = await post(server, { message: "anything" });

      assert.equal(res.status, 422);
      assert.equal(((await res.json()) as { code: string }).code, "interpretation_failed");
    });

    it("sends unexpected errors to the app's onError without leaking their details", async () => {
      const server = app({
        findTournaments: async () => {
          throw new Error("password authentication failed for user postgres");
        },
      });

      const res = await post(server, { message: "anything" });

      assert.equal(res.status, 500);
      assert.deepEqual(await res.json(), { error: "Internal server error" }); // the app's onError answered
    });
  });
});
