"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, MailOpen } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { accountsApi, type ApiAccountShare } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/pockets";
import { useAccountStore } from "@/store/accountStore";

export default function AccountInvitationsPage() {
  const refreshAccounts = useAccountStore((state) => state.fetchAccounts);
  const [invitations, setInvitations] = useState<ApiAccountShare[]>([]);
  const [message, setMessage] = useState("");
  const load = useCallback(
    () =>
      accountsApi
        .invitations()
        .then(setInvitations)
        .catch(() => setMessage("Undangan belum bisa dimuat. Coba lagi sebentar.")),
    [],
  );

  useEffect(() => {
    void load();
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) return;
    accountsApi
      .acceptInvitation(token)
      .then(async () => {
        setMessage("Undangan diterima. Pocket-nya sudah muncul di daftarmu.");
        window.history.replaceState(null, "", "/accounts/invitations");
        await Promise.all([load(), refreshAccounts()]);
      })
      .catch((error) =>
        setMessage(error instanceof Error ? error.message : "Undangan tidak valid."),
      );
  }, [load, refreshAccounts]);

  return (
    <div className="mx-auto max-w-2xl space-y-4 sm:space-y-5">
      <PageHeader
        title="Undangan pocket"
        description="Hanya bisa diterima oleh pemilik email yang diundang."
        actions={
          <Link href="/pockets">
            <Button variant="outline">
              <ArrowLeft className="h-4 w-4" /> Pocket
            </Button>
          </Link>
        }
      />
      {message ? (
        <p role="status" className="rounded-xl bg-accent px-4 py-3 text-sm font-medium">
          {message}
        </p>
      ) : null}
      {invitations.length === 0 ? (
        <EmptyState
          icon={<MailOpen className="h-5 w-5" />}
          title="Tidak ada undangan"
          description="Kalau ada yang membagikan pocket, tautannya dikirim ke emailmu."
        />
      ) : (
        <>
          <ListCard label="Undangan yang menunggu">
            {invitations.map((invite) => (
              <ListRow
                key={invite.id}
                title={invite.account?.name ?? "Pocket"}
                details={`Dari ${invite.account?.owner?.name ?? "pengguna lain"} · ${ROLE_LABELS[invite.role]}`}
              />
            ))}
          </ListCard>
          <p className="text-sm text-muted-foreground">
            Buka tautan di email undangan untuk menerima aksesnya.
          </p>
        </>
      )}
    </div>
  );
}
