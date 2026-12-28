import {
  buildCustomerAssetPath,
  buildProductionExportPath,
  type StorageProvider,
} from "../../integrations/storage/storage.service.js";
import { AppError } from "../../utils/api-response.js";
import { sanitizeSvg, validateRasterArtwork } from "../../utils/svg-sanitizer.js";
import type { UserRole } from "../auth/auth.types.js";
import type { DesignRepository } from "./designs.repository.js";
import type {
  CreateDesignInput,
  ExportProductionInput,
  SaveDesignVersionInput,
  UpdateDesignInput,
} from "./designs.schema.js";
import type {
  DesignPrintExport,
  DesignRecord,
  DesignVersionRecord,
  UploadedDesignAsset,
} from "./designs.types.js";

export interface DesignActor {
  id: string;
  role: UserRole;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/svg+xml",
]);

export class DesignService {
  constructor(
    private readonly repo: DesignRepository,
    private readonly storage: StorageProvider
  ) {}

  private assertReadable(design: DesignRecord, actor: DesignActor) {
    const isStaff = actor.role === "admin" || actor.role === "production_staff";
    if (design.userId !== actor.id && !isStaff) {
      throw new AppError(403, "FORBIDDEN", "You do not have access to this design.");
    }
  }

  private assertWritable(design: DesignRecord, actor: DesignActor) {
    if (design.userId !== actor.id && actor.role !== "admin") {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to modify this design.");
    }
  }

