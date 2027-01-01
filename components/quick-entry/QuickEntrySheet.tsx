"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  History,
  Loader2,
  Mic,
  Send,
  Sparkles,
  Square,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LiveMessage } from "@/components/ui/LiveMessage";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCategories } from "@/hooks/useCategories";
import {
  ApiError,
  quickEntryApi,
  type QuickParseResponse,
  type QuickSuggestion,
} from "@/lib/api";
import {
  canRecordAudio,
  draftFromParsed,
  draftFromSuggestion,
  draftProblem,
  fileToDataUrl,
  pickRecordingMime,
  QUICK_ENTRY_MAX_RECORDING_MS,
  QUICK_ENTRY_MAX_TEXT,
  resolveField,
  shrinkImage,
  type DraftRow,
} from "@/lib/quickEntry";
import { prepareReceiptData } from "@/lib/receiptFile";
import type { CurrencyCode } from "@/lib/types";
import { cn, todayISO } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";
import { useQuickEntryStore } from "@/store/quickEntryStore";
import { useTransactionStore } from "@/store/transactionStore";

type Busy = null | "text" | "voice" | "receipt" | "save";

const PAYMENT_WARNINGS: Record<string, string> = {
  pending: "Struk menunjukkan pembayaran masih pending.",
  failed: "Struk menunjukkan pembayaran gagal atau dibatalkan.",
};

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return "Terlalu banyak percobaan. Tunggu sebentar ya.";
    return error.message || fallback;
  }
  if (error instanceof TypeError) return "Sepertinya kamu sedang offline. Coba lagi nanti.";
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * PRD v2.1a "Catat Cepat": type like a chat message, speak, or snap a
 * receipt; review the drafts; save them all at once. Drafts are only saved
 * through the regular transaction API, so smart rules and offline queueing
 * apply as usual.
 */
