"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { AuthError, AuthPanel } from "@/components/auth/AuthPanel";
import { Field } from "@/components/shared/Field";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { PasswordInput } from "@/components/ui/password-input";
import { ApiError, authApi } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function ResetPasswordPage() {
  const router = useRouter();
  // null until the address has been read.
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState<{ field: "new" | "repeat"; text: string } | null>(
    null,
  );
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") ?? "");
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setFieldError({ field: "new", text: "Minimal 8 karakter." });
      return;
    }
    if (password !== repeat) {
      setFieldError({ field: "repeat", text: "Belum sama dengan kata sandi baru." });
      return;
    }
    setFieldError(null);
    setLoading(true);
    try {
      await authApi.resetPassword(token ?? "", password);
      setDone(true);
      window.setTimeout(() => router.replace("/login"), 3000);
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "Manifly belum bisa dihubungi. Periksa koneksimu, lalu coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (done)
    return (
      <AuthPanel title="Kata sandi diganti" description="Kamu akan dibawa ke halaman masuk.">
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Masuk sekarang
        </Link>
      </AuthPanel>
    );

  if (token === "")
    return (
      <AuthPanel
        title="Tautannya tidak lengkap"
        description="Buka lagi tautan dari emailmu, atau minta yang baru."
      >
        <Link href="/forgot-password" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Minta tautan baru
        </Link>
      </AuthPanel>
    );

  return (
    <AuthPanel title="Kata sandi baru" description="Buat kata sandi baru untuk akunmu.">
      <form onSubmit={submit} className="space-y-4">
        {error ? <AuthError>{error}</AuthError> : null}
        <Field
          label="Kata sandi baru"
          htmlFor="reset-password"
          hint="Minimal 8 karakter."
          error={fieldError?.field === "new" ? fieldError.text : null}
        >
          <PasswordInput
            id="reset-password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <Field
          label="Ulangi kata sandi baru"
          htmlFor="reset-repeat"
          error={fieldError?.field === "repeat" ? fieldError.text : null}
        >
          <PasswordInput
            id="reset-repeat"
            required
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading || !token}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Simpan kata sandi
        </Button>
      </form>
    </AuthPanel>
  );
}
