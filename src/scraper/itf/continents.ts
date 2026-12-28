// Maps the country codes used by the ITF to a continent.
//
// The ITF uses IOC-style three-letter codes (CRO, GER, SUI, INA...), not ISO ones.
// A code missing from this table gives `null`, and the mapper logs a warning when that
// happens, so a new country is noticed the first time one of its tournaments is scraped.
//
// Note: "continent" here works as a circuit region, not strict geography.
// Transcontinental countries are classified one by one (see the comments below).
const codesByContinent = {
  Africa: [
    "ALG", "ANG", "BDI", "BEN", "BOT", "BUR", "CAF", "CGO", "CHA", "CIV", "CMR", "COD", "COM", "CPV",
    "DJI", "EGY", "ERI", "ETH", "GAB", "GAM", "GBS", "GEQ", "GHA", "GUI", "KEN", "LBA", "LBR", "LES",
    "MAD", "MAR", "MAW", "MLI", "MOZ", "MRI", "MTN", "NAM", "NGR", "NIG", "RSA", "RWA", "SEN", "SEY",
    "SLE", "SOM", "SSD", "STP", "SUD", "SWZ", "TAN", "TOG", "TUN", "UGA", "ZAM", "ZIM",
  ],
  Asia: [
    "AFG", "BAN", "BHU", "BRN", "BRU", "CAM", "CHN", "HKG", "INA", "IND", "IRI", "IRQ", "JOR", "JPN",
    "KGZ", "KOR", "KSA", "KUW", "LAO", "LBN", "MAC", "MAS", "MDV", "MGL", "MYA", "NEP", "OMA", "PAK",
    "PHI", "PLE", "PRK", "QAT", "SGP", "SRI", "SYR", "THA", "TJK", "TKM", "TLS", "TPE", "UAE", "UZB",
    "VIE", "YEM",
    "TUR", // Transcontinental: kept as Asia for now. Moving it to Europe is a product decision.
  ],
  Europe: [
    "ALB", "AND", "AUT", "BEL", "BIH", "BLR", "BUL", "CRO", "CZE", "DEN", "ESP", "EST", "FIN", "FRA",
    "GBR", "GER", "GRE", "HUN", "IRL", "ISL", "ITA", "KOS", "LAT", "LIE", "LTU", "LUX", "MDA", "MKD",
    "MLT", "MNE", "MON", "NED", "NOR", "POL", "POR", "ROU", "RUS", "SLO", "SMR", "SRB", "SUI", "SVK",
    "SWE", "UKR",
  ],
  "North America": [
    "ARU", "BAH", "BAR", "BER", "BIZ", "CAN", "CAY", "CRC", "CUB", "DMA", "DOM", "ESA", "GRN", "GUA",
    "HAI", "HON", "ISV", "IVB", "JAM", "LCA", "MEX", "NCA", "PAN", "PUR", "SKN", "TTO", "USA", "VIN",
  ],
  Oceania: [
    "ASA", "AUS", "COK", "FIJ", "FSM", "GUM", "KIR", "MHL", "NRU", "NZL", "PLW", "PNG", "SAM", "SOL",
    "TGA", "TUV", "VAN",
  ],
  "South America": ["ARG", "BOL", "BRA", "CHI", "COL", "ECU", "GUY", "PAR", "PER", "SUR", "URU", "VEN"],
  // Left out on purpose because they are transcontinental and the right group is a decision:
  //   ARM, AZE, CYP, GEO, ISR, KAZ
  // When one of them shows up, the mapper warns and you can choose where it belongs.
} as const satisfies Record<string, readonly string[]>;

export type Continent = keyof typeof codesByContinent;

// The valid continent names, handy for validation (for example z.enum(continentNames)).
export const continentNames = Object.keys(codesByContinent) as [Continent, ...Continent[]];

// Builds the lookup table and refuses mistakes that would otherwise stay silent:
// a Map built from a list of pairs lets a repeated code overwrite the earlier one.
export function buildContinentMap(table: Readonly<Record<string, readonly string[]>>): Map<string, string> {
  const map = new Map<string, string>();
  for (const [continent, codes] of Object.entries(table)) {
    for (const code of codes) {
      if (!/^[A-Z]{3}$/.test(code)) {
        throw new Error(`Invalid country code "${code}" under ${continent}: expected three uppercase letters`);
      }
      const existing = map.get(code);
      if (existing) throw new Error(`Country code ${code} is listed under both ${existing} and ${continent}`);
      map.set(code, continent);
    }
  }
  return map;
}

const continentByCountryCode = buildContinentMap(codesByContinent);

export function continentForCountryCode(countryCode: string | null): string | null {
  if (!countryCode) return null;
  return continentByCountryCode.get(countryCode.trim().toUpperCase()) ?? null;
}