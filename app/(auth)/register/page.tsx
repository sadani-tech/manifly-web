"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { AuthError, AuthPanel, authLinkClass, returnPath } from "@/components/auth/AuthPanel";
import { Field } from "@/components/shared/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError, authApi } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (form.password.length < 8) {
      setPasswordError("Minimal 8 karakter.");
      return;
    }
    setPasswordError(null);
    setLoading(true);
    try {
      const { user, accessToken } = await authApi.register(form);
      setAuth(user, accessToken);
      router.replace(returnPath());
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "Manifly belum bisa dihubungi. Periksa koneksimu, lalu coba lagi.",
      );
      setLoading(false);
    }
  };

  return (
    <AuthPanel
      title="Buat akun"
      description="Gratis, dan bisa langsung mencatat."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link href="/login" className={authLinkClass}>
            Masuk
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <AuthError>{error}</AuthError> : null}
        <Field label="Nama" htmlFor="register-name">
          <Input
            id="register-name"
            required
            autoComplete="name"
            value={form.name}
            onChange={(event) => set({ name: event.target.value })}
          />
        </Field>
        <Field label="Email" htmlFor="register-email">
          <Input
            id="register-email"
            type="email"
            required
            autoComplete="email"
            value={form.email}
            onChange={(event) => set({ email: event.target.value })}
          />
        </Field>
        <Field
          label="Kata sandi"
          htmlFor="register-password"
          hint="Minimal 8 karakter."
          error={passwordError}
        >
          <PasswordInput
            id="register-password"
            required
            autoComplete="new-password"
            value={form.password}
            onChange={(event) => set({ password: event.target.value })}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Daftar
        </Button>
      </form>
    </AuthPanel>
  );
}
