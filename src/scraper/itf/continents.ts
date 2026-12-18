const continentByCountryCode = new Map<string, string>([
  ["EGY", "Africa"],
  ["MAR", "Africa"],
  ["TUN", "Africa"],
  ["CHN", "Asia"],
  ["INA", "Asia"],
  ["IND", "Asia"],
  ["TUR", "Asia"],
  ["CRO", "Europe"],
  ["CZE", "Europe"],
  ["ESP", "Europe"],
  ["FRA", "Europe"],
  ["GBR", "Europe"],
  ["GER", "Europe"],
  ["ITA", "Europe"],
  ["LUX", "Europe"],
  ["NOR", "Europe"],
  ["POR", "Europe"],
  ["SUI", "Europe"],
  ["CAN", "North America"],
  ["CRC", "North America"],
  ["MEX", "North America"],
  ["USA", "North America"],
  ["AUS", "Oceania"],
  ["BRA", "South America"],
  ["CHI", "South America"],
  ["PER", "South America"],
]);

export function continentForCountryCode(countryCode: string | null): string | null {
  if (!countryCode) return null;
  return continentByCountryCode.get(countryCode.trim().toUpperCase()) ?? null;
}
