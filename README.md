# Baseline API

The Hono API serves the tournament catalog and each player's saved schedule. It uses the existing PostgreSQL schema in `src/db/schema.ts`.

## Local prototype

From `back-end`, set `DATABASE_URL` in `.env` to a development database, then run:

```sh
npm run db:migrate
npx tsx src/seed.ts
API_AUTH_MODE=mock npm run dev
```

Mock mode binds to `127.0.0.1` and uses one fixed player. The server defaults to port 3000. Check it with:

```sh
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/tournaments
curl http://127.0.0.1:3000/api/schedule
```

To open the prototype in a browser on the same computer, run this from `front-end`:

```sh
EXPO_PUBLIC_API_URL=http://127.0.0.1:3000 EXPO_PUBLIC_API_AUTH_MODE=mock npm run web -- --localhost
```

Open **Calendar → Browse tournaments** and add Saarlouis Open and Saarlouis International. Both are seeded for 2027. The dates overlap, and the event details let you change participation status or remove the event. Reload the app to check that the saved schedule persists.

## ITF tournament scraper

From `back-end`, set `DATABASE_URL` in `.env` to the PostgreSQL database you want to update. The scraper connects directly to ITF and PostgreSQL and can run with the backend server stopped. If that database still needs the schema migrations, run `npm run db:migrate` first.

```sh
npm run scrape:itf -- 2027
```

Replace `2027` with the four-digit calendar year you want to scrape. Run `npm run scrape:itf` to use the current year. The scraper currently fetches the ITF men's circuit (`MT`).

Each run inserts new tournaments and updates existing rows whose ITF tournament keys appear in the response. Tournaments absent from the response stay as they are. The scraper fills missing continents from the local [country code lookup](src/scraper/itf/continents.ts) and preserves a saved continent when the country code stays the same or is missing from the response.

## Tournament chat demo

Point `DATABASE_URL` in `back-end/.env` at the Supabase database that already contains your tournament catalog. From `back-end`, start the local API in one terminal:

```sh
API_AUTH_MODE=mock npm run dev
```

Start Ollama using your usual setup. In another terminal, from `back-end`, replace `your-model:tag` with the exact name shown by `ollama list`:

```sh
OLLAMA_MODEL='your-model:tag' npm run chat:tournaments
```

Try “Plan a tour of four tournaments from February through April 2027”, then “Try March only” or “Only clay tournaments”. The CLI carries forward the previous dates, count, level, surface, and continent. Type `exit` to quit.

If Ollama returns an empty answer, type `default tour` to query the catalog directly for up to four events from February through April 2027. This command uses only the backend API and works while Ollama is stopped.

The CLI reads up to 200 active tournaments that start in the requested window and selects up to the requested count without overlapping dates. Each tournament must start after the previous tournament ends. Ollama interprets each request and summarizes the selected itinerary. Set `TOURNAMENT_API_URL` or `OLLAMA_BASE_URL` if the services use ports other than 3000 and 11434.

## Clerk

Start the API with `API_AUTH_MODE=clerk` (the default) and set `CLERK_SECRET_KEY` and `CLERK_PUBLISHABLE_KEY` in the backend environment. Set `EXPO_PUBLIC_API_URL` and the matching `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the frontend environment. Omit `EXPO_PUBLIC_API_AUTH_MODE=mock`. The app sends the signed-in player's Clerk session token with each request. The API creates the player record on the first successful save.

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Check server availability |
| GET | `/api/tournaments` | Filter the active catalog by `country`, `surface`, `level`, `continent`, start dates `from` and `to`, and `limit` |
| GET | `/api/tournaments/:id` | Fetch a tournament by its catalog ID |
| GET | `/api/schedule` | Fetch the player's saved tournaments |
| GET | `/api/schedule/summary?today=YYYY-MM-DD` | Get the next upcoming unplayed tournament and totals for the year |
| GET | `/api/schedule/conflicts` | Find pairs of saved tournaments whose dates overlap |
| POST | `/api/schedule` | Add a catalog tournament with `{ "tournamentId": "…" }` |
| PATCH | `/api/schedule/:id` | Set an entry's `status` to `Planned`, `Registered`, or `Played` |
| DELETE | `/api/schedule/:id` | Remove an entry by its schedule entry ID |
