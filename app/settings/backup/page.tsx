"use client";

import { useRef, useState } from "react";
import { Download, FileUp, Loader2 } from "lucide-react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { backupApi, type BackupData } from "@/lib/api";
import { formatDay } from "@/lib/listing";
import { todayISO } from "@/lib/utils";
import { showToast } from "@/store/toastStore";

type ImportMode = "merge" | "replace";

const MODES = [
  { value: "merge", label: "Gabungkan" },
  { value: "replace", label: "Ganti semua" },
] as const;

const SUPPORTED_VERSIONS = [2, 3, 4, 5, 6];

/** A file from an older Manifly has fewer parts; each version adds to the last. */
function isBackup(data: BackupData): boolean {
  const version = Number(data.version);
  const has = (...parts: unknown[]) => parts.every(Array.isArray);
  return (
    SUPPORTED_VERSIONS.includes(version) &&
    Boolean(data.preferences) &&
    has(
      data.transactions,
      data.categories,
      data.budgets,
      data.recurrings,
      data.debts,
      data.sharedWalletMembers,
    ) &&
    (version < 4 || has(data.accounts, data.accountShares, data.transfers, data.smartRules)) &&
    (version < 5 ||
      has(
        data.goals,
        data.goalContributions,
        data.forecastScenarios,
        data.subscriptions,
        data.netWorthItems,
        data.netWorthSnapshots,
      ))
  );
}

function contentsOf(data: BackupData): Array<[string, number]> {
  const counts: Array<[string, number | undefined]> = [
    ["Transaksi", data.transactions.length],
    ["Pocket", data.accounts?.length],
    ["Transfer", data.transfers?.length],
    ["Kategori", data.categories.length],
    ["Budget", data.budgets.length],
    ["Transaksi rutin", data.recurrings.length],
    ["Utang", data.debts.length],
    ["Aturan otomatis", data.smartRules?.length],
    ["Target", data.goals?.length],
    ["Langganan", data.subscriptions?.length],
    ["Aset & kewajiban", data.netWorthItems?.length],
  ];
  return counts.filter((row): row is [string, number] => Boolean(row[1]));
}

export default function BackupPage() {
  const input = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [backup, setBackup] = useState<BackupData | null>(null);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);
  const [mode, setMode] = useState<ImportMode>("merge");
  const [confirming, setConfirming] = useState(false);
  const [imported, setImported] = useState<number | null>(null);

  const download = async () => {
    setExporting(true);
    try {
      const data = await backupApi.export();
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `manifly-cadangan-${todayISO()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast("Cadangan diunduh");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Cadangan gagal diunduh", {
        error: true,
      });
    } finally {
      setExporting(false);
    }
  };

  const choose = async (file?: File) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    setBackup(null);
    setImported(null);
    setFileError(null);
    setFileName(file.name);
    try {
      const data = JSON.parse(await file.text()) as BackupData;
      if (!isBackup(data)) throw new Error("not a backup");
      setBackup(data);
    } catch {
      setFileError("File ini bukan cadangan Manifly, atau isinya rusak.");
    }
  };

  const restore = async () => {
    if (!backup) return;
    setImporting(true);
    try {
      const result = await backupApi.import(backup, mode);
      setImported(result.imported);
      setBackup(null);
      setFileName("");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Cadangan gagal dipulihkan", {
        error: true,
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4 sm:space-y-5">
      <PageHeader
        title="Cadangan data"
        description="Simpan salinan datamu, atau kembalikan dari salinan lama."
      />

      <SectionCard title="Unduh cadangan">
        <p className="mb-4 text-sm text-muted-foreground">
          Satu file berisi semua transaksi, pocket, kategori, budget, utang, rencana, dan
          pengaturanmu. Simpan di tempat yang aman.
        </p>
        <Button onClick={() => void download()} disabled={exporting}>
          {exporting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Unduh
        </Button>
      </SectionCard>

      <SectionCard title="Pulihkan dari cadangan">
        <input
          ref={input}
          type="file"
          hidden
          accept=".json,application/json"
          aria-label="File cadangan"
          onChange={(event) => void choose(event.target.files?.[0])}
        />
        {imported !== null ? (
          <div role="status" className="space-y-3">
            <p className="font-semibold">
              {imported
                ? `${imported.toLocaleString("id-ID")} data dipulihkan.`
                : "Semua data di file ini sudah ada, jadi tidak ada yang ditambahkan."}
            </p>
            {/* A full load, so every list starts from the restored data. */}
            <Button onClick={() => window.location.assign("/transactions")}>Lihat transaksi</Button>
          </div>
        ) : backup ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-muted/60 p-4">
              <p className="truncate font-semibold">{fileName}</p>
              <p className="text-sm text-muted-foreground">
                Dibuat {formatDay(backup.exportedAt)}
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
                {contentsOf(backup).map(([label, count]) => (
                  <div key={label} className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-semibold tabular-nums">{count.toLocaleString("id-ID")}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <Segmented label="Cara memulihkan" value={mode} onChange={setMode} options={MODES} />
              <p
                className={
                  mode === "replace"
                    ? "mt-2 text-sm text-destructive"
                    : "mt-2 text-sm text-muted-foreground"
                }
              >
                {mode === "merge"
                  ? "Data sekarang tetap ada. Hanya yang belum ada yang ditambahkan."
                  : "Transaksi dan kategori buatanmu sekarang dihapus, lalu diganti isi file ini."}
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                disabled={importing}
                onClick={() => {
                  setBackup(null);
                  setFileName("");
                }}
              >
                Batal
              </Button>
              <Button
                variant={mode === "replace" ? "destructive" : "default"}
                disabled={importing}
                onClick={() => (mode === "replace" ? setConfirming(true) : void restore())}
              >
                {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {mode === "replace" ? "Ganti semua data" : "Gabungkan"}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              Pilih file .json yang pernah kamu unduh. Isinya ditampilkan dulu sebelum dipulihkan.
            </p>
            {fileError ? (
              <p role="alert" className="mb-3 text-sm text-destructive">
                {fileError}
              </p>
            ) : null}
            <Button variant="outline" onClick={() => input.current?.click()}>
              <FileUp className="h-4 w-4" /> Pilih file
            </Button>
          </>
        )}
      </SectionCard>

      <ConfirmDialog
        open={confirming}
        title="Ganti semua data?"
        description="Transaksi dan kategori buatanmu sekarang akan dihapus permanen. Unduh cadangan dulu kalau ragu."
        confirmLabel="Ganti semua"
        destructive
        onConfirm={() => void restore()}
        onClose={() => setConfirming(false)}
      />
    </div>
  );
}
