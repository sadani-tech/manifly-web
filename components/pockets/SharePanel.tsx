"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, UserMinus } from "lucide-react";
import { Field } from "@/components/shared/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { accountsApi, type ApiAccount, type ApiAccountShare } from "@/lib/api";
import { showToast } from "@/store/toastStore";

type Role = ApiAccountShare["role"];

const ROLES: ReadonlyArray<{ value: Role; label: string; hint: string }> = [
  { value: "contributor", label: "Bisa mencatat", hint: "Lihat dan tambah" },
  { value: "viewer", label: "Hanya lihat", hint: "Tanpa mengubah" },
];

const messageOf = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

/** Invite people to a pocket and manage who already has access. */
export function SharePanel({ pocket }: { pocket: ApiAccount }) {
  const [shares, setShares] = useState<ApiAccountShare[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("contributor");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(
    () =>
      accountsApi
        .getShares(pocket.id)
        .then((rows) => setShares(rows.filter((share) => share.status !== "revoked")))
        .catch((reason) => {
          setShares([]);
          setError(messageOf(reason, "Daftar akses belum bisa dimuat."));
        }),
    [pocket.id],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Isi alamat email yang benar.");
    setSending(true);
    setError(null);
    try {
      await accountsApi.invite(pocket.id, email.trim(), role);
      setEmail("");
      showToast("Undangan terkirim, berlaku 24 jam");
      await load();
    } catch (reason) {
      setError(messageOf(reason, "Undangan gagal dikirim."));
    } finally {
      setSending(false);
    }
  };

  const change = async (task: () => Promise<unknown>, message: string) => {
    try {
      await task();
      await load();
      showToast(message);
    } catch (reason) {
      showToast(messageOf(reason, "Gagal memperbarui akses"), { error: true });
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={invite} className="space-y-4" noValidate>
        <Field label="Email orang yang diundang" htmlFor="share-email" error={error}>
          <Input
            id="share-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="nama@email.com"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError(null);
            }}
            aria-invalid={!!error}
          />
        </Field>
        <Segmented label="Hak akses" value={role} onChange={setRole} options={ROLES} />
        <Button type="submit" className="w-full" disabled={sending}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Kirim undangan
        </Button>
      </form>

      <section aria-label="Yang punya akses">
        <h3 className="mb-2 text-sm font-bold">Yang punya akses</h3>
        {shares === null ? (
          <p className="text-sm text-muted-foreground">Memuat…</p>
        ) : shares.length === 0 ? (
          <p className="text-sm text-muted-foreground">Baru kamu sendiri.</p>
        ) : (
          <ul className="space-y-2">
            {shares.map((share) => {
              const name = share.member?.name ?? share.invitedEmail;
              return (
                <li key={share.id} className="flex items-center gap-2 rounded-xl bg-muted/50 p-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {share.status === "pending" ? "Menunggu diterima" : share.invitedEmail}
                    </span>
                  </span>
                  <Select
                    aria-label={`Hak akses ${name}`}
                    className="w-36 shrink-0"
                    value={share.role}
                    onValueChange={(next) =>
                      void change(
                        () => accountsApi.updateShare(pocket.id, share.id, next as Role),
                        "Hak akses diperbarui",
                      )
                    }
                    options={ROLES.map(({ value, label }) => ({ value, label }))}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Cabut akses ${name}`}
                    title="Cabut akses"
                    className="shrink-0 hover:bg-destructive/10 hover:text-destructive"
                    onClick={() =>
                      void change(
                        () => accountsApi.revokeShare(pocket.id, share.id),
                        `Akses ${name} dicabut`,
                      )
                    }
                  >
                    <UserMinus className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
