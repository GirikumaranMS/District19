import prisma from "@/lib/db/prisma";
import {
  CACHE_KEYS,
  CACHE_TTLS,
  cacheGetOrSet,
  invalidateSettingsCaches,
  invalidateShippingLocationCaches,
} from "@/lib/cache/redis";

const KEY_DEFAULT_CHARGE = "shipping_default_charge";
const KEY_DEFAULT_FREE_MIN = "shipping_default_free_min_order";
const KEY_DEFAULT_SERVICEABLE = "shipping_default_serviceable";
const KEY_POLICY_FREE_THRESHOLD = "customer_access_free_shipping_threshold";

export const STATE_ALIASES: Record<string, string> = {
  an: "andaman-and-nicobar-islands",
  ap: "andhra-pradesh",
  ar: "arunachal-pradesh",
  as: "assam",
  br: "bihar",
  cg: "chhattisgarh",
  ch: "chandigarh",
  dd: "dadra-and-nagar-haveli-and-daman-and-diu",
  dn: "dadra-and-nagar-haveli-and-daman-and-diu",
  dl: "delhi",
  ga: "goa",
  gj: "gujarat",
  hp: "himachal-pradesh",
  hr: "haryana",
  jh: "jharkhand",
  jk: "jammu-and-kashmir",
  ka: "karnataka",
  kl: "kerala",
  la: "ladakh",
  ld: "lakshadweep",
  mh: "maharashtra",
  ml: "meghalaya",
  mn: "manipur",
  mp: "madhya-pradesh",
  mz: "mizoram",
  nl: "nagaland",
  od: "odisha",
  or: "odisha",
  pb: "punjab",
  py: "puducherry",
  rj: "rajasthan",
  sk: "sikkim",
  tn: "tamil-nadu",
  tr: "tripura",
  ts: "telangana",
  tg: "telangana",
  uk: "uttarakhand",
  ua: "uttarakhand",
  up: "uttar-pradesh",
  wb: "west-bengal",
};

export function normalizeGeoSlug(value: string): string {
  const base = value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return STATE_ALIASES[base] || base;
}

export function normalizeCitySlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isValidIndianPincodeFormat(code: string): boolean {
  return /^[1-9][0-9]{5}$/.test(code.trim());
}

export interface DefaultShippingConfig {
  defaultShippingCharge: number;
  defaultFreeShippingMinOrder: number | null;
  defaultServiceable: boolean;
}

export async function getDefaultShippingConfig(): Promise<DefaultShippingConfig> {
  const { value } = await cacheGetOrSet(
    CACHE_KEYS.shippingDefaults(),
    CACHE_TTLS.SETTINGS,
    async () => {
      const rows = await prisma.storeSetting.findMany({
        where: {
          key: {
            in: [
              KEY_DEFAULT_CHARGE,
              KEY_DEFAULT_FREE_MIN,
              KEY_DEFAULT_SERVICEABLE,
              KEY_POLICY_FREE_THRESHOLD,
            ],
          },
        },
      });
      const map = new Map(rows.map((r) => [r.key, r.value]));

      const rawCharge = Number(map.get(KEY_DEFAULT_CHARGE));
      const defaultShippingCharge =
        Number.isFinite(rawCharge) && rawCharge >= 0 ? rawCharge : 200;

      let defaultFreeShippingMinOrder: number | null = 1;
      if (map.has(KEY_DEFAULT_FREE_MIN)) {
        const rawFree = map.get(KEY_DEFAULT_FREE_MIN);
        if (rawFree === "" || rawFree === "null" || rawFree === "none") {
          defaultFreeShippingMinOrder = null;
        } else {
          const parsedFree = Number(rawFree);
          defaultFreeShippingMinOrder =
            Number.isFinite(parsedFree) && parsedFree >= 0 ? parsedFree : null;
        }
      } else if (map.has(KEY_POLICY_FREE_THRESHOLD)) {
        const parsedPolicy = Number(map.get(KEY_POLICY_FREE_THRESHOLD));
        defaultFreeShippingMinOrder =
          Number.isFinite(parsedPolicy) && parsedPolicy >= 0 ? parsedPolicy : 1;
      }

      const rawServiceable = map.get(KEY_DEFAULT_SERVICEABLE);
      const defaultServiceable = rawServiceable === "false" ? false : true;

      return {
        defaultShippingCharge,
        defaultFreeShippingMinOrder,
        defaultServiceable,
      };
    }
  );
  return value;
}

