"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { apiAssetUrl, profileApi } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { clearSessionData } from "@/store/clearSessionData";
import { showToast } from "@/store/toastStore";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const messageOf = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");

export default function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const [deleting, setDeleting] = useState(false);
  if (!user) return null;

  return (
    <div className="max-w-2xl space-y-4 sm:space-y-5">
      <PageHeader title="Profil & keamanan" description={user.email} />
      <ProfileCard />
      <PasswordCard />
      <SectionCard title="Hapus akun">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Akun dan semua catatanmu hilang permanen.
          </p>
          <Button variant="outline" className="text-destructive" onClick={() => setDeleting(true)}>
            Hapus akun
          </Button>
        </div>
      </SectionCard>
      <Modal
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Hapus akun?"
        description="Semua transaksi, pocket, dan pengaturan dihapus. Ini tidak bisa dibatalkan."
      >
        <DeleteForm email={user.email} onClose={() => setDeleting(false)} />
      </Modal>
    </div>
  );
}

function ProfileCard() {
  const { user, token, setAuth } = useAuthStore();
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user?.name ?? "");
  const [savingName, setSavingName] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  if (!user) return null;

  const changeAvatar = async (file?: File) => {
    if (file && file.size > MAX_AVATAR_BYTES) {
      showToast("Ukuran foto maksimal 5 MB", { error: true });
      return;
    }
    setSavingAvatar(true);
    try {
      const updated = file ? await profileApi.uploadAvatar(file) : await profileApi.deleteAvatar();
      if (token) setAuth(updated, token);
      showToast(file ? "Foto profil diganti" : "Foto profil dihapus");
    } catch (error) {
      showToast(messageOf(error, "Foto gagal disimpan"), { error: true });
    } finally {
      setSavingAvatar(false);
      if (input.current) input.current.value = "";
    }
  };

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    setSavingName(true);
    try {
      const updated = await profileApi.updateName(name.trim());
      if (token) setAuth({ ...user, name: updated.name }, token);
      showToast("Nama disimpan");
    } catch (error) {
      showToast(messageOf(error, "Nama gagal disimpan"), { error: true });
    } finally {
      setSavingName(false);
    }
  };

  return (
    <SectionCard title="Profil">
      <div className="mb-5 flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={apiAssetUrl(user.avatarUrl) ?? ""}
              alt="Foto profil"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-brand-lime text-xl font-bold text-brand-navy">
              {initials(user.name)}
            </div>
          )}
          {savingAvatar ? (
            <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
              <Loader2 className="h-5 w-5 animate-spin" />
            </span>
          ) : null}
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={input}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void changeAvatar(file);
              }}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={savingAvatar}
              onClick={() => input.current?.click()}
            >
              Ganti foto
            </Button>
            {user.avatarUrl ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={savingAvatar}
                onClick={() => void changeAvatar()}
              >
                Hapus foto
              </Button>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">JPG, PNG, atau WebP, maksimal 5 MB.</p>
        </div>
      </div>
      <form onSubmit={saveName} className="flex items-end gap-2">
        <Field label="Nama" htmlFor="profile-name" className="flex-1">
          <Input
            id="profile-name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Button
          type="submit"
          disabled={savingName || !name.trim() || name.trim() === user.name}
        >
          Simpan
        </Button>
      </form>
    </SectionCard>
  );
}

function PasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: "current" | "next" | "repeat"; text: string } | null>(
    null,
  );
  const errorFor = (field: "current" | "next" | "repeat") =>
    error?.field === field ? error.text : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (next.length < 8) {
      setError({ field: "next", text: "Minimal 8 karakter." });
      return;
    }
    if (next !== repeat) {
      setError({ field: "repeat", text: "Belum sama dengan kata sandi baru." });
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await profileApi.changePassword(current, next);
      setCurrent("");
      setNext("");
      setRepeat("");
      showToast("Kata sandi diganti");
    } catch (reason) {
      setError({ field: "current", text: messageOf(reason, "Kata sandi gagal diganti") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Kata sandi">
      <form onSubmit={submit} className="space-y-4">
        <Field
          label="Kata sandi sekarang"
          htmlFor="password-current"
          error={errorFor("current")}
        >
          <PasswordInput
            id="password-current"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Kata sandi baru"
            htmlFor="password-next"
            hint="Minimal 8 karakter."
            error={errorFor("next")}
          >
            <PasswordInput
              id="password-next"
              autoComplete="new-password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
            />
          </Field>
          <Field
            label="Ulangi kata sandi baru"
            htmlFor="password-repeat"
            error={errorFor("repeat")}
          >
            <PasswordInput
              id="password-repeat"
              autoComplete="new-password"
              value={repeat}
              onChange={(event) => setRepeat(event.target.value)}
            />
          </Field>
        </div>
        <Button type="submit" disabled={busy || !current || !next || !repeat}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Ganti kata sandi
        </Button>
      </form>
    </SectionCard>
  );
}

function DeleteForm({ email, onClose }: { email: string; onClose: () => void }) {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (typed !== email) return;
    setBusy(true);
    try {
      await profileApi.deleteAccount();
      clearSessionData();
      logout();
      router.replace("/login");
    } catch (reason) {
      setError(messageOf(reason, "Akun gagal dihapus"));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={`Ketik ${email} untuk melanjutkan`} htmlFor="delete-email" error={error}>
        <Input
          id="delete-email"
          type="email"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </Field>
      <FormActions
        onCancel={onClose}
        submitting={busy}
        disabled={typed !== email}
        submitLabel="Hapus akun"
      />
    </form>
  );
}
