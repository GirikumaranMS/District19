import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DIRECT_URL || process.env.DATABASE_URL,
    },
  },
});

const DATASET_URL =
  "https://raw.githubusercontent.com/bilal-webdev/india-postal-pincode-dataset/main/csv/india-postal-lgd-mapping.csv";

const UNION_TERRITORIES = new Set([
  "ANDAMAN AND NICOBAR ISLANDS",
  "CHANDIGARH",
  "DADRA & NAGAR HAVELI & DAMAN & DIU",
  "DADRA AND NAGAR HAVELI AND DAMAN AND DIU",
  "DELHI",
  "JAMMU AND KASHMIR",
  "LADAKH",
  "LAKSHADWEEP",
  "PUDUCHERRY",
]);

const MAJOR_CITIES_NORMALIZED = new Set([
  "mumbai",
  "delhi",
  "new delhi",
  "bengaluru",
  "bangalore",
  "hyderabad",
  "ahmedabad",
  "chennai",
  "kolkata",
  "surat",
  "pune",
  "jaipur",
  "lucknow",
  "kanpur",
  "nagpur",
  "indore",
  "thane",
  "bhopal",
  "visakhapatnam",
  "patna",
  "vadodara",
  "ghaziabad",
  "ludhiana",
  "agra",
  "nashik",
  "faridabad",
  "meerut",
  "rajkot",
  "varanasi",
  "srinagar",
  "aurangabad",
  "dhanbad",
  "amritsar",
  "navi mumbai",
  "prayagraj",
  "allahabad",
  "howrah",
  "ranchi",
  "coimbatore",
  "jabalpur",
  "gwalior",
  "vijayawada",
  "jodhpur",
  "madurai",
  "raipur",
  "kota",
  "guwahati",
  "chandigarh",
  "solapur",
  "hubballi",
  "hubli",
  "mysuru",
  "mysore",
  "tiruchirappalli",
  "bareilly",
  "aligarh",
  "tiruppur",
  "moradabad",
  "jalandhar",
  "bhubaneswar",
  "salem",
  "warangal",
  "guntur",
  "bhiwandi",
  "saharanpur",
  "gorakhpur",
  "bikaner",
  "amravati",
  "noida",
  "jamshedpur",
  "bhilai",
  "cuttack",
  "firozabad",
  "kochi",
  "ernakulam",
  "thiruvananthapuram",
  "thrissur",
  "kozhikode",
  "bhavnagar",
  "dehradun",
  "durgapur",
  "asansol",
  "nanded",
  "kolhapur",
  "ajmer",
  "akola",
  "gulbarga",
  "kalaburagi",
  "jamnagar",
  "ujjain",
  "loni",
  "siliguri",
  "jhansi",
  "ulhasnagar",
  "jammu",
  "mangaluru",
  "mangalore",
  "erode",
  "belagavi",
  "belgaum",
  "ambattur",
  "tirunelveli",
  "malegaon",
  "gaya",
  "udaipur",
  "maheshtala",
  "panaji",
  "imphal",
  "agartala",
  "shillong",
  "aizawl",
  "kohima",
  "itanagar",
  "gangtok",
  "port blair",
  "sri vijaya puram",
  "leh",
  "kargil",
  "kavaratti",
  "pondicherry",
  "puducherry",
  "daman",
  "diu",
  "silvassa",
]);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toTitleCase(raw: string): string {
  const cleaned = raw.replace(/&/g, " and ").replace(/\s+/g, " ").trim();
  const lowercaseWords = new Set(["and", "of", "the", "in", "at", "on"]);
  return cleaned
    .split(" ")
    .map((word, idx) => {
      if (!word) return "";
      const lower = word.toLowerCase();
      if (idx > 0 && lowercaseWords.has(lower)) return lower;
      // Handle parenthesized or hyphenated words cleanly
      return lower
        .split("-")
        .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1) : ""))
        .join("-");
    })
    .join(" ");
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  fields.push(current);
  return fields;
}

