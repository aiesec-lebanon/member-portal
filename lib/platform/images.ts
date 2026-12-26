import "server-only";

import sharp from "sharp";

import { IMAGE_MAX_BYTES, IMAGE_MAX_SIDE } from "@/lib/platform/bugs";

const READABLE = new Set(["png", "jpeg", "webp", "gif"]);

export type PreparedImage = { bytes: Uint8Array<ArrayBuffer>; width: number; height: number };

// Re-encoding drops location and anything else hidden in the file, and anything that isn't a picture fails here.
export async function prepareImage(file: File): Promise<PreparedImage | "too_big" | "unreadable"> {
  if (file.size > IMAGE_MAX_BYTES) return "too_big";
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000, animated: false });
    const { format } = await input.metadata();
    if (!format || !READABLE.has(format)) return "unreadable";
    const { data, info } = await input
      .rotate()
      .resize({ width: IMAGE_MAX_SIDE, height: IMAGE_MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: new Uint8Array(data), width: info.width, height: info.height };
  } catch {
    return "unreadable";
  }
}
