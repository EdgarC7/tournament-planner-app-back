export async function fetchJson(url: URL, service: string, options?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    throw new Error(`${service} request to ${url.origin} failed: ${errorMessage(error)}`);
  }
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`${service} returned HTTP ${response.status}${detail ? `: ${detail}` : ""}`);
  }
  return response.json();
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