export function QuickEntrySheet() {
  const router = useRouter();
  const open = useQuickEntryStore((state) => state.open);
  const initialText = useQuickEntryStore((state) => state.initialText);
  const openCount = useQuickEntryStore((state) => state.openCount);
  const startVoice = useQuickEntryStore((state) => state.startVoice);
  const receipt = useQuickEntryStore((state) => state.receipt);
  const setImportFile = useQuickEntryStore((state) => state.setImportFile);
  const close = useQuickEntryStore((state) => state.closeQuickEntry);
  const addTransaction = useTransactionStore((state) => state.addTransaction);
  const { categories } = useCategories();
  const accounts = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);

  const writableAccounts = useMemo(
    () =>
      accounts.filter(
        (account) =>
          !account.archivedAt && !account.readOnly && account.role !== "viewer",
      ),
    [accounts],
  );

  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [accountId, setAccountId] = useState("");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [aiRead, setAiRead] = useState(false);
  const [suggestions, setSuggestions] = useState<QuickSuggestion[]>([]);
  const [capabilities, setCapabilities] = useState({ voice: false, receipt: false });
  const [recordingMs, setRecordingMs] = useState<number | null>(null);

  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const handledOpenRef = useRef(0);
  const startersRef = useRef<{
    voice: () => Promise<void>;
    photo: (file: File, canRead: boolean) => Promise<void>;
  } | null>(null);

  const today = todayISO();
  const activeCategories = useMemo(
    () => categories.filter((category) => !category.archivedAt),
    [categories],
  );
  const selectedAccount = writableAccounts.find((account) => account.id === accountId);
  const currency = (selectedAccount?.currency ?? "IDR") as CurrencyCode;

  const applyResult = useCallback(
    (result: QuickParseResponse, warning?: string) => {
      if (!result.drafts.length) {
        setError(
          "Belum ketemu nominalnya. Coba format seperti \"kopi 15rb\" atau \"gaji 8jt kemarin\".",
        );
        return;
      }
      const rows = result.drafts.map((draft) => ({
        ...draftFromParsed(draft, todayISO()),
        warning,
      }));
      setDrafts((current) => [...current, ...rows]);
      setAiRead((current) => current || result.source === "ai");
      setText("");
    },
    [],
  );

  const parseText = useCallback(
    async (value: string) => {
      const trimmed = value.trim();
      if (!trimmed || busy) return;
      setBusy("text");
      setError(null);
      setNotice(null);
      try {
        applyResult(await quickEntryApi.parse(trimmed.slice(0, QUICK_ENTRY_MAX_TEXT)));
      } catch (caught) {
        setError(errorMessage(caught, "Gagal membaca teks. Coba lagi."));
      } finally {
        setBusy(null);
      }
    },
    [applyResult, busy],
  );

  // Reset and load helpers every time the panel opens.
  useEffect(() => {
    if (!open || handledOpenRef.current === openCount) return;
    handledOpenRef.current = openCount;
    const active = writableAccounts.find((account) => account.id === activeAccountId);
    setAccountId(active?.id ?? writableAccounts[0]?.id ?? "");
    setDrafts([]);
    setError(null);
    setNotice(null);
    setAiRead(false);
    setText(initialText.slice(0, QUICK_ENTRY_MAX_TEXT));
    quickEntryApi.suggestions().then(setSuggestions).catch(() => setSuggestions([]));
    void quickEntryApi
      .capabilities()
      .catch(() => ({ voice: false, receipt: false }))
      .then((available) => {
        setCapabilities(available);
        // Closed while this was loading: don't switch the microphone on.
        if (!useQuickEntryStore.getState().open) return;
        if (receipt) void startersRef.current?.photo(receipt, available.receipt);
        else if (startVoice) {
          if (available.voice && canRecordAudio()) void startersRef.current?.voice();
          else setNotice("Catat dengan suara belum tersedia di sini. Ketik saja dulu, ya.");
        }
      });
    if (initialText.trim()) void parseText(initialText);
    else requestAnimationFrame(() => textRef.current?.focus());
  }, [
    open,
    openCount,
    initialText,
    startVoice,
    receipt,
    writableAccounts,
    activeAccountId,
    parseText,
  ]);

  const stopRecording = useCallback(() => {
    if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    recordTimerRef.current = null;
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }, []);

  // Never leave the microphone running when the panel closes.
  useEffect(() => {
    if (!open) stopRecording();
  }, [open, stopRecording]);

  const startRecording = async () => {
    setError(null);
    setNotice(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Izin mikrofon ditolak. Aktifkan di pengaturan browser atau ketik saja.");
      return;
    }
    const mimeType = pickRecordingMime();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      setRecordingMs(null);
      const audio = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
      if (!audio.size) return;
      setBusy("voice");
      try {
        const result = await quickEntryApi.voice(audio);
        if (!result.drafts.length) setText(result.transcript);
        else setNotice(`Terdengar: “${result.transcript}”`);
        applyResult(result);
      } catch (caught) {
        setError(errorMessage(caught, "Suaranya belum terbaca. Coba lagi atau ketik."));
      } finally {
        setBusy(null);
      }
    };
    recorderRef.current = recorder;
    recorder.start();
    const startedAt = Date.now();
    setRecordingMs(0);
    recordTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      setRecordingMs(elapsed);
      if (elapsed >= QUICK_ENTRY_MAX_RECORDING_MS) stopRecording();
    }, 250);
  };

  const handlePhoto = async (file: File | undefined, canRead = capabilities.receipt) => {
    if (!file) return;
    if (!canRead) {
      // Receipt AI is off: read the same photo on the device instead.
      setImportFile(file);
      close();
      router.push("/import");
      return;
    }
    setBusy("receipt");
    setError(null);
    setNotice(null);
    try {
      const prepared = await prepareReceiptData(await fileToDataUrl(file), file.type);
      const image = await shrinkImage(prepared.dataUrl);
      const result = await quickEntryApi.receipt(image, text.trim() || undefined);
      if (result.merchantName) setNotice(`Struk dari ${result.merchantName}`);
      applyResult(result, PAYMENT_WARNINGS[result.paymentStatus]);
    } catch (caught) {
      setError(errorMessage(caught, "Struknya belum terbaca. Coba foto lebih jelas."));
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  useEffect(() => {
    startersRef.current = { voice: startRecording, photo: handlePhoto };
  });

  const updateDraft = (key: string, patch: Partial<DraftRow>, field?: string) =>
    setDrafts((rows) =>
      rows.map((row) =>
        row.key === key
          ? { ...row, ...patch, ambiguous: field ? resolveField(row, field) : row.ambiguous }
          : row,
      ),
    );

  const problems = drafts.map((row) => draftProblem(row, today));
  const canSave =
    drafts.length > 0 && problems.every((problem) => !problem) && !!accountId && !busy;

  const saveAll = async () => {
    if (!canSave) return;
    setBusy("save");
    setError(null);
    let saved = 0;
    try {
      for (const row of drafts) {
        await addTransaction({
          amount: Number(row.amount),
          type: row.type,
          categoryId: row.categoryId,
          date: row.date,
          notes: row.notes.trim() || null,
          currency,
          tags: [],
          accountId,
        });
        saved += 1;
      }
      setDrafts([]);
      setAiRead(false);
      setNotice(`${saved} transaksi tersimpan. Mau catat lagi?`);
      requestAnimationFrame(() => textRef.current?.focus());
    } catch (caught) {
      // Keep only the rows that were not saved so a retry never duplicates.
      setDrafts((rows) => rows.slice(saved));
      setError(
        `${saved ? `${saved} tersimpan. ` : ""}${errorMessage(caught, "Gagal menyimpan transaksi.")}`,
      );
    } finally {
      setBusy(null);
    }
  };

  const recording = recordingMs !== null;
  const voiceAvailable = capabilities.voice && canRecordAudio();

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Catat cepat"
      description="Ketik seperti chat, bicara, atau foto struk. Cek dulu, lalu simpan."
    >
      <div className="space-y-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void parseText(text);
          }}
          className="space-y-2"
        >
          <Label htmlFor="quick-entry-text" className="sr-only">
            Transaksi
          </Label>
          <Textarea
            id="quick-entry-text"
            ref={textRef}
            value={text}
            maxLength={QUICK_ENTRY_MAX_TEXT}
            rows={2}
            disabled={busy === "text" || recording}
            placeholder="kopi 15rb, parkir 3k kemarin"
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void parseText(text);
              }
            }}
            className="min-h-[4.5rem] resize-none text-base"
          />
          <div className="flex flex-wrap items-center gap-2">
            {voiceAvailable && (
              <Button
                type="button"
                variant={recording ? "destructive" : "outline"}
                size="sm"
                disabled={!!busy && busy !== "voice"}
                onClick={() => (recording ? stopRecording() : void startRecording())}
                aria-label={recording ? "Berhenti merekam" : "Rekam suara"}
              >
                {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {recording
                  ? `Berhenti · ${Math.ceil((QUICK_ENTRY_MAX_RECORDING_MS - recordingMs) / 1000)} dtk`
                  : busy === "voice"
                    ? "Mendengarkan…"
                    : "Suara"}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!!busy || recording}
              onClick={() => fileRef.current?.click()}
            >
              {busy === "receipt" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              {busy === "receipt" ? "Membaca struk…" : "Foto struk"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => void handlePhoto(event.target.files?.[0])}
            />
            <Button
              type="submit"
              size="sm"
              className="ml-auto"
              disabled={!text.trim() || !!busy || recording}
            >
              {busy === "text" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Proses
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Bisa beberapa sekaligus, pisahkan dengan koma. Jangan kirim PIN, OTP,
            atau nomor kartu lengkap.
          </p>
        </form>

        {error && <LiveMessage error>{error}</LiveMessage>}
        {notice && !error && <LiveMessage>{notice}</LiveMessage>}

        {drafts.length === 0 && suggestions.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-muted-foreground">
              <History className="h-4 w-4" /> Sering dicatat
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => (
                <button
                  key={`${suggestion.type}-${suggestion.categoryId}-${suggestion.notes}`}
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    setDrafts((rows) => [...rows, draftFromSuggestion(suggestion, todayISO())]);
                  }}
                  className="focus-ring rounded-full border border-border bg-card px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-accent"
                >
                  {suggestion.notes}{" "}
                  <span className="text-muted-foreground">
                    {suggestion.amount.toLocaleString("id-ID")}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {drafts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-muted-foreground">
                Cek dulu ({drafts.length})
              </p>
              {aiRead && (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-violet/25 px-2 py-0.5 text-[11px] font-bold">
                  <Sparkles className="h-3 w-3" /> Dibaca AI, mohon dicek
                </span>
              )}
            </div>
            <ul className="space-y-3">
              {drafts.map((row, index) => (
                <DraftCard
                  key={row.key}
                  row={row}
                  index={index}
                  today={today}
                  problem={problems[index]}
                  categories={activeCategories}
                  onChange={(patch, field) => updateDraft(row.key, patch, field)}
                  onRemove={() =>
                    setDrafts((rows) => rows.filter((item) => item.key !== row.key))
                  }
                />
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-3 border-t border-border/70 pt-4">
          {drafts.length > 0 && (
            <div className="min-w-0 flex-1">
              <Label htmlFor="quick-entry-account" className="mb-1.5 block text-xs">
                Simpan ke Pocket
              </Label>
              <Select
                id="quick-entry-account"
                value={accountId}
                onValueChange={setAccountId}
                placeholder="Pilih Pocket"
                options={writableAccounts.map((account) => ({
                  value: account.id,
                  label: `${account.name} · ${account.currency}`,
                }))}
              />
            </div>
          )}
          <div className="flex items-center justify-end gap-2">
            <Link
              href="/transactions?add=1"
              onClick={close}
              className="focus-ring rounded-lg px-2 py-2 text-sm font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Isi form lengkap
            </Link>
            {drafts.length > 0 && (
              <Button type="button" onClick={() => void saveAll()} disabled={!canSave}>
                {busy === "save" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                {drafts.length > 1 ? `Simpan ${drafts.length} transaksi` : "Simpan"}
              </Button>
            )}
          </div>
        </div>
        {drafts.length > 0 && !writableAccounts.length && (
          <LiveMessage error>Tidak ada Pocket yang bisa kamu tulis.</LiveMessage>
        )}
      </div>
    </Modal>
  );
}

interface DraftCardProps {
  row: DraftRow;
  index: number;
  today: string;
  problem: string | null;
  categories: ReturnType<typeof useCategories>["categories"];
  onChange: (patch: Partial<DraftRow>, field?: string) => void;
  onRemove: () => void;
}

function DraftCard({
  row,
  index,
  today,
  problem,
  categories,
  onChange,
  onRemove,
}: DraftCardProps) {
  const id = `quick-draft-${row.key}`;
  const options = categories
    .filter((category) => category.type === row.type || category.type === "both")
    .map((category) => ({ value: category.id, label: category.name }));
  const flagged = (field: string) => row.ambiguous.includes(field);
  const flagClass = "ring-2 ring-amber-400/70";

  return (
    <li className="rounded-2xl border border-border/80 bg-muted/30 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div
          role="group"
          aria-label={`Tipe transaksi ${index + 1}`}
          className="inline-flex rounded-full border border-border bg-card p-0.5 text-xs font-bold"
        >
          {(["expense", "income"] as const).map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={row.type === type}
              onClick={() => {
                if (row.type === type) return;
                const keep = categories.some(
                  (category) =>
                    category.id === row.categoryId &&
                    (category.type === type || category.type === "both"),
                );
                onChange({ type, categoryId: keep ? row.categoryId : "" });
              }}
              className={cn(
                "focus-ring rounded-full px-3 py-1 transition-colors",
                row.type === type
                  ? type === "expense"
                    ? "bg-brand-navy text-white dark:bg-brand-lime dark:text-brand-navy"
                    : "bg-brand-lime text-brand-navy"
                  : "text-muted-foreground",
              )}
            >
              {type === "expense" ? "Keluar" : "Masuk"}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Hapus draft ${index + 1}`}
          className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor={`${id}-amount`} className="mb-1 block text-xs">
            Nominal
          </Label>
          <CurrencyInput
            id={`${id}-amount`}
            value={row.amount}
            onChange={(amount) => onChange({ amount }, "amount")}
            className={cn(flagged("amount") && flagClass)}
          />
        </div>
        <div>
          <Label htmlFor={`${id}-date`} className="mb-1 block text-xs">
            Tanggal
          </Label>
          <DatePicker
            id={`${id}-date`}
            value={row.date}
            max={today}
            onValueChange={(date) => onChange({ date }, "date")}
            className={cn(flagged("date") && flagClass, "rounded-xl")}
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor={`${id}-category`} className="mb-1 block text-xs">
            Kategori
            {row.categoryFrom === "history" && (
              <span className="ml-1 font-normal text-muted-foreground">· dari kebiasaanmu</span>
            )}
          </Label>
          <Select
            id={`${id}-category`}
            value={row.categoryId}
            onValueChange={(categoryId) =>
              onChange({ categoryId, categoryFrom: null }, "categoryId")
            }
            placeholder="Pilih kategori"
            options={options}
            buttonClassName={cn(flagged("categoryId") && flagClass)}
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <Label htmlFor={`${id}-notes`} className="mb-1 block text-xs">
            Catatan
          </Label>
          <Input
            id={`${id}-notes`}
            value={row.notes}
            maxLength={240}
            onChange={(event) => onChange({ notes: event.target.value }, "notes")}
          />
        </div>
      </div>
      {(row.warning || problem) && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
          {[row.warning, problem].filter(Boolean).join(" · ")}
        </p>
      )}
    </li>
  );
}
