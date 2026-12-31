import type { QuickDraft, QuickSuggestion } from "@/lib/api";
import type { TransactionType } from "@/lib/types";

/** An editable draft row in the Catat Cepat panel. */
export interface DraftRow {
  key: string;
  amount: string;
  type: TransactionType;
  categoryId: string;
  date: string;
  notes: string;
  /** Fields the parser was unsure about; shown highlighted until edited. */
  ambiguous: string[];
  categoryFrom: QuickDraft["categoryFrom"];
  warning?: string;
}

let sequence = 0;
const nextKey = () => `draft-${Date.now()}-${(sequence += 1)}`;

export function draftFromParsed(draft: QuickDraft, today: string): DraftRow {
  const date = draft.date && draft.date <= today ? draft.date : today;
  return {
    key: nextKey(),
    amount: String(draft.amount ?? ""),
    type: draft.type,
    categoryId: draft.categoryId ?? "",
    date,
    notes: draft.notes ?? "",
    ambiguous: draft.ambiguousFields ?? [],
    categoryFrom: draft.categoryFrom,
  };
}

export function draftFromSuggestion(
  suggestion: QuickSuggestion,
  today: string,
): DraftRow {
  return {
    key: nextKey(),
    amount: String(suggestion.amount),
    type: suggestion.type,
    categoryId: suggestion.categoryId ?? "",
    date: today,
    notes: suggestion.notes,
    ambiguous: suggestion.categoryId ? [] : ["categoryId"],
    categoryFrom: suggestion.categoryId ? "history" : null,
  };
}

/** Returns a human-readable problem, or null when the row can be saved. */
export function draftProblem(row: DraftRow, today: string): string | null {
  const amount = Number(row.amount);
  if (!Number.isFinite(amount) || amount <= 0) return "Isi nominalnya";
  if (!row.categoryId) return "Pilih kategori";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date)) return "Pilih tanggal";
  if (row.date > today) return "Tanggal tidak boleh di masa depan";
  return null;
}

/** Drops an edited field from the "please check" list. */
export function resolveField(row: DraftRow, field: string): string[] {
  return row.ambiguous.filter((item) => item !== field);
}

export const QUICK_ENTRY_MAX_TEXT = 1000;
export const QUICK_ENTRY_MAX_RECORDING_MS = 60_000;

/**
 * Re-encodes a photo as JPEG with its longest side at most `maxSide` px, so
 * phone photos stay well under the 8 MB upload limit and upload quickly.
 */
export async function shrinkImage(
  dataUrl: string,
  maxSide = 1600,
  quality = 0.85,
): Promise<Blob> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Gambar tidak dapat dibuka"));
    element.src = dataUrl;
  });
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Browser tidak mendukung pemrosesan gambar");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Gagal memproses gambar")),
      "image/jpeg",
      quality,
    ),
  );
}

export function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}

/** Picks a MediaRecorder mime type the current browser can produce. */
export function pickRecordingMime(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(
    (type) => MediaRecorder.isTypeSupported(type),
  );
}

export function canRecordAudio(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia
  );
}
