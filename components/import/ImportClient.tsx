"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Camera, FileText, ImagePlus, Loader2, RotateCcw, ScanLine, TriangleAlert } from "lucide-react";
import { Field } from "@/components/shared/Field";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Segmented, TYPE_OPTIONS } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { useCategories } from "@/hooks/useCategories";
import { useTransactions } from "@/hooks/useTransactions";
import { localizeOcrStatus, runOCR } from "@/lib/ocr";
import { parseReceipt, type ParsedReceipt } from "@/lib/receiptParser";
import { prepareReceiptData } from "@/lib/receiptFile";
import { cn, todayISO } from "@/lib/utils";
import type { TransactionType } from "@/lib/types";
import { useAccountStore } from "@/store/accountStore";
import { useQuickEntryStore } from "@/store/quickEntryStore";
import { showToast } from "@/store/toastStore";

type ImportStage = "upload" | "processing" | "confirm";

interface ConfirmFormState {
  amount: string;
  type: TransactionType;
  categoryId: string;
  date: string;
  notes: string;
}

const ACCEPTED_TYPES =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";

export const ImportClient: React.FC = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session");

  const { categories } = useCategories();
  const { addTransaction } = useTransactions();

  const [stage, setStage] = React.useState<ImportStage>("upload");
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [previewMime, setPreviewMime] = React.useState<string>("");
  const [progress, setProgress] = React.useState<number>(0);
  const [statusLabel, setStatusLabel] = React.useState<string>("Bersiap…");
  const [parsed, setParsed] = React.useState<ParsedReceipt | null>(null);
  const [form, setForm] = React.useState<ConfirmFormState | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string>("");
  const [saving, setSaving] = React.useState<boolean>(false);
  const [previewOpen, setPreviewOpen] = React.useState<boolean>(false);
  const accountRows = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const activeAccount = accountRows.find(
    (account) => account.id === activeAccountId,
  );

  const abortRef = React.useRef<AbortController | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);
  const sessionFetchedRef = React.useRef<string | null>(null);

  // Prefer expense-capable categories — most receipts are expenses.
  const expenseCategories = React.useMemo(
    () =>
      categories.filter(
        (c) =>
          !c.archivedAt &&
          !c.readOnly &&
          (c.type === "expense" || c.type === "both"),
      ),
    [categories],
  );
  const incomeCategories = React.useMemo(
    () =>
      categories.filter(
        (c) =>
          !c.archivedAt &&
          !c.readOnly &&
          (c.type === "income" || c.type === "both"),
      ),
    [categories],
  );
  const visibleCategories =
    form?.type === "income" ? incomeCategories : expenseCategories;

  // ------------------------------------------------------------------
  // OCR pipeline
  // ------------------------------------------------------------------

  const runPipelineOnDataUrl = React.useCallback(
    async (dataUrl: string, mime: string) => {
      setStage("processing");
      setProgress(0);
      setStatusLabel(
        mime === "application/pdf"
          ? "Membuka halaman pertama PDF…"
          : "Menyiapkan gambar…",
      );
      setErrorMessage("");

      // Cancel any in-flight job before starting a new one.
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const prepared = await prepareReceiptData(dataUrl, mime);
        setPreviewUrl(prepared.dataUrl);
        setPreviewMime(prepared.mimeType);
        setStatusLabel("Menyiapkan pembaca struk…");
        const ocrText = await runOCR(prepared.dataUrl, {
          signal: controller.signal,
          onProgress: ({ progress: p, status }) => {
            setProgress(Math.round(p * 100));
            setStatusLabel(localizeOcrStatus(status));
          },
        });

        if (controller.signal.aborted) return;

        const result = parseReceipt(ocrText);
        setParsed(result);

        // Pick a sensible default category for expenses.
        const defaultCategory =
          expenseCategories.find((c) => c.id === "cat-food") ??
          expenseCategories.find((c) => c.id === "cat-other") ??
          expenseCategories[0];

        setForm({
          amount:
            result.amount !== null
              ? String(Math.round(result.amount * 100) / 100)
              : "",
          type: "expense",
          categoryId: defaultCategory?.id ?? "",
          date: result.date || todayISO(),
          notes: result.merchant || "",
        });
        setStage("confirm");
        setProgress(100);
        setStatusLabel("Selesai");
      } catch (error) {
        if (controller.signal.aborted) return;
        setStage("upload");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Struknya belum terbaca. Coba foto yang lebih jelas.",
        );
      }
    },
    [expenseCategories],
  );

  // ------------------------------------------------------------------
  // Share-target pickup: GET /api/share/session?id=...
  // ------------------------------------------------------------------

  React.useEffect(() => {
    if (!sessionId) return;
    if (sessionFetchedRef.current === sessionId) return;
    sessionFetchedRef.current = sessionId;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/share/session?id=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          if (!cancelled) {
            setErrorMessage(
              res.status === 404
                ? "Struk yang dibagikan sudah kedaluwarsa. Bagikan atau unggah lagi."
                : "Struk yang dibagikan gagal dibuka. Coba unggah langsung.",
            );
          }
          return;
        }
        const json = (await res.json()) as {
          dataUrl: string;
          mimeType: string;
        };
        if (!cancelled && json.dataUrl) {
          await runPipelineOnDataUrl(json.dataUrl, json.mimeType);
          // Strip the session id from the URL so a refresh doesn't try to
          // re-fetch a now-deleted session.
          router.replace("/import");
        }
      } catch {
        if (!cancelled) {
          setErrorMessage("Struk yang dibagikan gagal dibuka. Coba unggah langsung.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sessionId, router, runPipelineOnDataUrl]);

  // ------------------------------------------------------------------
  // File handling
  // ------------------------------------------------------------------

  const handleFile = React.useCallback(
    async (file: File) => {
      if (!file) return;
      const valid =
        file.type.startsWith("image/") || file.type === "application/pdf";
      if (!valid) {
        setErrorMessage(
          "Pilih file gambar atau PDF.",
        );
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setErrorMessage("Ukuran file maksimal 10 MB.");
        return;
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve(typeof reader.result === "string" ? reader.result : "");
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      }).catch(() => "");

      if (!dataUrl) {
        setErrorMessage("File tidak bisa dibuka. Coba lagi.");
        return;
      }
      await runPipelineOnDataUrl(dataUrl, file.type);
    },
    [runPipelineOnDataUrl],
  );

  // A photo picked in "Catat cepat" continues here.
  const importFile = useQuickEntryStore((state) => state.importFile);
  React.useEffect(() => {
    if (!importFile) return;
    useQuickEntryStore.getState().setImportFile(null);
    void handleFile(importFile);
  }, [importFile, handleFile]);

  // ------------------------------------------------------------------
  // Drag & drop
  // ------------------------------------------------------------------

  const [isDragging, setIsDragging] = React.useState(false);

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await handleFile(file);
  };

  // ------------------------------------------------------------------
  // Stage actions
  // ------------------------------------------------------------------

  const reset = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStage("upload");
    setPreviewUrl(null);
    setPreviewMime("");
    setProgress(0);
    setStatusLabel("Bersiap…");
    setParsed(null);
    setForm(null);
    setErrorMessage("");
    setSaving(false);
    setPreviewOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const updateForm = <K extends keyof ConfirmFormState>(
    key: K,
    value: ConfirmFormState[K],
  ) => {
    setForm((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      // If the type flipped, snap categoryId to a valid one.
      if (key === "type") {
        const list = value === "income" ? incomeCategories : expenseCategories;
        if (!list.some((c) => c.id === next.categoryId)) {
          next.categoryId = list[0]?.id ?? "";
        }
      }
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setErrorMessage("Isi nominal lebih dari 0.");
      return;
    }
    if (!form.categoryId) {
      setErrorMessage("Pilih kategori.");
      return;
    }
    if (!form.date) {
      setErrorMessage("Pilih tanggal.");
      return;
    }
    if (!activeAccount || activeAccount.role === "viewer") {
      setErrorMessage(
        activeAccount
          ? `Pocket ${activeAccount.name} hanya bisa dilihat. Pilih pocket lain di atas.`
          : "Pilih pocket dulu di bagian atas.",
      );
      return;
    }
    setErrorMessage("");
    setSaving(true);
    try {
      await addTransaction({
        amount: Math.round(amount * 100) / 100,
        type: form.type,
        categoryId: form.categoryId,
        date: form.date,
        notes: form.notes.trim() || undefined,
        accountId: activeAccount.id,
      });
      showToast("Transaksi dari struk disimpan");
      router.push("/transactions");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Transaksi gagal disimpan.");
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-4 sm:space-y-5">
      <PageHeader
        title="Impor & struk"
        description="Foto atau unggah struk. Isinya dibaca di perangkatmu, lalu kamu cek sebelum disimpan."
        actions={
          stage === "upload" ? undefined : (
            <Button variant="outline" onClick={reset}>
              <RotateCcw className="h-4 w-4" /> Ulangi
            </Button>
          )
        }
      />

      {errorMessage ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {errorMessage}
        </p>
      ) : null}

      {stage === "upload" ? (
        <section
          aria-label="Pilih struk"
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={cn(
            "flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors sm:py-16",
            isDragging ? "border-foreground bg-brand-lime/20" : "border-border bg-card/60",
          )}
        >
          <span
            aria-hidden
            className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted"
          >
            <ScanLine className="h-6 w-6" />
          </span>
          <h3 className="text-lg font-bold">Foto struknya</h3>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            Nominal, tanggal, dan nama toko terisi sendiri.
            <span className="hidden sm:inline"> Bisa juga seret file ke sini.</span>
          </p>
          <div className="mt-5 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            {/* Phones get the camera first; on a computer a file is the usual way. */}
            <Button className="sm:order-2" onClick={() => cameraInputRef.current?.click()}>
              <Camera className="h-4 w-4" /> Ambil foto
            </Button>
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <ImagePlus className="h-4 w-4" /> Pilih file
            </Button>
          </div>
          <p className="mt-5 text-xs text-muted-foreground">
            JPG, PNG, WebP, HEIC, atau PDF (halaman pertama), maksimal 10 MB. Struk tidak dikirim
            ke server.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES}
            aria-label="File struk"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Foto struk"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
        </section>
      ) : null}

      {stage === "processing" ? (
        <section
          aria-label="Membaca struk"
          className="mf-card flex items-center gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
        >
          <span className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
            <ReceiptPreview url={previewUrl} mime={previewMime} />
          </span>
          <div className="min-w-0 flex-1 space-y-3">
            <p role="status" className="flex items-center gap-2 font-semibold">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {statusLabel}
            </p>
            <ProgressBar ratio={Math.min(Math.max(progress, 0), 100) / 100} label="Membaca struk" />
            <p className="text-sm text-muted-foreground">
              Pertama kali bisa sedikit lebih lama.
            </p>
            <Button variant="outline" size="sm" onClick={reset}>
              Batal
            </Button>
          </div>
        </section>
      ) : null}

      {stage === "confirm" && form && parsed ? (
        <section
          aria-label="Cek hasilnya"
          className="mf-card rounded-2xl border border-border bg-card p-4 sm:p-5"
        >
          <div className="mb-4 flex items-start gap-3">
            {previewUrl ? (
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                aria-label="Lihat struk"
                className="focus-ring flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted"
              >
                <ReceiptPreview url={previewUrl} mime={previewMime} />
              </button>
            ) : null}
            <div className="min-w-0">
              <h3 className="text-lg font-bold tracking-[-0.015em]">Cek dulu, lalu simpan</h3>
              <p className="text-sm text-muted-foreground">
                {parsed.confidence < 0.5
                  ? "Struknya kurang jelas terbaca. Periksa tiap kolom, terutama nominalnya."
                  : "Ketuk gambarnya untuk membandingkan dengan struk."}
              </p>
            </div>
          </div>
          <form className="space-y-4" onSubmit={handleSave}>
            <Segmented
              label="Jenis transaksi"
              value={form.type}
              onChange={(type) => updateForm("type", type)}
              options={TYPE_OPTIONS}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={`Nominal (${activeAccount?.currency ?? "IDR"})`}
                htmlFor="import-amount"
                hint={parsed.amount === null ? "Tidak terbaca di struk, isi sendiri." : undefined}
              >
                <CurrencyInput
                  id="import-amount"
                  value={form.amount}
                  onChange={(amount) => updateForm("amount", amount)}
                />
              </Field>
              <Field label="Tanggal" htmlFor="import-date">
                <DatePicker
                  id="import-date"
                  value={form.date}
                  onValueChange={(date) => updateForm("date", date)}
                  max={todayISO()}
                  required
                />
              </Field>
              <Field label="Kategori" htmlFor="import-category">
                <Select
                  id="import-category"
                  value={form.categoryId}
                  onValueChange={(categoryId) => updateForm("categoryId", categoryId)}
                  placeholder="Pilih kategori"
                  options={visibleCategories.map((category) => ({
                    value: category.id,
                    label: category.name,
                  }))}
                />
              </Field>
              <Field label="Catatan" htmlFor="import-notes" optional>
                <Input
                  id="import-notes"
                  value={form.notes}
                  onChange={(e) => updateForm("notes", e.target.value)}
                  placeholder="Nama toko"
                />
              </Field>
            </div>
            {parsed.rawText.trim() ? (
              <details className="rounded-2xl border border-border px-4 py-2 text-sm">
                <summary className="cursor-pointer py-1 font-semibold text-muted-foreground">
                  Teks yang terbaca
                </summary>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words py-2 text-xs leading-relaxed text-muted-foreground">
                  {parsed.rawText.trim()}
                </pre>
              </details>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
              <p className="text-sm text-muted-foreground">
                Masuk ke {activeAccount ? <strong>{activeAccount.name}</strong> : "pocket aktif"}
              </p>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Simpan transaksi
              </Button>
            </div>
          </form>
          <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Struk">
            <ReceiptPreview url={previewUrl} mime={previewMime} full />
          </Modal>
        </section>
      ) : null}
    </div>
  );
};

function ReceiptPreview({
  url,
  mime,
  full = false,
}: {
  url: string | null;
  mime: string;
  full?: boolean;
}) {
  if (!url || mime === "application/pdf")
    return (
      <span className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
        <FileText className="h-6 w-6" aria-hidden /> {url ? "PDF" : null}
      </span>
    );
  return (
    // A data URL preview cannot usefully be optimized by next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt="Struk"
      className={full ? "mx-auto max-h-[70dvh] rounded-xl" : "h-full w-full object-cover"}
    />
  );
}
