import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const ALLOWED_TYPES: Record<string, { ext: string; magic: number[] }> = {
  "image/jpeg": { ext: "jpg", magic: [0xff, 0xd8, 0xff] },
  "image/png": { ext: "png", magic: [0x89, 0x50, 0x4e, 0x47] },
  "image/webp": { ext: "webp", magic: [0x52, 0x49, 0x46, 0x46] },
  "image/gif": { ext: "gif", magic: [0x47, 0x49, 0x46, 0x38] },
};

const MAX_BYTES = Number(process.env.MAX_UPLOAD_BYTES || 8 * 1024 * 1024);

function hasMagicBytes(buf: Buffer, mime: string): boolean {
  const entry = ALLOWED_TYPES[mime];
  if (!entry) return false;
  if (buf.length < entry.magic.length) return false;
  for (let i = 0; i < entry.magic.length; i++) {
    if (buf[i] !== entry.magic[i]) return false;
  }
  if (mime === "image/webp") {
    return buf.length >= 12 && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return true;
}

export async function saveUploadedImage(file: File): Promise<{ url?: string; error?: string }> {
  const mime = String(file.type || "").toLowerCase();
  const typeConfig = ALLOWED_TYPES[mime];
  if (!typeConfig) {
    return { error: "Unsupported image type. Use JPG, PNG, WEBP, or GIF." };
  }

  if (file.size <= 0 || file.size > MAX_BYTES) {
    return {
      error: `Image must be between 1 byte and ${Math.round(MAX_BYTES / (1024 * 1024))}MB.`,
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (!hasMagicBytes(buffer, mime)) {
    return { error: "Uploaded file content does not match a valid image header." };
  }

  const safeName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${typeConfig.ext}`;

  // Optional S3-compatible endpoint/bucket hook when configured in environment
  const s3PublicBase = (process.env.S3_PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
  const s3Bucket = (process.env.S3_BUCKET || "").trim();
  const s3Endpoint = (process.env.S3_ENDPOINT || "").trim().replace(/\/+$/, "");
  if (s3Bucket && s3Endpoint && s3PublicBase) {
    const objectKey = `dailybanter/${safeName}`;
    const putUrl = `${s3Endpoint}/${encodeURIComponent(s3Bucket)}/${objectKey}`;
    const headers: Record<string, string> = {
      "Content-Type": mime,
    };
    if (process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) {
      const sigPayload = `${mime}:${objectKey}:${buffer.byteLength}`;
      headers["x-amz-content-sha256"] = crypto
        .createHash("sha256")
        .update(buffer)
        .digest("hex");
      headers["x-db-upload-token"] = crypto
        .createHmac("sha256", process.env.S3_SECRET_ACCESS_KEY)
        .update(sigPayload)
        .digest("hex");
    }
    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers,
      body: buffer,
    });
    if (!putRes.ok) {
      return { error: "Failed to upload image to object storage." };
    }
    return { url: `${s3PublicBase}/${objectKey}` };
  }

  const defaultDir =
    process.env.VERCEL || process.env.RENDER
      ? path.join("/tmp", "dailybanter-uploads")
      : path.join(process.cwd(), "public", "uploads");
  const uploadDir = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : defaultDir;

  await fs.mkdir(uploadDir, { recursive: true });
  const targetPath = path.join(uploadDir, safeName);
  await fs.writeFile(targetPath, buffer);

  const publicPrefix = (process.env.UPLOAD_PUBLIC_PATH || "/uploads").replace(/\/+$/, "");
  return { url: `${publicPrefix}/${safeName}` };
}