  private async maybeUploadPreview(
    userId: string,
    previewDataUrl?: string,
    previewUrl?: string
  ): Promise<string | null> {
    if (previewDataUrl) {
      const match = previewDataUrl.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        throw new AppError(400, "INVALID_PREVIEW", "Preview image must be a valid PNG or JPEG data URL.");
      }
      const ext = match[1] === "jpeg" ? "jpg" : "png";
      const contentType = match[1] === "jpeg" ? "image/jpeg" : "image/png";
      const buffer = Buffer.from(match[2], "base64");
      await validateRasterArtwork(buffer, contentType);
      const path = buildCustomerAssetPath(userId, `preview.${ext}`);
      const stored = await this.storage.uploadBuffer({
        bucket: "customer-uploads",
        path,
        buffer,
        contentType,
      });
      return stored.signedUrl;
    }
    return previewUrl ?? null;
  }

  async uploadArtwork(
    actor: DesignActor,
    file: { originalname: string; mimetype: string; size: number; buffer: Buffer } | undefined
  ): Promise<UploadedDesignAsset> {
    if (!file) {
      throw new AppError(400, "MISSING_FILE", "Please attach an artwork file (PNG, JPG, or SVG).");
    }
    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      throw new AppError(400, "FILE_TOO_LARGE", "Artwork file must be under 10 MB.");
    }

    const declaredMime = file.mimetype.toLowerCase();
    const isSvg = declaredMime === "image/svg+xml" || file.originalname.toLowerCase().endsWith(".svg");
    if (!ALLOWED_MIME_TYPES.has(declaredMime) && !isSvg) {
      throw new AppError(
        400,
        "UNSUPPORTED_FILE_TYPE",
        "Only PNG, JPG, and sanitized SVG files are supported."
      );
    }

    if (isSvg) {
      const sanitized = sanitizeSvg(file.buffer);
      const cleanBuffer = Buffer.from(sanitized.cleanSvg, "utf8");
      const path = buildCustomerAssetPath(actor.id, "svg");
      const stored = await this.storage.uploadBuffer({
        bucket: "customer-uploads",
        path,
        buffer: cleanBuffer,
        contentType: "image/svg+xml",
      });

      return {
        bucket: stored.bucket,
        path: stored.path,
        signedUrl: stored.signedUrl,
        mimeType: "image/svg+xml",
        byteSize: stored.byteSize,
        width: sanitized.width,
        height: sanitized.height,
        hasAlpha: true,
        originalName: file.originalname,
      };
    }

    const raster = await validateRasterArtwork(file.buffer, declaredMime);
    const ext = raster.format === "jpeg" ? "jpg" : "png";
    const contentType = raster.format === "jpeg" ? "image/jpeg" : "image/png";
    const path = buildCustomerAssetPath(actor.id, ext);
    const stored = await this.storage.uploadBuffer({
      bucket: "customer-uploads",
      path,
      buffer: file.buffer,
      contentType,
    });

    return {
      bucket: stored.bucket,
      path: stored.path,
      signedUrl: stored.signedUrl,
      mimeType: contentType,
      byteSize: stored.byteSize,
      width: raster.width,
      height: raster.height,
      hasAlpha: raster.hasAlpha,
      originalName: file.originalname,
    };
  }

  async listDesigns(actor: DesignActor): Promise<DesignRecord[]> {
    return this.repo.listByUser(actor.id);
  }

  async getDesign(
    designId: string,
    actor: DesignActor
  ): Promise<{ design: DesignRecord; versions: DesignVersionRecord[] }> {
    const design = await this.repo.findById(designId);
    if (!design) {
      throw new AppError(404, "DESIGN_NOT_FOUND", "Design not found.");
    }
    this.assertReadable(design, actor);
    const versions = await this.repo.listVersions(designId);
    return { design, versions };
  }

  async createDesign(
    actor: DesignActor,
    input: CreateDesignInput
  ): Promise<{ design: DesignRecord; version: DesignVersionRecord }> {
    const previewUrl = await this.maybeUploadPreview(
      actor.id,
      input.previewDataUrl,
      input.previewUrl
    );

    const design = await this.repo.createDesign({
      userId: actor.id,
      productId: input.productId,
      title: input.title,
      garmentColor: input.garmentColor,
      garmentSize: input.garmentSize,
      previewUrl,
    });

    const version = await this.repo.createVersion({
      designId: design.id,
      schemaVersion: 1,
      canvasJson: input.canvasJson,
      viewConfigs: input.viewConfigs,
      assetRefs: input.assetRefs,
      dpiWarnings: input.dpiWarnings,
      previewUrl,
      createdBy: actor.id,
    });

    const updated = await this.repo.updateDesign(design.id, {
      currentVersionId: version.id,
      previewUrl,
    });

    return {
      design: { ...updated, currentVersion: version },
      version,
    };
  }

  async updateDesign(designId: string, actor: DesignActor, input: UpdateDesignInput) {
    const existing = await this.repo.findById(designId);
    if (!existing) {
      throw new AppError(404, "DESIGN_NOT_FOUND", "Design not found.");
    }
    this.assertWritable(existing, actor);
    return this.repo.updateDesign(designId, input);
  }

  async deleteDesign(designId: string, actor: DesignActor) {
    const existing = await this.repo.findById(designId);
    if (!existing) {
      throw new AppError(404, "DESIGN_NOT_FOUND", "Design not found.");
    }
    this.assertWritable(existing, actor);
    await this.repo.deleteDesign(designId);
    return { deleted: true, id: designId };
  }

  async saveVersion(
    designId: string,
    actor: DesignActor,
    input: SaveDesignVersionInput
  ): Promise<{ design: DesignRecord; version: DesignVersionRecord }> {
    const existing = await this.repo.findById(designId);
    if (!existing) {
      throw new AppError(404, "DESIGN_NOT_FOUND", "Design not found.");
    }
    this.assertWritable(existing, actor);

    const previewUrl =
      (await this.maybeUploadPreview(actor.id, input.previewDataUrl, input.previewUrl)) ??
      existing.previewUrl;

    const version = await this.repo.createVersion({
      designId,
      schemaVersion: input.schemaVersion,
      canvasJson: input.canvasJson,
      viewConfigs: input.viewConfigs,
      assetRefs: input.assetRefs,
      dpiWarnings: input.dpiWarnings,
      previewUrl,
      createdBy: actor.id,
    });

    const updated = await this.repo.updateDesign(designId, {
      currentVersionId: version.id,
      previewUrl,
    });

    return {
      design: { ...updated, currentVersion: version },
      version,
    };
  }

  async exportProductionFiles(
    designId: string,
    actor: DesignActor,
    input: ExportProductionInput
  ): Promise<{ version: DesignVersionRecord; exports: Record<string, DesignPrintExport> }> {
    const design = await this.repo.findById(designId);
    if (!design) {
      throw new AppError(404, "DESIGN_NOT_FOUND", "Design not found.");
    }
    this.assertReadable(design, actor);

    const targetVersionId = input.versionId ?? design.currentVersionId;
    if (!targetVersionId) {
      throw new AppError(400, "NO_DESIGN_VERSION", "Save a design version before exporting production artwork.");
    }

    const version = await this.repo.findVersionById(designId, targetVersionId);
    if (!version) {
      throw new AppError(404, "DESIGN_VERSION_NOT_FOUND", "Requested design version was not found.");
    }

    const printExports: Record<string, DesignPrintExport> = {};

    for (const item of input.surfaces) {
      const base64 = item.pngDataUrl.replace(/^data:image\/png;base64,/, "");
      const buffer = Buffer.from(base64, "base64");
      const meta = await validateRasterArtwork(buffer, "image/png");

      if (meta.width < 200 || meta.height < 200) {
        throw new AppError(
          422,
          "PRINT_RESOLUTION_TOO_LOW",
          `Production export for ${item.surface} (${meta.width}x${meta.height}px) is below minimum print threshold (200x200px).`
        );
      }

      const path = buildProductionExportPath(
        design.userId,
        design.id,
        version.versionNumber,
        item.surface
      );
      const stored = await this.storage.uploadBuffer({
        bucket: "production-exports",
        path,
        buffer,
        contentType: "image/png",
      });

      printExports[item.surface] = {
        surface: item.surface,
        bucket: stored.bucket,
        path: stored.path,
        signedUrl: stored.signedUrl,
        widthPx: meta.width,
        heightPx: meta.height,
        widthCm: item.widthCm,
        heightCm: item.heightCm,
        dpi: item.dpi,
        hasTransparency: meta.hasAlpha,
        exportedAt: new Date().toISOString(),
      };
    }

    const hasCriticalWarnings = version.dpiWarnings.some((w) => w.severity === "critical");
    const updatedVersion = await this.repo.updateVersionExports(
      version.id,
      printExports,
      !hasCriticalWarnings
    );

    return {
      version: updatedVersion,
      exports: printExports,
    };
  }
}
