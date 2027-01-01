"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MessageCircleMore, Paperclip, Star, X } from "lucide-react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Field } from "@/components/shared/Field";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { feedbackApi, type FeedbackEntry } from "@/lib/api";
import { formatDay } from "@/lib/listing";
import { cn } from "@/lib/utils";
import { showToast } from "@/store/toastStore";

const STATUSES: Record<FeedbackEntry["status"], string> = {
  received: "Diterima",
  reviewing: "Ditinjau",
  planned: "Direncanakan",
  completed: "Selesai",
  declined: "Tidak dilanjutkan",
};

const TYPES: Array<{ value: FeedbackEntry["type"]; label: string }> = [
  { value: "feature", label: "Saran fitur" },
  { value: "bug", label: "Ada yang rusak" },
  { value: "criticism", label: "Kritik" },
  { value: "question", label: "Pertanyaan" },
];

// The values are what earlier entries and the team's reports use.
const AREAS = [
  { value: "Dashboard", label: "Beranda" },
  { value: "Transactions", label: "Transaksi" },
  { value: "Pocket", label: "Pocket" },
  { value: "Budget", label: "Budget" },
  { value: "Recurring", label: "Transaksi rutin" },
  { value: "Debts", label: "Utang" },
  { value: "Financial", label: "Keuangan" },
  { value: "WhatsApp", label: "WhatsApp" },
  { value: "Membership", label: "Membership" },
  { value: "Help", label: "Bantuan" },
  { value: "Lainnya", label: "Lainnya" },
];

const areaLabel = (value: string) =>
  AREAS.find((area) => area.value === value)?.label ?? value;

const MAX_MESSAGE = 2000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export default function FeedbackPage() {
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);
  const [type, setType] = useState<FeedbackEntry["type"]>("feature");
  const [area, setArea] = useState("Dashboard");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number>();
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    feedbackApi
      .list()
      .then(setEntries)
      .catch(() => setEntries([]));
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (message.trim().length < 10) {
      setError("Ceritakan sedikit lebih banyak, minimal 10 karakter.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const created = await feedbackApi.create({
        type,
        area,
        message,
        rating,
        contactConsent: consent,
        source: "web",
        context: {
          route: window.location.pathname,
          appVersion: process.env.NEXT_PUBLIC_APP_VERSION ?? "2.0",
          device: /Mobi/.test(navigator.userAgent) ? "mobile" : "desktop",
          browser: navigator.userAgent.slice(0, 120),
          pwa: window.matchMedia("(display-mode: standalone)").matches,
        },
      });
      setEntries((current) => [{ ...created, replies: created.replies ?? [] }, ...current]);
      setMessage("");
      setRating(undefined);
      try {
        if (file) await feedbackApi.attach(created.id, file);
        showToast("Terima kasih, masukanmu sudah diterima");
      } catch {
        showToast("Masukan diterima, tapi gambarnya gagal diunggah", { error: true });
      }
      setFile(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Masukan belum bisa dikirim.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        title="Kritik & saran"
        description="Ceritakan yang mengganggu, atau ide yang membuat Manifly lebih berguna."
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SectionCard title="Kirim masukan" className="h-fit">
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jenis" htmlFor="feedback-type">
                <Select
                  id="feedback-type"
                  value={type}
                  onValueChange={(value) => setType(value as FeedbackEntry["type"])}
                  options={TYPES}
                />
              </Field>
              <Field label="Tentang" htmlFor="feedback-area">
                <Select
                  id="feedback-area"
                  value={area}
                  onValueChange={setArea}
                  options={AREAS}
                />
              </Field>
            </div>
            <Field
              label="Pesan"
              htmlFor="feedback-message"
              error={error}
              hint={
                message.length > MAX_MESSAGE * 0.8
                  ? `${message.length} dari ${MAX_MESSAGE} karakter`
                  : undefined
              }
            >
              <Textarea
                id="feedback-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={MAX_MESSAGE}
                rows={6}
                placeholder="Apa yang terjadi, atau perubahan apa yang kamu harapkan?"
              />
            </Field>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <fieldset>
                <legend className="float-left text-sm font-medium">
                  Seberapa puas?{" "}
                  <span className="font-normal text-muted-foreground">(opsional)</span>
                </legend>
                <div className="-ml-2 flex clear-both">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      type="button"
                      key={value}
                      aria-label={`${value} bintang`}
                      aria-pressed={rating === value}
                      onClick={() => setRating(rating === value ? undefined : value)}
                      className="focus-ring flex h-11 w-10 items-center justify-center rounded-xl"
                    >
                      <Star
                        className={cn(
                          "h-5 w-5",
                          rating && value <= rating
                            ? "fill-amber-400 text-amber-500"
                            : "text-muted-foreground",
                        )}
                      />
                    </button>
                  ))}
                </div>
              </fieldset>
              {file ? (
                <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-muted pl-3 text-sm">
                  <span className="truncate">{file.name}</span>
                  <button
                    type="button"
                    aria-label="Hapus gambar"
                    onClick={() => setFile(null)}
                    className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </span>
              ) : (
                <label className="focus-ring inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold hover:bg-muted">
                  <Paperclip className="h-4 w-4" /> Lampirkan gambar
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const chosen = event.target.files?.[0] ?? null;
                      event.target.value = "";
                      if (chosen && chosen.size > MAX_FILE_BYTES)
                        showToast("Ukuran gambar maksimal 5 MB", { error: true });
                      else setFile(chosen);
                    }}
                  />
                </label>
              )}
            </div>
            <label className="flex cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="h-5 w-5 accent-primary"
              />
              Boleh hubungi saya kalau butuh detail.
            </label>
            <Button type="submit" disabled={busy} className="w-full sm:w-auto">
              {busy ? "Mengirim…" : "Kirim masukan"}
            </Button>
          </form>
        </SectionCard>

        <section aria-label="Masukanmu">
          <h3 className="mb-2 text-sm font-bold text-muted-foreground">Masukanmu</h3>
          {entries.length === 0 ? (
            <EmptyState
              icon={<MessageCircleMore className="h-5 w-5" />}
              title="Belum ada masukan"
              description="Kiriman dan balasan dari tim muncul di sini."
            />
          ) : (
            <ul className="space-y-3">
              {entries.map((entry) => (
                <li key={entry.id} className="mf-card rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {areaLabel(entry.area)} · {formatDay(entry.createdAt)}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-1 font-bold",
                        entry.status === "completed"
                          ? "bg-brand-lime text-brand-navy"
                          : "bg-muted text-foreground",
                      )}
                    >
                      {STATUSES[entry.status]}
                    </span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">{entry.message}</p>
                  {entry.replies?.map((reply) => (
                    <div key={reply.id} className="mt-3 rounded-2xl bg-muted/70 p-3 text-sm">
                      <p className="font-bold">{reply.author}</p>
                      <p className="mt-1 whitespace-pre-wrap break-words">{reply.message}</p>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
