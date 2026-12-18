import { getAuth } from "@hono/clerk-auth";
import { createMiddleware } from "hono/factory";

export type Env = { Variables: { playerId: string } };

export function requireAuth(mockPlayerId?: string) {
  return createMiddleware<Env>(async (c, next) => {
    const hasBearerToken = /^Bearer \S+$/i.test(c.req.header("Authorization") ?? "");
    const clerkUserId = !mockPlayerId && hasBearerToken
      ? getAuth(c, { acceptsToken: "session_token" })?.userId
      : null;
    const playerId = mockPlayerId ?? clerkUserId;
    if (!playerId) return c.json({ error: "Unauthorized" }, 401);

    c.set("playerId", playerId);
    await next();
  });
}
