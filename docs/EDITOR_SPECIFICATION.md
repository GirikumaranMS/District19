# District19 Fabric.js Design Studio Specification

## 1. Resolution-Independent Coordinate System
- Canonical stage dimensions: `600 × 720` virtual units (`CANVAS_STAGE_WIDTH`, `CANVAS_STAGE_HEIGHT`).
- Printable zones (`client/src/editor/utils/print-area.ts`):
  - `front`: `28 × 36 cm` (`rect: { left: 192, top: 175, width: 216, height: 278 }`, included in base)
  - `back`: `30 × 40 cm` (`rect: { left: 185, top: 162, width: 230, height: 306 }`, `+₹250`)
  - `left_sleeve`: `9 × 12 cm` (`rect: { left: 232, top: 240, width: 136, height: 180 }`, `+₹150`)
  - `right_sleeve`: `9 × 12 cm` (`rect: { left: 232, top: 240, width: 136, height: 180 }`, `+₹150`)
- Viewport zoom scales only via CSS transform on the stage container, keeping all saved Fabric object coordinates identical across mobile, laptop, and high-DPI desktops.

## 2. Printable Boundary & DPI Enforcement
- `clampObjectToPrintArea()` constrains movement and scaling inside the active surface rectangle.
- `computeImageDpiWarning()` translates rendered stage dimensions to physical print inches and raises `warning` (`< 200 DPI`) or `critical` (`< 120 DPI`) notices before order submission.

## 3. Lightweight Undo / Redo History
- Each print surface maintains independent `past` and `future` stacks (up to 30 snapshots).
- Before pushing snapshots to Zustand, `stripHeavySrcFromSnapshot()` extracts inline base64 or long asset strings into a shared `assetDataCache` keyed by `d19AssetId` and replaces `src` with `__ref:<assetId>`. `hydrateSnapshotSrc()` restores the payload on undo/redo.

## 4. Upload Security & SVG Sanitization
- Endpoint: `POST /api/v1/designs/upload` (10 MB max via `multer.memoryStorage()`).
- Raster files (`PNG`, `JPG`) are verified by magic-byte decoding via `sharp` (`validateRasterArtwork`), rejecting spoofed extensions or oversized pixel dimensions (`> 10000px`).
- Vector files (`SVG`) are sanitized (`sanitizeSvg`) to strip `<script>`, `<foreignObject>`, `<iframe>`, `<object>`, `<embed>`, XML `<!ENTITY>` declarations, inline `on*` event attributes, and `javascript:`/`vbscript:`/`data:text/html` URIs before storing in private `customer-uploads`.

## 5. Production Print Export vs Customer Mockup Preview
- Customer mockup previews combine garment silhouettes visually and are stored separately as `preview_url`.
- When saving for production (`POST /api/v1/designs/:designId/export`), `exportSurfacePrintPng()` instantiates an offscreen Fabric `StaticCanvas` containing **only** printable artwork objects, shifts coordinates to the print zone origin, and exports a high-resolution transparent PNG (`1200px+`) to the private `production-exports` bucket.
