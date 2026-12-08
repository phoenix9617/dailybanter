import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { saveUploadedImage } from "@/lib/storage";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Log in to upload images." }, { status: 401 });
    }

    const rl = checkRateLimit(`upload:${user.id}`, 20, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Upload limit reached - try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }

    const result = await saveUploadedImage(file);
    if (result.error || !result.url) {
      return NextResponse.json(
        { error: result.error || "Failed to store image." },
        { status: 400 }
      );
    }

    return NextResponse.json({ imageUrl: result.url });
  } catch (err) {
    console.error("POST /api/upload error:", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}