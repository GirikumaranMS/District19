import { randomUUID } from "node:crypto";
import sharp from "sharp";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { StorageBucket, StorageProvider, StoredFileResult } from "../src/integrations/storage/storage.service.js";
import type { AuthRepository } from "../src/modules/auth/auth.repository.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import type { AddressRecord, ProfileRecord } from "../src/modules/auth/auth.types.js";
import type { DesignRepository } from "../src/modules/designs/designs.repository.js";
import { DesignService } from "../src/modules/designs/designs.service.js";
import type {
  DesignAssetRef,
  DesignDpiWarning,
  DesignPrintExport,
  DesignRecord,
  DesignVersionRecord,
} from "../src/modules/designs/designs.types.js";
import { sanitizeSvg } from "../src/utils/svg-sanitizer.js";

function createTestAuthService() {
  const now = new Date().toISOString();
  const users = new Map<string, { profile: ProfileRecord; token: string }>([
    [
      "token-alice",
      {
        token: "token-alice",
        profile: {
          id: "11111111-1111-4111-8111-111111111111",
          email: "alice@district19.in",
          fullName: "Alice",
          phone: null,
          role: "customer",
          avatarUrl: null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    ],
    [
      "token-bob",
      {
        token: "token-bob",
        profile: {
          id: "22222222-2222-4222-8222-222222222222",
          email: "bob@district19.in",
          fullName: "Bob",
          phone: null,
          role: "customer",
          avatarUrl: null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    ],
    [
      "token-staff",
      {
        token: "token-staff",
        profile: {
          id: "33333333-3333-4333-8333-333333333333",
          email: "staff@district19.in",
          fullName: "Print Tech",
          phone: null,
          role: "production_staff",
          avatarUrl: null,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        },
      },
    ],
  ]);

  const repo: AuthRepository = {
    async verifyToken(accessToken: string) {
      const entry = users.get(accessToken);
      if (!entry) return null;
      return { userId: entry.profile.id, email: entry.profile.email };
    },
    async signUpCustomer() {
      throw new Error("unused");
    },
    async signIn() {
      throw new Error("unused");
    },
    async signOut() {},
    async sendPasswordReset() {},
    async findProfileById(userId) {
      for (const entry of users.values()) {
        if (entry.profile.id === userId) return entry.profile;
      }
      return null;
    },
    async updateProfile() {
      throw new Error("unused");
    },
    async setUserRole() {
      throw new Error("unused");
    },
    async listAddresses(): Promise<AddressRecord[]> {
      return [];
    },
    async createAddress() {
      throw new Error("unused");
    },
    async updateAddress() {
      throw new Error("unused");
    },
    async deleteAddress() {},
  };

  return new AuthService(repo);
}

class MemoryStorageProvider implements StorageProvider {
  public readonly objects = new Map<string, { bucket: StorageBucket; buffer: Buffer; contentType: string }>();

  async uploadBuffer(params: {
    bucket: StorageBucket;
    path: string;
    buffer: Buffer;
    contentType: string;
  }): Promise<StoredFileResult> {
    this.objects.set(`${params.bucket}/${params.path}`, {
      bucket: params.bucket,
      buffer: params.buffer,
      contentType: params.contentType,
    });
    return {
      bucket: params.bucket,
      path: params.path,
      signedUrl: `https://storage.local/${params.bucket}/${params.path}`,
      byteSize: params.buffer.byteLength,
      contentType: params.contentType,
    };
  }

  async getSignedUrl(bucket: StorageBucket, path: string): Promise<string> {
    return `https://storage.local/${bucket}/${path}`;
  }
}

class MemoryDesignRepository implements DesignRepository {
  private designs = new Map<string, DesignRecord>();
  private versions = new Map<string, DesignVersionRecord[]>();

  async listByUser(userId: string): Promise<DesignRecord[]> {
    return Array.from(this.designs.values()).filter((d) => d.userId === userId && !d.isArchived);
  }

  async findById(designId: string): Promise<DesignRecord | null> {
    const design = this.designs.get(designId);
    if (!design) return null;
    const vers = this.versions.get(designId) ?? [];
    const current = vers.find((v) => v.id === design.currentVersionId) ?? null;
    return { ...design, currentVersion: current };
  }

  async listVersions(designId: string): Promise<DesignVersionRecord[]> {
    return [...(this.versions.get(designId) ?? [])].sort(
      (a, b) => b.versionNumber - a.versionNumber
    );
  }

  async findVersionById(designId: string, versionId: string): Promise<DesignVersionRecord | null> {
    return (this.versions.get(designId) ?? []).find((v) => v.id === versionId) ?? null;
  }

  async createDesign(input: {
    userId: string;
    productId: string;
    title: string;
    garmentColor: string;
    garmentSize: string;
    previewUrl: string | null;
  }): Promise<DesignRecord> {
    const now = new Date().toISOString();
    const record: DesignRecord = {
      id: randomUUID(),
      userId: input.userId,
      productId: input.productId,
      title: input.title,
      garmentColor: input.garmentColor,
      garmentSize: input.garmentSize,
      currentVersionId: null,
      previewUrl: input.previewUrl,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
    this.designs.set(record.id, record);
    this.versions.set(record.id, []);
    return record;
  }

  async updateDesign(
    designId: string,
    patch: Partial<
      Pick<DesignRecord, "title" | "garmentColor" | "garmentSize" | "previewUrl" | "currentVersionId" | "isArchived">
    >
  ): Promise<DesignRecord> {
    const existing = this.designs.get(designId)!;
    const next = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.designs.set(designId, next);
    return next;
  }

  async deleteDesign(designId: string): Promise<void> {
    this.designs.delete(designId);
    this.versions.delete(designId);
  }

  async createVersion(input: {
    designId: string;
    schemaVersion: number;
    canvasJson: Record<string, unknown>;
    viewConfigs: Record<string, unknown>;
    assetRefs: DesignAssetRef[];
    dpiWarnings: DesignDpiWarning[];
    previewUrl: string | null;
    createdBy: string;
  }): Promise<DesignVersionRecord> {
    const existing = this.versions.get(input.designId) ?? [];
    const nextNumber = existing.length + 1;
    const ver: DesignVersionRecord = {
      id: randomUUID(),
      designId: input.designId,
      versionNumber: nextNumber,
      schemaVersion: input.schemaVersion,
      canvasJson: input.canvasJson,
      viewConfigs: input.viewConfigs,
      assetRefs: input.assetRefs,
      printExports: null,
      previewUrl: input.previewUrl,
      dpiWarnings: input.dpiWarnings,
      isValidated: false,
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
    };
    existing.push(ver);
    this.versions.set(input.designId, existing);
    return ver;
  }

  async updateVersionExports(
    versionId: string,
    printExports: Record<string, DesignPrintExport>,
    isValidated: boolean
  ): Promise<DesignVersionRecord> {
    for (const list of this.versions.values()) {
      const target = list.find((v) => v.id === versionId);
      if (target) {
        target.printExports = printExports;
        target.isValidated = isValidated;
        return target;
      }
    }
    throw new Error("Version not found");
  }
}

describe("SVG sanitization & Design Studio APIs", () => {
  it("strips scripts, event attributes, foreignObject and javascript URLs from SVG", () => {
    const dirty = `
      <svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" onload="alert(1)">
        <script>fetch('https://evil.test')</script>
        <foreignObject width="10" height="10"><div>xss</div></foreignObject>
        <a href="javascript:alert(2)"><rect width="100" height="100" fill="#FBBF24" onclick="hack()" /></a>
      </svg>
    `;
    const result = sanitizeSvg(dirty);
    expect(result.width).toBe(500);
    expect(result.height).toBe(500);
    expect(result.cleanSvg).not.toMatch(/<script/i);
    expect(result.cleanSvg).not.toMatch(/foreignObject/i);
    expect(result.cleanSvg).not.toMatch(/onload=/i);
    expect(result.cleanSvg).not.toMatch(/onclick=/i);
    expect(result.cleanSvg).not.toMatch(/javascript:/i);
    expect(result.cleanSvg).toContain("<rect");
  });

  it("uploads valid PNG artwork, isolates ownership, versions edits, and generates production exports", async () => {
    const storage = new MemoryStorageProvider();
    const designService = new DesignService(new MemoryDesignRepository(), storage);
    const app = createApp({
      authService: createTestAuthService(),
      designService,
    });

    // Rejects spoofed PNG magic bytes
    const badRes = await request(app)
      .post("/api/v1/designs/upload")
      .set("Authorization", "Bearer token-alice")
      .attach("file", Buffer.from("not-a-real-png"), {
        filename: "fake.png",
        contentType: "image/png",
      });
    expect(badRes.status).toBe(400);

    // Real valid 400x400 transparent PNG via sharp
    const pngBuffer = await sharp({
      create: { width: 400, height: 400, channels: 4, background: { r: 251, g: 191, b: 36, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const uploadRes = await request(app)
      .post("/api/v1/designs/upload")
      .set("Authorization", "Bearer token-alice")
      .attach("file", pngBuffer, { filename: "crest.png", contentType: "image/png" });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.data.asset.width).toBe(400);
    expect(uploadRes.body.data.asset.bucket).toBe("customer-uploads");

    const createRes = await request(app)
      .post("/api/v1/designs")
      .set("Authorization", "Bearer token-alice")
      .send({
        productId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        title: "District Boxy Graphic",
        garmentColor: "Obsidian Black",
        garmentSize: "L",
        canvasJson: { front: { objects: [{ type: "Textbox", text: "DISTRICT19" }] } },
        viewConfigs: { front: { enabled: true } },
      });
    expect(createRes.status).toBe(201);
    const designId = createRes.body.data.design.id;
    expect(createRes.body.data.version.versionNumber).toBe(1);

    // Other customer cannot read or mutate Alice's design
    const bobGet = await request(app)
      .get(`/api/v1/designs/${designId}`)
      .set("Authorization", "Bearer token-bob");
    expect(bobGet.status).toBe(403);

    // Production staff can read Alice's design
    const staffGet = await request(app)
      .get(`/api/v1/designs/${designId}`)
      .set("Authorization", "Bearer token-staff");
    expect(staffGet.status).toBe(200);

    // Save v2
    const v2Res = await request(app)
      .post(`/api/v1/designs/${designId}/versions`)
      .set("Authorization", "Bearer token-alice")
      .send({
        schemaVersion: 1,
        canvasJson: { front: { objects: [{ type: "Textbox", text: "D19 STUDIO" }] } },
      });
    expect(v2Res.status).toBe(201);
    expect(v2Res.body.data.version.versionNumber).toBe(2);

    // Export production print PNG (300px+) separate from customer preview
    const exportRes = await request(app)
      .post(`/api/v1/designs/${designId}/export`)
      .set("Authorization", "Bearer token-alice")
      .send({
        surfaces: [
          {
            surface: "front",
            pngDataUrl: `data:image/png;base64,${pngBuffer.toString("base64")}`,
            widthCm: 28,
            heightCm: 36,
            dpi: 300,
          },
        ],
      });
    expect(exportRes.status).toBe(200);
    expect(exportRes.body.data.version.isValidated).toBe(true);
    expect(exportRes.body.data.exports.front.bucket).toBe("production-exports");
  });
});
