import { NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { requireAdminOnly } from "@/lib/auth/admin-auth";
import { validateCsrf } from "@/lib/security/csrf";
import { createAuditLog } from "@/lib/audit/logger";
import { invalidateShippingLocationCaches } from "@/lib/cache/redis";
import {
  isValidIndianPincodeFormat,
  normalizeCitySlug,
  normalizeGeoSlug,
} from "@/lib/shipping/location-rates";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  if (/[,"\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      fields.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function parseOptionalBoolean(raw: string): boolean | null | "INVALID" {
  const v = raw.trim().toLowerCase();
  if (v === "" || v === "inherit" || v === "null") return null;
  if (v === "true" || v === "yes" || v === "1") return true;
  if (v === "false" || v === "no" || v === "0") return false;
  return "INVALID";
}

function parseOptionalCharge(raw: string): number | null | "INVALID" {
  const v = raw.trim();
  if (v === "" || v.toLowerCase() === "inherit" || v.toLowerCase() === "null") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 500000) return "INVALID";
  return Math.round(n);
}

export async function GET(req: Request) {
  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(req.url);
    const scope = (searchParams.get("scope") || "rates").toLowerCase();

    const header = [
      "type",
      "state",
      "district",
      "pincode",
      "isActive",
      "serviceable",
      "shippingCharge",
      "freeShippingMinOrder",
    ].join(",");

    const lines: string[] = [header];

    const whereRatesOnly = {
      OR: [
        { shippingCharge: { not: null } },
        { freeShippingMinOrder: { not: null } },
        { serviceable: { not: null } },
        { isActive: false },
      ],
    };

    const [states, districts, pincodes] = await Promise.all([
      scope === "all" || scope === "states" || scope === "rates"
        ? prisma.indiaState.findMany({
            where: scope === "rates" ? whereRatesOnly : undefined,
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      scope === "all" || scope === "districts" || scope === "rates"
        ? prisma.indiaDistrict.findMany({
            where: scope === "rates" ? whereRatesOnly : undefined,
            orderBy: { name: "asc" },
            include: { state: { select: { name: true } } },
          })
        : Promise.resolve([]),
      scope === "all" || scope === "pincodes" || scope === "rates"
        ? prisma.indiaPincode.findMany({
            where: scope === "rates" ? whereRatesOnly : undefined,
            orderBy: { code: "asc" },
            take: scope === "all" ? 25000 : 5000,
            include: {
              primaryState: { select: { name: true } },
              primaryDistrict: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
    ]);

    for (const s of states) {
      lines.push(
        [
          "state",
          csvEscape(s.name),
          "",
          "",
          s.isActive ? "true" : "false",
          s.serviceable === null ? "inherit" : s.serviceable ? "true" : "false",
          s.shippingCharge ?? "",
          s.freeShippingMinOrder ?? "",
        ].join(",")
      );
    }

    for (const d of districts) {
      lines.push(
        [
          "district",
          csvEscape(d.state.name),
          csvEscape(d.name),
          "",
          d.isActive ? "true" : "false",
          d.serviceable === null ? "inherit" : d.serviceable ? "true" : "false",
          d.shippingCharge ?? "",
          d.freeShippingMinOrder ?? "",
        ].join(",")
      );
    }

    for (const p of pincodes) {
      lines.push(
        [
          "pincode",
          csvEscape(p.primaryState.name),
          csvEscape(p.primaryDistrict.name),
          csvEscape(p.code),
          p.isActive ? "true" : "false",
          p.serviceable === null ? "inherit" : p.serviceable ? "true" : "false",
          p.shippingCharge ?? "",
          p.freeShippingMinOrder ?? "",
        ].join(",")
      );
    }

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="district19-shipping-${scope}.csv"`,
      },
    });
  } catch (err) {
    console.error("[api/admin/shipping/locations/csv] GET error:", err);
    return NextResponse.json(
      { success: false, message: "Failed exporting shipping CSV." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(req: Request) {
  const csrf = validateCsrf(req);
  if (!csrf.isValid && csrf.errorResponse) return csrf.errorResponse;

  const auth = await requireAdminOnly(req);
  if (auth.errorResponse) return auth.errorResponse;

  let csvText = "";
  let dryRun = false;

  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    dryRun = String(form?.get("dryRun") || "") === "true";
    if (file && typeof (file as File).text === "function") {
      csvText = await (file as File).text();
    }
  } else {
    const body = await req.json().catch(() => null);
    csvText = typeof body?.csvText === "string" ? body.csvText : "";
    dryRun = Boolean(body?.dryRun);
  }

  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return NextResponse.json(
      {
        success: false,
        message: "CSV must include a header row and at least one data row.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const header = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const idxType = header.indexOf("type");
  const idxState = header.indexOf("state");
  const idxDistrict = header.indexOf("district");
  const idxPincode = header.indexOf("pincode");
  const idxActive = header.indexOf("isactive");
  const idxServiceable = header.indexOf("serviceable");
  const idxCharge = header.indexOf("shippingcharge");
  const idxFreeMin = header.indexOf("freeshippingminorder");

  if (idxType < 0) {
    return NextResponse.json(
      {
        success: false,
        message:
          "CSV header must include 'type' (state | district | pincode) and matching target columns.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const states = await prisma.indiaState.findMany({
    select: { id: true, name: true, slug: true },
  });
  const stateBySlug = new Map(states.map((s) => [s.slug, s]));

  const errors: Array<{ row: number; message: string; raw: string }> = [];
  const validOps: Array<{
    row: number;
    type: "state" | "district" | "pincode";
    stateId?: string;
    stateName: string;
    districtName: string;
    pincode: string;
    isActive: boolean;
    serviceable: boolean | null;
    shippingCharge: number | null;
    freeShippingMinOrder: number | null;
  }> = [];

  for (let i = 1; i < lines.length; i++) {
    const rawLine = lines[i];
    const cols = parseCsvLine(rawLine);
    const typeRaw = (cols[idxType] || "").trim().toLowerCase();
    const stateName = idxState >= 0 ? (cols[idxState] || "").trim() : "";
    const districtName = idxDistrict >= 0 ? (cols[idxDistrict] || "").trim() : "";
    const pincode = idxPincode >= 0 ? (cols[idxPincode] || "").trim() : "";

    if (typeRaw !== "state" && typeRaw !== "district" && typeRaw !== "pincode") {
      errors.push({
        row: i + 1,
        message: `Unsupported type "${typeRaw}". Must be state, district, or pincode.`,
        raw: rawLine,
      });
      continue;
    }

    const activeParsed = idxActive >= 0 ? parseOptionalBoolean(cols[idxActive] || "") : true;
    if (activeParsed === "INVALID") {
      errors.push({
        row: i + 1,
        message: `Invalid isActive value "${cols[idxActive]}". Use true or false.`,
        raw: rawLine,
      });
      continue;
    }
    const isActive = activeParsed === null ? true : activeParsed;

    const servParsed =
      idxServiceable >= 0 ? parseOptionalBoolean(cols[idxServiceable] || "") : null;
    if (servParsed === "INVALID") {
      errors.push({
        row: i + 1,
        message: `Invalid serviceable value "${cols[idxServiceable]}". Use true, false, or inherit.`,
        raw: rawLine,
      });
      continue;
    }

    const chargeParsed =
      idxCharge >= 0 ? parseOptionalCharge(cols[idxCharge] || "") : null;
    if (chargeParsed === "INVALID") {
      errors.push({
        row: i + 1,
        message: `Invalid shippingCharge "${cols[idxCharge]}". Must be a non-negative number or blank.`,
        raw: rawLine,
      });
      continue;
    }

    const freeMinParsed =
      idxFreeMin >= 0 ? parseOptionalCharge(cols[idxFreeMin] || "") : null;
    if (freeMinParsed === "INVALID") {
      errors.push({
        row: i + 1,
        message: `Invalid freeShippingMinOrder "${cols[idxFreeMin]}". Must be a non-negative number or blank.`,
        raw: rawLine,
      });
      continue;
    }

    if (typeRaw === "state") {
      if (!stateName) {
        errors.push({ row: i + 1, message: "State name is required.", raw: rawLine });
        continue;
      }
      const matchedState = stateBySlug.get(normalizeGeoSlug(stateName));
      if (!matchedState) {
        errors.push({
          row: i + 1,
          message: `State "${stateName}" not found.`,
          raw: rawLine,
        });
        continue;
      }
      validOps.push({
        row: i + 1,
        type: "state",
        stateId: matchedState.id,
        stateName: matchedState.name,
        districtName: "",
        pincode: "",
        isActive,
        serviceable: servParsed,
        shippingCharge: chargeParsed,
        freeShippingMinOrder: freeMinParsed,
      });
    } else if (typeRaw === "district") {
      if (!stateName || !districtName) {
        errors.push({
          row: i + 1,
          message: "Both state and district names are required for district rows.",
          raw: rawLine,
        });
        continue;
      }
      const matchedState = stateBySlug.get(normalizeGeoSlug(stateName));
      if (!matchedState) {
        errors.push({
          row: i + 1,
          message: `State "${stateName}" not found.`,
          raw: rawLine,
        });
        continue;
      }
      validOps.push({
        row: i + 1,
        type: "district",
        stateId: matchedState.id,
        stateName: matchedState.name,
        districtName,
        pincode: "",
        isActive,
        serviceable: servParsed,
        shippingCharge: chargeParsed,
        freeShippingMinOrder: freeMinParsed,
      });
    } else {
      if (!isValidIndianPincodeFormat(pincode)) {
        errors.push({
          row: i + 1,
          message: `Invalid 6-digit PIN code "${pincode}".`,
          raw: rawLine,
        });
        continue;
      }
      validOps.push({
        row: i + 1,
        type: "pincode",
        stateName,
        districtName,
        pincode,
        isActive,
        serviceable: servParsed,
        shippingCharge: chargeParsed,
        freeShippingMinOrder: freeMinParsed,
      });
    }
  }

  let appliedCount = 0;
  if (!dryRun && validOps.length > 0) {
    for (const op of validOps) {
      if (op.type === "state" && op.stateId) {
        await prisma.indiaState.update({
          where: { id: op.stateId },
          data: {
            isActive: op.isActive,
            serviceable: op.serviceable,
            shippingCharge: op.shippingCharge,
            freeShippingMinOrder: op.freeShippingMinOrder,
          },
        });
        appliedCount++;
      } else if (op.type === "district" && op.stateId) {
        const dist = await prisma.indiaDistrict.findUnique({
          where: {
            stateId_slug: {
              stateId: op.stateId,
              slug: normalizeCitySlug(op.districtName),
            },
          },
        });
        if (!dist) {
          errors.push({
            row: op.row,
            message: `District "${op.districtName}" not found under ${op.stateName}.`,
            raw: `district,${op.stateName},${op.districtName}`,
          });
          continue;
        }
        await prisma.indiaDistrict.update({
          where: { id: dist.id },
          data: {
            isActive: op.isActive,
            serviceable: op.serviceable,
            shippingCharge: op.shippingCharge,
            freeShippingMinOrder: op.freeShippingMinOrder,
          },
        });
        appliedCount++;
      } else if (op.type === "pincode") {
        const existingPin = await prisma.indiaPincode.findUnique({
          where: { code: op.pincode },
        });
        if (!existingPin) {
          errors.push({
            row: op.row,
            message: `PIN code "${op.pincode}" does not exist in location master.`,
            raw: `pincode,${op.stateName},${op.districtName},${op.pincode}`,
          });
          continue;
        }
        await prisma.indiaPincode.update({
          where: { id: existingPin.id },
          data: {
            isActive: op.isActive,
            serviceable: op.serviceable,
            shippingCharge: op.shippingCharge,
            freeShippingMinOrder: op.freeShippingMinOrder,
          },
        });
        appliedCount++;
      }
    }

    await invalidateShippingLocationCaches();

    await createAuditLog({
      adminActorId: auth.user.adminUserId,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "UPDATE",
      entity: "StoreSetting",
      afterState: { csvImport: true, appliedCount, errorCount: errors.length },
      userAgent: req.headers.get("user-agent") || undefined,
    }).catch(() => {});
  }

  return NextResponse.json(
    {
      success: errors.length === 0 || appliedCount > 0,
      dryRun,
      totalRows: lines.length - 1,
      validRows: validOps.length,
      appliedCount,
      errors,
    },
    {
      status: appliedCount === 0 && errors.length > 0 && !dryRun ? 400 : 200,
      headers: NO_STORE_HEADERS,
    }
  );
}
