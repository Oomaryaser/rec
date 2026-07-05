import { promises as fs } from "fs";
import path from "path";

export interface RecordingMeta {
  id: string;
  name: string;
  filename: string;
  mimeType: string;
  size: number;
  duration: number;
  createdAt: string;
}

const RECORDINGS_DIR = path.join(process.cwd(), "data", "recordings");
const META_FILE = path.join(RECORDINGS_DIR, "meta.json");

async function ensureDir() {
  await fs.mkdir(RECORDINGS_DIR, { recursive: true });
}

async function readMeta(): Promise<RecordingMeta[]> {
  await ensureDir();
  try {
    const raw = await fs.readFile(META_FILE, "utf-8");
    return JSON.parse(raw) as RecordingMeta[];
  } catch {
    return [];
  }
}

async function writeMeta(recordings: RecordingMeta[]) {
  await ensureDir();
  await fs.writeFile(META_FILE, JSON.stringify(recordings, null, 2));
}

export async function listRecordings(): Promise<RecordingMeta[]> {
  const recordings = await readMeta();
  return recordings.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getRecording(id: string): Promise<RecordingMeta | null> {
  const recordings = await readMeta();
  return recordings.find((r) => r.id === id) ?? null;
}

export async function saveRecording(
  buffer: Buffer,
  meta: Omit<RecordingMeta, "id" | "createdAt">
): Promise<RecordingMeta> {
  await ensureDir();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const filename = `${id}-${meta.filename}`;

  await fs.writeFile(path.join(RECORDINGS_DIR, filename), buffer);

  const recording: RecordingMeta = {
    id,
    name: meta.name,
    filename,
    mimeType: meta.mimeType,
    size: meta.size,
    duration: meta.duration,
    createdAt,
  };

  const recordings = await readMeta();
  recordings.push(recording);
  await writeMeta(recordings);

  return recording;
}

export async function deleteRecording(id: string): Promise<boolean> {
  const recordings = await readMeta();
  const index = recordings.findIndex((r) => r.id === id);
  if (index === -1) return false;

  const [removed] = recordings.splice(index, 1);
  await writeMeta(recordings);

  try {
    await fs.unlink(path.join(RECORDINGS_DIR, removed.filename));
  } catch {
    // file may already be gone
  }

  return true;
}

export function getRecordingPath(filename: string): string {
  return path.join(RECORDINGS_DIR, filename);
}
