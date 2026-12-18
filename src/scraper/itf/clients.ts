const BASE = "https://www.world.tennis";
const API = `${BASE}/tennis/api/TournamentApi/GetCalendar`;

export interface ItfTournament {
  tournamentName: string;
  location: string | null;
  category: string | null;
  prizeMoney: string | null;
  surfaceDesc: string | null;
  tourStatusDesc: string | null;
  indoorOrOutDoor: string | null;
  hostNation: string | null;
  hostNationCode: string | null;
  startDate: string;
  endDate: string;
  tournamentKey: string;
  tennisCategoryCode: string | null;
  tournamentLink: string | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function* fetchCalendar(
  circuitCode: string,
  dateFrom: string,
  dateTo: string,
  take = 100
): AsyncGenerator<ItfTournament> {
  let skip = 0;

  while (true) {
    const params = new URLSearchParams({
      circuitCode,
      searchString: "",
      skip: String(skip),
      take: String(take),
      nationCodes: "",
      zoneCodes: "",
      dateFrom,
      dateTo,
      indoorOutdoor: "",
      categories: "",
      isOrderAscending: "true",
      orderField: "startDate",
      surfaceCodes: "",
      singlesDrawFormat: "",
    });

    const res = await fetch(`${API}?${params}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "ScraperApp/1.0 (edgarcruz.v@outlook.com)",
      },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`ITF API ${res.status} en skip=${skip}`);

    const data = (await res.json().catch((error: unknown) => {
      if (!(error instanceof SyntaxError)) throw error;
      const contentType = res.headers.get("content-type") ?? "missing Content-Type";
      throw new Error(
        `ITF calendar returned invalid JSON (HTTP ${res.status}, ${contentType}, ` +
          `skip=${skip}, ${dateFrom} to ${dateTo}${res.redirected ? ", redirected" : ""})`,
      );
    })) as { items?: ItfTournament[] } | null;
    const items = data?.items;
    if (!Array.isArray(items)) {
      throw new Error(`ITF API: se esperaba un arreglo items en skip=${skip}`);
    }
    if (items.length === 0) return;

    yield* items;

    if (items.length < take) return;
    skip += take;
    await sleep(1000); // pausa entre páginas
  }
}

export const ITF_BASE = BASE;