export async function updateDefaultShippingConfig(
  patch: Partial<DefaultShippingConfig>
): Promise<DefaultShippingConfig> {
  const current = await getDefaultShippingConfig();
  const next: DefaultShippingConfig = {
    defaultShippingCharge:
      typeof patch.defaultShippingCharge === "number" &&
      Number.isFinite(patch.defaultShippingCharge) &&
      patch.defaultShippingCharge >= 0
        ? Math.round(patch.defaultShippingCharge)
        : current.defaultShippingCharge,
    defaultFreeShippingMinOrder:
      patch.defaultFreeShippingMinOrder === null
        ? null
        : typeof patch.defaultFreeShippingMinOrder === "number" &&
            Number.isFinite(patch.defaultFreeShippingMinOrder) &&
            patch.defaultFreeShippingMinOrder >= 0
          ? Math.round(patch.defaultFreeShippingMinOrder)
          : current.defaultFreeShippingMinOrder,
    defaultServiceable:
      typeof patch.defaultServiceable === "boolean"
        ? patch.defaultServiceable
        : current.defaultServiceable,
  };

  await prisma.$transaction([
    prisma.storeSetting.upsert({
      where: { key: KEY_DEFAULT_CHARGE },
      create: {
        key: KEY_DEFAULT_CHARGE,
        value: String(next.defaultShippingCharge),
        description: "Default shipping charge across India in INR",
      },
      update: { value: String(next.defaultShippingCharge) },
    }),
    prisma.storeSetting.upsert({
      where: { key: KEY_DEFAULT_FREE_MIN },
      create: {
        key: KEY_DEFAULT_FREE_MIN,
        value:
          next.defaultFreeShippingMinOrder === null
            ? "null"
            : String(next.defaultFreeShippingMinOrder),
        description: "Optional default free shipping minimum order value in INR",
      },
      update: {
        value:
          next.defaultFreeShippingMinOrder === null
            ? "null"
            : String(next.defaultFreeShippingMinOrder),
      },
    }),
    prisma.storeSetting.upsert({
      where: { key: KEY_DEFAULT_SERVICEABLE },
      create: {
        key: KEY_DEFAULT_SERVICEABLE,
        value: String(next.defaultServiceable),
        description: "Global fallback serviceability flag",
      },
      update: { value: String(next.defaultServiceable) },
    }),
    ...(next.defaultFreeShippingMinOrder !== null
      ? [
          prisma.storeSetting.upsert({
            where: { key: KEY_POLICY_FREE_THRESHOLD },
            create: {
              key: KEY_POLICY_FREE_THRESHOLD,
              value: String(next.defaultFreeShippingMinOrder),
              description: "Free shipping threshold in INR",
            },
            update: { value: String(next.defaultFreeShippingMinOrder) },
          }),
        ]
      : []),
  ]);

  await Promise.all([
    invalidateShippingLocationCaches(),
    invalidateSettingsCaches(),
  ]);

  return next;
}

export async function getActiveIndiaStates() {
  const { value } = await cacheGetOrSet(
    CACHE_KEYS.geoStates(),
    CACHE_TTLS.LOCATIONS,
    async () => {
      return prisma.indiaState.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          slug: true,
          lgdCode: true,
          type: true,
          serviceable: true,
          shippingCharge: true,
          freeShippingMinOrder: true,
        },
      });
    }
  );
  return value;
}

