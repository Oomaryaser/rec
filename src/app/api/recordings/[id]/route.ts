import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import {
  deleteRecording,
  getRecording,
  getRecordingPath,
} from "@/lib/recordings";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const recording = await getRecording(id);

  if (!recording) {
    return NextResponse.json({ error: "التسجيل غير موجود" }, { status: 404 });
  }

  try {
    const filePath = getRecordingPath(recording.filename);
    const buffer = await fs.readFile(filePath);

    const ext = recording.mimeType.includes("mpeg") || recording.mimeType.includes("mp3")
      ? "mp3"
      : recording.filename.split(".").pop() || "webm";

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": recording.mimeType,
        "Content-Length": String(recording.size),
        "Content-Disposition": `attachment; filename="${encodeURIComponent(recording.name)}.${ext}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return NextResponse.json({ error: "فشل قراءة الملف" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const deleted = await deleteRecording(id);

  if (!deleted) {
    return NextResponse.json({ error: "التسجيل غير موجود" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
