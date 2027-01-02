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

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { user, accessToken } = await authApi.login({ email, password });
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
      title="Masuk ke Manifly"
      description="Lanjut pantau uangmu sebelum terbang tanpa terasa."
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className={authLinkClass}>
            Daftar gratis
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <AuthError>{error}</AuthError> : null}
        <Field label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field label="Kata sandi" htmlFor="login-password">
          <PasswordInput
            id="login-password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Masuk
        </Button>
        <p className="text-center text-sm">
          <Link href="/forgot-password" className={authLinkClass}>
            Lupa kata sandi?
          </Link>
        </p>
      </form>
    </AuthPanel>
  );
}
