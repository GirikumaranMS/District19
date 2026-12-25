/**
 * Compressed Blob store + small LRU (default max 10) of decoded ImageBitmaps
 * for 360° turntable frames, ensuring memory stays bounded during 120-frame spins.
 */

export interface DecodedFrameEntry {
  bitmap: ImageBitmap | HTMLImageElement;
  dispose: () => void;
}

export class FrameBitmapLru {
  private readonly maxEntries: number;
  private readonly map = new Map<number, DecodedFrameEntry>();

  constructor(maxEntries: number = 10) {
    this.maxEntries = Math.max(2, maxEntries);
  }

  get size(): number {
    return this.map.size;
  }

  has(idx: number): boolean {
    return this.map.has(idx);
  }

  get(idx: number): ImageBitmap | HTMLImageElement | null {
    const entry = this.map.get(idx);
    if (!entry) return null;
    // Touch to MRU
    this.map.delete(idx);
    this.map.set(idx, entry);
    return entry.bitmap;
  }

  set(idx: number, entry: DecodedFrameEntry): void {
    if (this.map.has(idx)) {
      const old = this.map.get(idx)!;
      this.map.delete(idx);
      if (old.bitmap !== entry.bitmap) {
        old.dispose();
      }
    }
    this.map.set(idx, entry);

    while (this.map.size > this.maxEntries) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      const victim = this.map.get(oldestKey)!;
      this.map.delete(oldestKey);
      victim.dispose();
    }
  }

  keys(): number[] {
    return Array.from(this.map.keys());
  }

  /** Finds nearest cached decoded index to `targetIdx` across [0, count). */
  nearest(targetIdx: number, count: number): { index: number; bitmap: ImageBitmap | HTMLImageElement } | null {
    const hit = this.get(targetIdx);
    if (hit) return { index: targetIdx, bitmap: hit };
    for (let d = 1; d <= count / 2; d++) {
      const right = (targetIdx + d) % count;
      const rHit = this.map.get(right);
      if (rHit) return { index: right, bitmap: rHit.bitmap };
      const left = ((targetIdx - d) % count + count) % count;
      const lHit = this.map.get(left);
      if (lHit) return { index: left, bitmap: lHit.bitmap };
    }
    const first = this.map.entries().next().value;
    return first ? { index: first[0], bitmap: first[1].bitmap } : null;
  }

  clear(): void {
    for (const entry of Array.from(this.map.values())) {
      entry.dispose();
    }
    this.map.clear();
  }
}

export async function decodeBlobToFrameEntry(blob: Blob): Promise<DecodedFrameEntry> {
  if (typeof createImageBitmap === "function") {
    try {
      const bm = await createImageBitmap(blob, { imageOrientation: "none" });
      return {
        bitmap: bm,
        dispose: () => {
          try {
            bm.close();
          } catch {}
        },
      };
    } catch {
      /* Fall back cleanly to HTMLImageElement object URL decode below */
    }
  }

  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.decoding = "async";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = url;
  });
  URL.revokeObjectURL(url);
  return {
    bitmap: img,
    dispose: () => {
      img.src = "";
    },
  };
}