export async function getActiveDistrictsByState(stateIdOrName: string) {
  const clean = stateIdOrName.trim();
  if (!clean) return [];
  const stateRow = await prisma.indiaState.findFirst({
    where: {
      isActive: true,
      OR: [
        { id: clean },
        { slug: normalizeGeoSlug(clean) },
        { name: { equals: clean, mode: "insensitive" } },
      ],
    },
    select: { id: true },
  });
  if (!stateRow) return [];

  const { value } = await cacheGetOrSet(
    CACHE_KEYS.geoDistricts(stateRow.id),
    CACHE_TTLS.LOCATIONS,
    async () => {
      return prisma.indiaDistrict.findMany({
        where: { stateId: stateRow.id, isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          stateId: true,
          name: true,
          slug: true,
          lgdCode: true,
          serviceable: true,
          shippingCharge: true,
          freeShippingMinOrder: true,
        },
      });
    }
  );
  return value;
}

export async function getActiveCitiesByDistrict(districtId: string) {
  const clean = districtId.trim();
  if (!clean) return [];
  const { value } = await cacheGetOrSet(
    CACHE_KEYS.geoCities(clean),
    CACHE_TTLS.LOCATIONS,
    async () => {
      return prisma.indiaCity.findMany({
        where: { districtId: clean, isActive: true },
        orderBy: [{ isMajorCity: "desc" }, { name: "asc" }],
        select: {
          id: true,
          stateId: true,
          districtId: true,
          name: true,
          slug: true,
          isMajorCity: true,
        },
      });
    }
  );
  return value;
}

export interface PincodeLookupResult {
  id: string;
  code: string;
  isActive: boolean;
  serviceable: boolean | null;
  shippingCharge: number | null;
  freeShippingMinOrder: number | null;
  primaryState: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    serviceable: boolean | null;
    shippingCharge: number | null;
    freeShippingMinOrder: number | null;
  };
  primaryDistrict: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
    serviceable: boolean | null;
    shippingCharge: number | null;
    freeShippingMinOrder: number | null;
  };
  primaryCity: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
  } | null;
  localities: Array<{
    state: {
      id: string;
      name: string;
      slug: string;
      isActive: boolean;
      serviceable: boolean | null;
      shippingCharge: number | null;
      freeShippingMinOrder: number | null;
    };
    district: {
      id: string;
      name: string;
      slug: string;
      isActive: boolean;
      serviceable: boolean | null;
      shippingCharge: number | null;
      freeShippingMinOrder: number | null;
    };
    city: {
      id: string;
      name: string;
      slug: string;
      isActive: boolean;
      isMajorCity: boolean;
    };
  }>;
}

export async function lookupIndiaPincode(
  code: string
): Promise<PincodeLookupResult | null> {
  const clean = code.trim();
  if (!isValidIndianPincodeFormat(clean)) return null;

  const { value } = await cacheGetOrSet<PincodeLookupResult | null>(
    CACHE_KEYS.geoPincode(clean),
    CACHE_TTLS.LOCATIONS,
    async () => {
      return prisma.indiaPincode.findUnique({
        where: { code: clean },
        select: {
          id: true,
          code: true,
          isActive: true,
          serviceable: true,
          shippingCharge: true,
          freeShippingMinOrder: true,
          primaryState: {
            select: {
              id: true,
              name: true,
              slug: true,
              isActive: true,
              serviceable: true,
              shippingCharge: true,
              freeShippingMinOrder: true,
            },
          },
          primaryDistrict: {
            select: {
              id: true,
              name: true,
              slug: true,
              isActive: true,
              serviceable: true,
              shippingCharge: true,
              freeShippingMinOrder: true,
            },
          },
          primaryCity: {
            select: {
              id: true,
              name: true,
              slug: true,
              isActive: true,
            },
          },
          localities: {
            select: {
              state: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  isActive: true,
                  serviceable: true,
                  shippingCharge: true,
                  freeShippingMinOrder: true,
                },
              },
              district: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  isActive: true,
                  serviceable: true,
                  shippingCharge: true,
                  freeShippingMinOrder: true,
                },
              },
              city: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  isActive: true,
                  isMajorCity: true,
                },
              },
            },
          },
        },
      });
    },
    { shouldCache: (val) => val !== null }
  );

  return value;
}

export type ShippingRuleSource =
  | "pincode"
  | "district"
  | "state"
  | "default"
  | "coupon"
  | "express";

