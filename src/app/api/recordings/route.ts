import { NextRequest, NextResponse } from "next/server";
import { listRecordings, saveRecording } from "@/lib/recordings";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET() {
  const recordings = await listRecordings();
  return NextResponse.json(recordings);
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("audio") as File | null;
    const name = (formData.get("name") as string) || "تسجيل جديد";
    const duration = parseFloat((formData.get("duration") as string) || "0");
    const mimeType = (formData.get("mimeType") as string) || "audio/webm";

    if (!file) {
      return NextResponse.json({ error: "لم يتم إرسال ملف صوتي" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const recording = await saveRecording(buffer, {
      name,
      filename: file.name,
      mimeType,
      size: buffer.length,
      duration,
    });

    return NextResponse.json(recording, { status: 201 });
  } catch (err) {
    console.error("Save recording error:", err);
    return NextResponse.json({ error: "فشل حفظ التسجيل" }, { status: 500 });
  }
}