function parseBlocks(rawBlocks: string, fallbackDistrict: string): string[] {
  const trimmed = (rawBlocks || "").trim();
  if (!trimmed) return [fallbackDistrict];
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .map((v) => String(v || "").trim())
        .filter((v) => v.length > 0 && v.toLowerCase() !== "null" && v !== "-");
      if (cleaned.length > 0) return Array.from(new Set(cleaned));
    }
  } catch {
    const split = trimmed
      .replace(/^\[|\]$/g, "")
      .split(",")
      .map((s) => s.replace(/^["'\s]+|["'\s]+$/g, ""))
      .filter((v) => v.length > 0 && v.toLowerCase() !== "null" && v !== "-");
    if (split.length > 0) return Array.from(new Set(split));
  }
  return [fallbackDistrict];
}

async function batchCreateMany<T>(
  label: string,
  items: T[],
  chunkSize: number,
  fn: (chunk: T[]) => Promise<{ count: number }>
): Promise<number> {
  let total = 0;
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const res = await fn(chunk);
    total += res.count;
    if (items.length > chunkSize) {
      console.log(
        `[seed-india-locations]   ${label}: ${Math.min(i + chunk.length, items.length)}/${items.length} processed (+${res.count} inserted)`
      );
    }
  }
  console.log(`[seed-india-locations] ${label}: ${total} new rows (${items.length} total parsed)`);
  return total;
}

export async function seedIndiaLocationsFromLgd(options?: { csvText?: string }) {
  console.log("[seed-india-locations] Loading authoritative India Post + LGD dataset...");
  let csvText = options?.csvText;
  if (!csvText) {
    const res = await fetch(DATASET_URL);
    if (!res.ok) {
      throw new Error(`Failed to fetch India LGD dataset (${res.status} ${res.statusText})`);
    }
    csvText = await res.text();
  }

  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error("India LGD CSV dataset is empty");
  }

  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idxPincode = header.indexOf("pincode");
  const idxState = header.indexOf("state");
  const idxDistrict = header.indexOf("district");
  const idxBlocks = header.indexOf("blocks");
  const idxStateLgd = header.indexOf("state_lgd");
  const idxDistrictLgd = header.indexOf("district_lgd");

  if (idxPincode < 0 || idxState < 0 || idxDistrict < 0) {
    throw new Error(`Unexpected CSV columns: ${header.join(", ")}`);
  }

  const statesMap = new Map<
    string,
    { name: string; slug: string; lgdCode: string | null; type: "STATE" | "UNION_TERRITORY" }
  >();
  const districtsMap = new Map<
    string,
    { stateSlug: string; name: string; slug: string; lgdCode: string | null }
  >();
  const citiesMap = new Map<
    string,
    {
      stateSlug: string;
      districtKey: string;
      name: string;
      slug: string;
      isMajorCity: boolean;
    }
  >();
  const pincodesMap = new Map<
    string,
    {
      code: string;
      primaryStateSlug: string;
      primaryDistrictKey: string;
      primaryCityKey: string;
    }
  >();
  const localityKeys = new Set<string>();
  const localities: Array<{
    code: string;
    stateSlug: string;
    districtKey: string;
    cityKey: string;
  }> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const code = (cols[idxPincode] || "").trim();
    const rawState = (cols[idxState] || "").trim();
    const rawDistrict = (cols[idxDistrict] || "").trim();
    if (!/^[1-9][0-9]{5}$/.test(code) || !rawState || !rawDistrict) continue;

    const stateName = toTitleCase(rawState);
    const stateSlug = slugify(stateName);
    const stateLgd = idxStateLgd >= 0 ? (cols[idxStateLgd] || "").trim() || null : null;
    const isUT = UNION_TERRITORIES.has(rawState.toUpperCase());

    if (!statesMap.has(stateSlug)) {
      statesMap.set(stateSlug, {
        name: stateName,
        slug: stateSlug,
        lgdCode: stateLgd,
        type: isUT ? "UNION_TERRITORY" : "STATE",
      });
    }

    const districtName = toTitleCase(rawDistrict);
    const districtSlug = slugify(districtName);
    const districtKey = `${stateSlug}::${districtSlug}`;
    const districtLgd = idxDistrictLgd >= 0 ? (cols[idxDistrictLgd] || "").trim() || null : null;

    if (!districtsMap.has(districtKey)) {
      districtsMap.set(districtKey, {
        stateSlug,
        name: districtName,
        slug: districtSlug,
        lgdCode: districtLgd,
      });
    }

    const blocks = parseBlocks(idxBlocks >= 0 ? cols[idxBlocks] || "" : "", rawDistrict);
    let firstCityKey = "";

    for (const rawBlock of blocks) {
      const cityName = toTitleCase(rawBlock);
      const citySlug = slugify(cityName);
      if (!citySlug) continue;
      const cityKey = `${districtKey}::${citySlug}`;
      if (!firstCityKey) firstCityKey = cityKey;

      if (!citiesMap.has(cityKey)) {
        citiesMap.set(cityKey, {
          stateSlug,
          districtKey,
          name: cityName,
          slug: citySlug,
          isMajorCity: MAJOR_CITIES_NORMALIZED.has(cityName.toLowerCase()),
        });
      }

      const locKey = `${code}::${cityKey}`;
      if (!localityKeys.has(locKey)) {
        localityKeys.add(locKey);
        localities.push({
          code,
          stateSlug,
          districtKey,
          cityKey,
        });
      }
    }

    if (!pincodesMap.has(code) && firstCityKey) {
      pincodesMap.set(code, {
        code,
        primaryStateSlug: stateSlug,
        primaryDistrictKey: districtKey,
        primaryCityKey: firstCityKey,
      });
    }
  }

  console.log(
    `[seed-india-locations] Parsed ${statesMap.size} states/UTs, ${districtsMap.size} districts, ${citiesMap.size} cities/blocks, ${pincodesMap.size} pincodes, ${localities.length} localities.`
  );

  // 1. Insert missing States
  const existingStates = await prisma.indiaState.findMany({ select: { id: true, slug: true } });
  const existingStateSlugs = new Set(existingStates.map((s) => s.slug));
  const missingStates = Array.from(statesMap.values()).filter(
    (s) => !existingStateSlugs.has(s.slug)
  );
  if (missingStates.length > 0) {
    await batchCreateMany("india_states", missingStates, 200, (data) =>
      prisma.indiaState.createMany({ data, skipDuplicates: true })
    );
  }
  const dbStates =
    missingStates.length > 0
      ? await prisma.indiaState.findMany({ select: { id: true, slug: true } })
      : existingStates;
  const stateIdBySlug = new Map(dbStates.map((s) => [s.slug, s.id]));

  // 2. Insert missing Districts
  const existingDistricts = await prisma.indiaDistrict.findMany({
    select: { id: true, slug: true, state: { select: { slug: true } } },
  });
  const existingDistrictKeys = new Set(
    existingDistricts.map((d) => `${d.state.slug}::${d.slug}`)
  );
  const missingDistricts = Array.from(districtsMap.entries())
    .filter(([key]) => !existingDistrictKeys.has(key))
    .map(([, d]) => {
      const stateId = stateIdBySlug.get(d.stateSlug);
      return stateId ? { stateId, name: d.name, slug: d.slug, lgdCode: d.lgdCode } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (missingDistricts.length > 0) {
    await batchCreateMany("india_districts", missingDistricts, 1000, (data) =>
      prisma.indiaDistrict.createMany({ data, skipDuplicates: true })
    );
  }
  const dbDistricts =
    missingDistricts.length > 0
      ? await prisma.indiaDistrict.findMany({
          select: { id: true, slug: true, state: { select: { slug: true } } },
        })
      : existingDistricts;
  const districtIdByKey = new Map(
    dbDistricts.map((d) => [`${d.state.slug}::${d.slug}`, d.id])
  );

  // 3. Insert missing Cities
  const existingCities = await prisma.indiaCity.findMany({
    select: {
      id: true,
      slug: true,
      state: { select: { slug: true } },
      district: { select: { slug: true } },
    },
  });
  const existingCityKeys = new Set(
    existingCities.map((c) => `${c.state.slug}::${c.district.slug}::${c.slug}`)
  );
  const missingCities = Array.from(citiesMap.entries())
    .filter(([key]) => !existingCityKeys.has(`${key}`))
    .filter(([, c]) => !existingCityKeys.has(`${c.districtKey}::${c.slug}`))
    .map(([, c]) => {
      const stateId = stateIdBySlug.get(c.stateSlug);
      const districtId = districtIdByKey.get(c.districtKey);
      return stateId && districtId
        ? {
            stateId,
            districtId,
            name: c.name,
            slug: c.slug,
            isMajorCity: c.isMajorCity,
          }
        : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (missingCities.length > 0) {
    await batchCreateMany("india_cities", missingCities, 2500, (data) =>
      prisma.indiaCity.createMany({ data, skipDuplicates: true })
    );
  }
  const dbCities =
    missingCities.length > 0
      ? await prisma.indiaCity.findMany({
          select: {
            id: true,
            slug: true,
            state: { select: { slug: true } },
            district: { select: { slug: true } },
          },
        })
      : existingCities;
  const cityIdByKey = new Map(
    dbCities.map((c) => [`${c.state.slug}::${c.district.slug}::${c.slug}`, c.id])
  );

  // 4. Insert missing Pincodes
  const existingPincodes = await prisma.indiaPincode.findMany({
    select: { id: true, code: true },
  });
  const existingPinSet = new Set(existingPincodes.map((p) => p.code));
  const missingPincodes = Array.from(pincodesMap.values())
    .filter((p) => !existingPinSet.has(p.code))
    .map((p) => {
      const primaryStateId = stateIdBySlug.get(p.primaryStateSlug);
      const primaryDistrictId = districtIdByKey.get(p.primaryDistrictKey);
      const primaryCityId = cityIdByKey.get(p.primaryCityKey) || null;
      return primaryStateId && primaryDistrictId
        ? {
            code: p.code,
            primaryStateId,
            primaryDistrictId,
            primaryCityId,
          }
        : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (missingPincodes.length > 0) {
    await batchCreateMany("india_pincodes", missingPincodes, 3000, (data) =>
      prisma.indiaPincode.createMany({ data, skipDuplicates: true })
    );
  }
  const dbPincodes =
    missingPincodes.length > 0
      ? await prisma.indiaPincode.findMany({ select: { id: true, code: true } })
      : existingPincodes;
  const pincodeIdByCode = new Map(dbPincodes.map((p) => [p.code, p.id]));

  // 5. Insert missing Pincode Localities
  const existingLocalities = await prisma.indiaPincodeLocality.findMany({
    select: { pincodeId: true, districtId: true, cityId: true },
  });
  const existingLocalitySet = new Set(
    existingLocalities.map((l) => `${l.pincodeId}::${l.districtId}::${l.cityId}`)
  );
  const localityRows = localities
    .map((l) => {
      const pincodeId = pincodeIdByCode.get(l.code);
      const stateId = stateIdBySlug.get(l.stateSlug);
      const districtId = districtIdByKey.get(l.districtKey);
      const cityId = cityIdByKey.get(l.cityKey);
      if (!pincodeId || !stateId || !districtId || !cityId) return null;
      if (existingLocalitySet.has(`${pincodeId}::${districtId}::${cityId}`)) return null;
      return { pincodeId, stateId, districtId, cityId };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (localityRows.length > 0) {
    await batchCreateMany("india_pincode_localities", localityRows, 4000, (data) =>
      prisma.indiaPincodeLocality.createMany({ data, skipDuplicates: true })
    );
  }

  console.log("[seed-india-locations] Complete!");
}

if (require.main === module) {
  seedIndiaLocationsFromLgd()
    .catch((err) => {
      console.error("[seed-india-locations] Failed:", err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