export interface ShippingQuoteInput {
  state?: string | null;
  district?: string | null;
  city?: string | null;
  pincode: string;
  subtotal: number;
  shippingMethod?: "standard" | "express";
  couponFreeShipping?: boolean;
}

export interface ShippingQuoteResult {
  ok: boolean;
  serviceable: boolean;
  code?:
    | "INVALID_PINCODE"
    | "PINCODE_NOT_FOUND"
    | "PINCODE_STATE_MISMATCH"
    | "PINCODE_DISTRICT_MISMATCH"
    | "PINCODE_CITY_MISMATCH"
    | "LOCATION_UNSERVICEABLE";
  message?: string;
  ruleSource: ShippingRuleSource;
  baseShippingCharge: number;
  freeShippingMinOrder: number | null;
  freeShippingApplied: boolean;
  shippingFee: number;
  expressAddOn: number;
  resolved: {
    state: string;
    stateId?: string;
    district: string;
    districtId?: string;
    city: string;
    cityId?: string;
    pincode: string;
    matchingCities: Array<{ id: string; name: string; district: string; state: string }>;
  };
}

export async function resolveLocationShippingQuote(
  input: ShippingQuoteInput
): Promise<ShippingQuoteResult> {
  const cleanPin = String(input.pincode || "").trim();
  const cleanState = String(input.state || "").trim();
  const cleanDistrict = String(input.district || "").trim();
  const cleanCity = String(input.city || "").trim();
  const subtotal = Math.max(0, Number(input.subtotal) || 0);
  const method = input.shippingMethod === "express" ? "express" : "standard";

  const defaults = await getDefaultShippingConfig();

  if (!isValidIndianPincodeFormat(cleanPin)) {
    return {
      ok: false,
      serviceable: false,
      code: "INVALID_PINCODE",
      message: "Please enter a valid 6-digit Indian PIN code (e.g. 600001).",
      ruleSource: "default",
      baseShippingCharge: defaults.defaultShippingCharge,
      freeShippingMinOrder: defaults.defaultFreeShippingMinOrder,
      freeShippingApplied: false,
      shippingFee: defaults.defaultShippingCharge,
      expressAddOn: 0,
      resolved: {
        state: cleanState,
        district: cleanDistrict,
        city: cleanCity,
        pincode: cleanPin,
        matchingCities: [],
      },
    };
  }

  const pinRecord = await lookupIndiaPincode(cleanPin);
  if (!pinRecord) {
    return {
      ok: false,
      serviceable: false,
      code: "PINCODE_NOT_FOUND",
      message: `PIN code ${cleanPin} was not found in our India Post directory. Please verify and try again.`,
      ruleSource: "default",
      baseShippingCharge: defaults.defaultShippingCharge,
      freeShippingMinOrder: defaults.defaultFreeShippingMinOrder,
      freeShippingApplied: false,
      shippingFee: defaults.defaultShippingCharge,
      expressAddOn: 0,
      resolved: {
        state: cleanState,
        district: cleanDistrict,
        city: cleanCity,
        pincode: cleanPin,
        matchingCities: [],
      },
    };
  }

  const candidatePairs =
    pinRecord.localities.length > 0
      ? pinRecord.localities
      : [
          {
            state: pinRecord.primaryState,
            district: pinRecord.primaryDistrict,
            city: {
              id: pinRecord.primaryCity?.id || "",
              name: pinRecord.primaryCity?.name || pinRecord.primaryDistrict.name,
              slug: pinRecord.primaryCity?.slug || pinRecord.primaryDistrict.slug,
              isActive: pinRecord.primaryCity?.isActive ?? true,
              isMajorCity: false,
            },
          },
        ];

  const matchingCitiesMap = new Map<
    string,
    { id: string; name: string; district: string; state: string }
  >();
  for (const loc of candidatePairs) {
    if (loc.city?.id && !matchingCitiesMap.has(loc.city.id)) {
      matchingCitiesMap.set(loc.city.id, {
        id: loc.city.id,
        name: loc.city.name,
        district: loc.district.name,
        state: loc.state.name,
      });
    }
  }
  const matchingCities = Array.from(matchingCitiesMap.values());

  // 1. Verify State matches PIN code
  let matchedByState = candidatePairs;
  if (cleanState) {
    const targetStateSlug = normalizeGeoSlug(cleanState);
    matchedByState = candidatePairs.filter(
      (loc) =>
        loc.state.id === cleanState || loc.state.slug === targetStateSlug
    );
    if (matchedByState.length === 0) {
      return {
        ok: false,
        serviceable: false,
        code: "PINCODE_STATE_MISMATCH",
        message: `PIN code ${cleanPin} belongs to ${pinRecord.primaryState.name}, not ${cleanState}. Please match the state and PIN code.`,
        ruleSource: "pincode",
        baseShippingCharge: defaults.defaultShippingCharge,
        freeShippingMinOrder: defaults.defaultFreeShippingMinOrder,
        freeShippingApplied: false,
        shippingFee: defaults.defaultShippingCharge,
        expressAddOn: 0,
        resolved: {
          state: pinRecord.primaryState.name,
          stateId: pinRecord.primaryState.id,
          district: pinRecord.primaryDistrict.name,
          districtId: pinRecord.primaryDistrict.id,
          city: pinRecord.primaryCity?.name || cleanCity,
          cityId: pinRecord.primaryCity?.id,
          pincode: cleanPin,
          matchingCities,
        },
      };
    }
  }

  // 2. Verify District matches PIN code (when explicitly provided)
  let matchedByDistrict = matchedByState;
  if (cleanDistrict) {
    const targetDistrictSlug = normalizeCitySlug(cleanDistrict);
    matchedByDistrict = matchedByState.filter(
      (loc) =>
        loc.district.id === cleanDistrict ||
        loc.district.slug === targetDistrictSlug
    );
    if (matchedByDistrict.length === 0) {
      const validDistricts = Array.from(
        new Set(matchedByState.map((l) => l.district.name))
      ).join(", ");
      return {
        ok: false,
        serviceable: false,
        code: "PINCODE_DISTRICT_MISMATCH",
        message: `PIN code ${cleanPin} belongs to ${validDistricts} district, not ${cleanDistrict}.`,
        ruleSource: "pincode",
        baseShippingCharge: defaults.defaultShippingCharge,
        freeShippingMinOrder: defaults.defaultFreeShippingMinOrder,
        freeShippingApplied: false,
        shippingFee: defaults.defaultShippingCharge,
        expressAddOn: 0,
        resolved: {
          state: matchedByState[0].state.name,
          stateId: matchedByState[0].state.id,
          district: matchedByState[0].district.name,
          districtId: matchedByState[0].district.id,
          city: matchedByState[0].city.name,
          cityId: matchedByState[0].city.id,
          pincode: cleanPin,
          matchingCities,
        },
      };
    }
  }

  // 3. Verify City matches PIN code / district when city is selected
  let selectedLoc = matchedByDistrict[0];
  if (cleanCity) {
    const targetCitySlug = normalizeCitySlug(cleanCity);
    const exactCityMatch = matchedByDistrict.find(
      (loc) =>
        loc.city.id === cleanCity ||
        loc.city.slug === targetCitySlug ||
        loc.district.slug === targetCitySlug
    );
    if (!exactCityMatch) {
      // Allow active cities belonging to the matched district if user chose from District->City dropdown?
      // Wait: requirement says "offers the matching cities. Reject pincodes that don't match the selection."
      // Check whether the pincode has explicit localities and reject mismatched city names!
      const validCityList = Array.from(
        new Set(matchedByDistrict.map((l) => l.city.name))
      ).join(", ");
      return {
        ok: false,
        serviceable: false,
        code: "PINCODE_CITY_MISMATCH",
        message: `PIN code ${cleanPin} maps to ${validCityList} (${matchedByDistrict[0].district.name}), which does not match "${cleanCity}".`,
        ruleSource: "pincode",
        baseShippingCharge: defaults.defaultShippingCharge,
        freeShippingMinOrder: defaults.defaultFreeShippingMinOrder,
        freeShippingApplied: false,
        shippingFee: defaults.defaultShippingCharge,
        expressAddOn: 0,
        resolved: {
          state: matchedByDistrict[0].state.name,
          stateId: matchedByDistrict[0].state.id,
          district: matchedByDistrict[0].district.name,
          districtId: matchedByDistrict[0].district.id,
          city: matchedByDistrict[0].city.name,
          cityId: matchedByDistrict[0].city.id,
          pincode: cleanPin,
          matchingCities,
        },
      };
    }
    selectedLoc = exactCityMatch;
  }

  const stateNode = selectedLoc.state;
  const districtNode = selectedLoc.district;
  const cityNode = selectedLoc.city;

  // Priority for serviceability & active state: pincode > district > state > default
  const resolvedServiceable =
    pinRecord.serviceable !== null
      ? pinRecord.serviceable
      : districtNode.serviceable !== null
        ? districtNode.serviceable
        : stateNode.serviceable !== null
          ? stateNode.serviceable
          : defaults.defaultServiceable;

  const isEntityEnabled =
    pinRecord.isActive &&
    districtNode.isActive &&
    stateNode.isActive &&
    cityNode.isActive;

  // Priority for rate: pincode > district > state > default
  let ruleSource: ShippingRuleSource = "default";
  let baseShippingCharge = defaults.defaultShippingCharge;
  if (pinRecord.shippingCharge !== null) {
    baseShippingCharge = pinRecord.shippingCharge;
    ruleSource = "pincode";
  } else if (districtNode.shippingCharge !== null) {
    baseShippingCharge = districtNode.shippingCharge;
    ruleSource = "district";
  } else if (stateNode.shippingCharge !== null) {
    baseShippingCharge = stateNode.shippingCharge;
    ruleSource = "state";
  }

  // Priority for freeShippingMinOrder: pincode > district > state > default
  const freeShippingMinOrder =
    pinRecord.freeShippingMinOrder !== null
      ? pinRecord.freeShippingMinOrder
      : districtNode.freeShippingMinOrder !== null
        ? districtNode.freeShippingMinOrder
        : stateNode.freeShippingMinOrder !== null
          ? stateNode.freeShippingMinOrder
          : defaults.defaultFreeShippingMinOrder;

  if (!isEntityEnabled || !resolvedServiceable) {
    return {
      ok: false,
      serviceable: false,
      code: "LOCATION_UNSERVICEABLE",
      message: `Sorry, we do not currently deliver to ${cityNode.name}, ${districtNode.name}, ${stateNode.name} (${cleanPin}).`,
      ruleSource,
      baseShippingCharge,
      freeShippingMinOrder,
      freeShippingApplied: false,
      shippingFee: baseShippingCharge,
      expressAddOn: 0,
      resolved: {
        state: stateNode.name,
        stateId: stateNode.id,
        district: districtNode.name,
        districtId: districtNode.id,
        city: cityNode.name,
        cityId: cityNode.id,
        pincode: cleanPin,
        matchingCities,
      },
    };
  }

  const expressAddOn = method === "express" ? 149 : 0;
  let freeShippingApplied = false;
  let finalShippingFee = baseShippingCharge;
  let effectiveSource: ShippingRuleSource = ruleSource;

  if (method === "express") {
    finalShippingFee = baseShippingCharge + expressAddOn;
    effectiveSource = "express";
  } else if (input.couponFreeShipping) {
    finalShippingFee = 0;
    freeShippingApplied = true;
    effectiveSource = "coupon";
  } else if (freeShippingMinOrder !== null && subtotal >= freeShippingMinOrder) {
    finalShippingFee = 0;
    freeShippingApplied = true;
  }

  return {
    ok: true,
    serviceable: true,
    ruleSource: effectiveSource,
    baseShippingCharge,
    freeShippingMinOrder,
    freeShippingApplied,
    shippingFee: Math.max(0, Math.round(finalShippingFee)),
    expressAddOn,
    resolved: {
      state: stateNode.name,
      stateId: stateNode.id,
      district: districtNode.name,
      districtId: districtNode.id,
      city: cityNode.name,
      cityId: cityNode.id,
      pincode: cleanPin,
      matchingCities,
    },
  };
}
