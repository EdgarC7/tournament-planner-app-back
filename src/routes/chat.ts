import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../middleware/auth";
import { PlanTourError, planTour, type PlanTourDeps } from "../services/chat/plan-tour";
import { tourRequest } from "../services/chat/schema";

/*
  In case I wanna add the enum values in the object tourRequest, I can delete the lines 13 - 20
  because the interpreter passes z.toJSONSchema(tourRequest) to the model, which will validate the values against the enum.
  so the model will not be able to return a value that is not in the enum.
  But that is possible because we only have the ITF circuit. 
  In case I wanna add more circuits, I can add the enum values in the object tourRequest and the model will validate against them.
*/

const maxMessageLength = 500; // limits the tokens sent to the model
const maxFilterLength = 50;
 
// The previous `request` comes from the app (front-end), so it is validated like any other input.
// Its filters reach the model as context, so their length is capped.
const previousRequest = tourRequest.refine(
  (r) => [r.level, r.surface, r.continent].every((v) => v === null || v.length <= maxFilterLength),
  { message: `level, surface and continent must be at most ${maxFilterLength} characters` },
);
 
const chatBody = z.object({
  message: z.string().trim().min(1).max(maxMessageLength),
  request: previousRequest.optional(),
});
 
// Factory: dependencies are passed in instead of imported, so the route can be tested
// without a database or a model. The server wires it up with the real findTournaments.
export function createChatRoute(deps: PlanTourDeps) {
  const route = new Hono<Env>();
 
  // Body: { message: string, request?: TourRequest }
  route.post(
    "/",
    zValidator("json", chatBody, (result, c) => {
      if (!result.success) {
        return c.json(
          {
            error: "Invalid request body",
            details: result.error.issues.map((issue) => `${issue.path.map(String).join(".") || "body"}: ${issue.message}`),
          },
          400,
        );
      }
    }),
    async (c) => {
      const body = c.req.valid("json");
      try {
        return c.json(await planTour(body, deps));
      } catch (error) {
        if (error instanceof PlanTourError) {
          const status = error.code === "invalid_range" ? 400 : 422;
          return c.json({ error: error.message, code: error.code }, status);
        }
        throw error; // handled by app.onError (500)
      }
    },
  );
 
  return route;
}