"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { AuthError, AuthPanel, authLinkClass } from "@/components/auth/AuthPanel";
import { Field } from "@/components/shared/Field";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { ApiError, authApi } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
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

  if (sent)
    return (
      <AuthPanel
        title="Cek emailmu"
        description={`Kalau ${email} terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Lihat juga folder spam.`}
      >
        <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "w-full")}>
          Kembali ke halaman masuk
        </Link>
      </AuthPanel>
    );

  return (
    <AuthPanel
      title="Lupa kata sandi"
      description="Kami kirim tautan ke emailmu untuk membuat yang baru."
      footer={
        <>
          Sudah ingat?{" "}
          <Link href="/login" className={authLinkClass}>
            Masuk
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {error ? <AuthError>{error}</AuthError> : null}
        <Field label="Email" htmlFor="forgot-email">
          <Input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Kirim tautan
        </Button>
      </form>
    </AuthPanel>
  );
}
