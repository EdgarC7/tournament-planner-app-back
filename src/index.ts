import "dotenv/config";
import { clerkMiddleware } from "@hono/clerk-auth";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { requireAuth, type Env } from "./middleware/auth";
import schedule from "./routes/schedule";
import tournaments from "./routes/tournaments";
import { createChatRoute } from "./routes/chat";
import { findTournaments } from "./services/tournament-catalog";
import { HTTPException } from "hono/http-exception";

// Run API_AUTH_MODE=mock npm run dev to test locally without signing in.
// Leave it unset for Clerk, including when testing on a physical phone.
const authMode = process.env.API_AUTH_MODE ?? "clerk";
if (authMode !== "mock" && authMode !== "clerk") throw new Error("API_AUTH_MODE must be clerk or mock");
if (authMode === "mock" && process.env.NODE_ENV === "production") {
  throw new Error("Mock authentication is available only for local development");
}

const app = new Hono();
app.get("/health", (c) => c.json({ ok: true }));

const api = new Hono<Env>();
const localHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
const localOrigin = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
if (authMode === "mock") {
  api.use("*", async (c, next) => {
    const origin = c.req.header("Origin");
    if (!localHost.test(c.req.header("Host") ?? "") || (origin && !localOrigin.test(origin))) {
      return c.json({ error: "Mock API accepts only local requests" }, 403);
    }
    await next();
  });
}
api.use("*", cors({ allowHeaders: ["Authorization", "Content-Type"] }));
if (authMode === "mock") {
  // Both modes use the database configured in DATABASE_URL. Mock mode uses one fixed player.
  api.use("*", requireAuth("baseline_local_player"));
} else {
  api.use("*", clerkMiddleware({
    secretKey: process.env.CLERK_SECRET_KEY,
    publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
    // Optional PEM public key for local verification. Clerk can fetch its signing keys if unset.
    jwtKey: process.env.CLERK_JWT_KEY,
  }));
  api.use("*", requireAuth());
}
api.route("/tournaments", tournaments);
api.route("/schedule", schedule);
api.route("/chat", createChatRoute({ findTournaments }));
app.route("/api", api);

app.onError((error, c) => {
  if (error instanceof HTTPException) return error.getResponse();
  console.error(error);
  return c.json({ error: "Internal server error" }, 500);
});

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");

// Mock mode listens only on this computer. The phone needs the backend on the local network.
const hostname = authMode === "mock" ? "127.0.0.1" : (process.env.HOST ?? "0.0.0.0");
serve({ fetch: app.fetch, port, hostname }, ({ address, port }) => {
  console.log(`Baseline API listening on ${address}:${port} (${authMode} authentication)`);
});
