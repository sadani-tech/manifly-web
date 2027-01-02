"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  ArrowRightLeft,
  Check,
  LogOut,
  MailOpen,
  Pencil,
  Plus,
  Scale,
  Users,
} from "lucide-react";
import { BalanceForm } from "@/components/pockets/BalanceForm";
import { PocketForm } from "@/components/pockets/PocketForm";
import { SharePanel } from "@/components/pockets/SharePanel";
import { TransferForm } from "@/components/pockets/TransferForm";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  accountsApi,
  membershipApi,
  transfersApi,
  type ApiAccount,
  type ApiTransfer,
  type EffectiveEntitlement,
} from "@/lib/api";
import { formatDay, matchesQuery, relativeDay } from "@/lib/listing";
import { pocketBalance, pocketMoney, POCKET_TYPES, ROLE_LABELS } from "@/lib/pockets";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";
import { showToast } from "@/store/toastStore";
import { useTransactionStore } from "@/store/transactionStore";

type Sort = "default" | "balance" | "activity" | "name";
type Dialog =
  | { kind: "create" | "transfer"; pocket?: ApiAccount }
  | { kind: "edit" | "balance" | "share" | "archive" | "leave"; pocket: ApiAccount };

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "default", label: "Pocket utama dulu" },
  { value: "balance", label: "Saldo terbesar" },
  { value: "activity", label: "Terakhir dipakai" },
  { value: "name", label: "Nama A–Z" },
];

const COMPARE: Record<Sort, (a: ApiAccount, b: ApiAccount) => number> = {
  default: (a, b) =>
    Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name, "id"),
  balance: (a, b) => b.balance - a.balance,
  activity: (a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""),
  name: (a, b) => a.name.localeCompare(b.name, "id"),
};

// With fewer pockets than this, all of them are in view already.
const CONTROLS_FROM = 4;
const TRANSFERS_SHOWN = 5;

export default function PocketsPage() {
  const refreshActiveContext = useAccountStore((state) => state.fetchAccounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const setActiveAccount = useAccountStore((state) => state.setActiveAccount);
  const fetchTransactions = useTransactionStore((state) => state.fetchTransactions);

  const [pockets, setPockets] = useState<ApiAccount[] | null>(null);
  const [transfers, setTransfers] = useState<ApiTransfer[]>([]);
  const [showAllTransfers, setShowAllTransfers] = useState(false);
  const [limit, setLimit] = useState<EffectiveEntitlement | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("default");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  const load = useCallback(async () => {
    try {
      const [accountRows, transferRows] = await Promise.all([
        accountsApi.getAll(),
        transfersApi.getAll(),
      ]);
      setPockets(accountRows);
      setTransfers(transferRows);
      await refreshActiveContext();
    } catch (error) {
      setPockets((current) => current ?? []);
      showToast(error instanceof Error ? error.message : "Pocket belum bisa dimuat", {
        error: true,
      });
    }
  }, [refreshActiveContext]);

  useEffect(() => {
    void load();
    void membershipApi
      .entitlements()
      .then((snapshot) => setLimit(snapshot.entitlements["accounts.owned_active"] ?? null))
      .catch(() => undefined);
  }, [load]);

  const owned = useMemo(
    () =>
      (pockets ?? []).filter(
        (pocket) => pocket.ownership === "owned" && !pocket.archivedAt,
      ),
    [pockets],
  );
  const shared = useMemo(
    () => (pockets ?? []).filter((pocket) => pocket.ownership === "shared"),
    [pockets],
  );
  const arrange = (rows: ApiAccount[]) =>
    rows
      .filter((pocket) =>
        matchesQuery(query, [
          pocket.name,
          POCKET_TYPES[pocket.type].label,
          pocket.currency,
          pocket.owner?.name,
        ]),
      )
      .sort(COMPARE[sort]);

  const totals = useMemo(() => {
    const byCurrency = new Map<string, { assets: number; bills: number }>();
    for (const pocket of owned) {
      const total = byCurrency.get(pocket.currency) ?? { assets: 0, bills: 0 };
      if (pocket.type === "credit_card") total.bills += Math.abs(pocket.balance);
      else total.assets += pocket.balance;
      byCurrency.set(pocket.currency, total);
    }
    return [...byCurrency.entries()];
  }, [owned]);

  const activate = async (pocket: ApiAccount) => {
    if (pocket.id === activeAccountId) return;
    try {
      await setActiveAccount(pocket.id);
      showToast(`Pocket aktif: ${pocket.name}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal mengganti pocket", {
        error: true,
      });
    }
  };

  /** Close the dialog, then refresh everything the change touched. */
  const finish = async (message: string, affectsTransactions = false) => {
    close();
    showToast(message);
    await Promise.all([load(), affectsTransactions ? fetchTransactions() : undefined]);
  };

  const attempt = async (task: () => Promise<unknown>, message: string) => {
    try {
      await task();
      await finish(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Perubahan gagal", { error: true });
    }
  };

  const menuFor = (pocket: ApiAccount): MenuItem[] => {
    const use: MenuItem[] =
      pocket.id === activeAccountId
        ? []
        : [
            {
              label: "Jadikan aktif",
              icon: <Check className="h-4 w-4" />,
              onSelect: () => void activate(pocket),
            },
          ];
    if (pocket.ownership === "shared")
      return [
        ...use,
        ...(pocket.shareId
          ? [
              {
                label: "Tinggalkan pocket",
                icon: <LogOut className="h-4 w-4" />,
                destructive: true,
                onSelect: () => setDialog({ kind: "leave", pocket }),
              },
            ]
          : []),
      ];
    return [
      ...use,
      {
        label: "Transfer dari sini",
        icon: <ArrowRightLeft className="h-4 w-4" />,
        disabled: owned.length < 2,
        onSelect: () => setDialog({ kind: "transfer", pocket }),
      },
      {
        label: "Koreksi saldo",
        icon: <Scale className="h-4 w-4" />,
        onSelect: () => setDialog({ kind: "balance", pocket }),
      },
      {
        label: "Bagikan",
        icon: <Users className="h-4 w-4" />,
        onSelect: () => setDialog({ kind: "share", pocket }),
      },
      {
        label: "Ubah detail",
        icon: <Pencil className="h-4 w-4" />,
        onSelect: () => setDialog({ kind: "edit", pocket }),
      },
      ...(pocket.isDefault
        ? []
        : [
            {
              label: "Arsipkan",
              icon: <Archive className="h-4 w-4" />,
              destructive: true,
              onSelect: () => setDialog({ kind: "archive" as const, pocket }),
            },
          ]),
    ];
  };

  const renderPocket = (pocket: ApiAccount) => {
    const { icon: Icon, label } = POCKET_TYPES[pocket.type];
    const active = pocket.id === activeAccountId;
    return (
      <ListRow
        key={pocket.id}
        className={cn(
          "rounded-2xl border bg-card",
          active ? "border-foreground/70" : "border-border",
        )}
        onOpen={active || pocket.archivedAt ? undefined : () => void activate(pocket)}
        openLabel={`Jadikan ${pocket.name} pocket aktif`}
        icon={
          <span
            aria-hidden
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              active ? "bg-brand-lime text-brand-navy" : "bg-muted text-foreground",
            )}
          >
            <Icon className="h-[1.1rem] w-[1.1rem]" />
          </span>
        }
        title={pocket.name}
        details={
          <>
            {[
              active ? "Sedang dipakai" : null,
              pocket.isDefault ? "Utama" : null,
              label,
              pocket.currency === "IDR" ? null : pocket.currency,
              pocket.ownership === "shared"
                ? `milik ${pocket.owner?.name ?? "orang lain"}, ${ROLE_LABELS[pocket.role]}`
                : null,
              pocket.readOnly ? "hanya lihat" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            <span className="hidden sm:inline">
              {" · "}
              {pocket.lastActivityAt
                ? `terakhir ${relativeDay(pocket.lastActivityAt).toLowerCase()}`
                : "belum ada transaksi"}
            </span>
            {pocket.restrictionGraceEndsAt && !pocket.restrictedAt ? (
              <span className="block font-semibold text-amber-700 dark:text-amber-400">
                Pilih pocket yang dipertahankan sebelum{" "}
                {formatDay(pocket.restrictionGraceEndsAt)}
              </span>
            ) : null}
          </>
        }
        value={
          <>
            {pocket.type === "credit_card" ? (
              <span className="block text-xs font-medium text-muted-foreground">Tagihan</span>
            ) : null}
            <span className={cn(pocket.type !== "credit_card" && pocket.balance < 0 && "text-destructive")}>
              {pocketBalance(pocket)}
            </span>
          </>
        }
        actions={<Menu label={`Aksi untuk ${pocket.name}`} items={menuFor(pocket)} />}
      />
    );
  };

  const limitReached = limit?.upgradeRequired ?? false;
  const shownOwned = arrange(owned);
  const shownShared = arrange(shared);

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Tempat uangmu"
        title="Pocket"
        description="Pisahkan saldo, pindahkan uang, dan kelola bersama orang tepercaya."
        actions={
          <>
            <Button
              variant="outline"
              disabled={owned.length < 2}
              title={owned.length < 2 ? "Perlu minimal dua pocket" : undefined}
              onClick={() => setDialog({ kind: "transfer" })}
            >
              <ArrowRightLeft className="h-4 w-4" />
              Transfer
            </Button>
            <Button disabled={limitReached} onClick={() => setDialog({ kind: "create" })}>
              <Plus className="h-4 w-4" /> Tambah
            </Button>
          </>
        }
      />

      {limitReached ? (
        <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-sm">
          Batas pocket tercapai ({limit?.usage}/{limit?.limit}). Pocket yang ada tetap bisa
          dibaca dan ditransfer.{" "}
          <Link className="font-semibold underline underline-offset-4" href="/settings/membership">
            Lihat membership
          </Link>
        </p>
      ) : null}

      {totals.map(([currency, total]) => (
        <div key={currency} className="grid grid-cols-2 gap-3">
          <StatTile
            label={totals.length > 1 ? `Total saldo ${currency}` : "Total saldo"}
            value={pocketMoney(total.assets, currency)}
          />
          <StatTile label="Tagihan kartu kredit" value={pocketMoney(total.bills, currency)} />
        </div>
      ))}

      {owned.length + shared.length >= CONTROLS_FROM ? (
        <div className="flex items-center gap-2">
          <SearchField
            label="Cari pocket"
            placeholder="Cari nama atau jenis"
            value={query}
            onChange={setQuery}
          />
          <SortSelect value={sort} onChange={setSort} options={SORTS} />
        </div>
      ) : null}

      {pockets === null ? (
        <div role="status" aria-label="Memuat pocket" className="space-y-2">
          {[0, 1].map((key) => (
            <Skeleton key={key} className="h-16" />
          ))}
        </div>
      ) : (
        <>
          <section aria-label="Pocket milikmu">
            <h2 className="mb-2 text-lg font-bold">Milikmu</h2>
            {shownOwned.length > 0 ? (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:gap-3 lg:grid-cols-2">{shownOwned.map(renderPocket)}</ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {query ? `Tidak ada pocket “${query}”.` : "Belum ada pocket."}
              </p>
            )}
          </section>

          <section aria-label="Pocket bersama">
            <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Dibagikan ke kamu</h2>
              <Link
                href="/accounts/invitations"
                className="focus-ring -mr-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
              >
                <MailOpen className="h-4 w-4" /> Undangan
              </Link>
            </div>
            {shownShared.length > 0 ? (
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:gap-3 lg:grid-cols-2">
                {shownShared.map(renderPocket)}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                {query
                  ? `Tidak ada pocket “${query}”.`
                  : "Belum ada. Pocket yang dibagikan orang lain akan muncul di sini."}
              </p>
            )}
          </section>
        </>
      )}

      {transfers.length > 0 ? (
        <section aria-label="Riwayat transfer">
          <h2 className="mb-2 text-lg font-bold">Transfer terakhir</h2>
          <ListCard>
            {transfers
              .slice(0, showAllTransfers ? undefined : TRANSFERS_SHOWN)
              .map((transfer) => (
                <ListRow
                  key={transfer.id}
                  title={
                    <>
                      {transfer.sourceAccount?.name}{" "}
                      <ArrowRight className="-mt-0.5 inline h-3.5 w-3.5 text-muted-foreground" aria-label="ke" />{" "}
                      {transfer.destinationAccount?.name}
                    </>
                  }
                  details={[formatDay(transfer.date), transfer.notes].filter(Boolean).join(" · ")}
                  value={pocketMoney(transfer.sourceAmount, transfer.sourceAccount?.currency)}
                />
              ))}
          </ListCard>
          {transfers.length > TRANSFERS_SHOWN ? (
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => setShowAllTransfers((current) => !current)}
            >
              {showAllTransfers ? "Tampilkan lebih sedikit" : `Lihat semua ${transfers.length} transfer`}
            </Button>
          ) : null}
        </section>
      ) : null}

      <Modal open={dialog?.kind === "create"} onClose={close} title="Pocket baru">
        <PocketForm
          onSubmit={async (values) => {
            await accountsApi.create(values);
            await finish(`Pocket ${values.name} dibuat`);
          }}
          onCancel={close}
        />
      </Modal>
      <Modal open={dialog?.kind === "edit"} onClose={close} title="Ubah detail pocket">
        {dialog?.kind === "edit" ? (
          <PocketForm
            initial={dialog.pocket}
            onSubmit={async ({ name, type, currency }) => {
              await accountsApi.update(dialog.pocket.id, { name, type, currency });
              await finish("Perubahan tersimpan");
            }}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <Modal
        open={dialog?.kind === "balance"}
        onClose={close}
        title="Koreksi saldo"
        description={dialog?.pocket?.name}
      >
        {dialog?.kind === "balance" ? (
          <BalanceForm
            pocket={dialog.pocket}
            onSubmit={async (difference, reason) => {
              await accountsApi.adjust(dialog.pocket.id, difference, reason);
              await finish("Saldo dikoreksi", true);
            }}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <Modal open={dialog?.kind === "transfer"} onClose={close} title="Transfer antar-pocket">
        {dialog?.kind === "transfer" ? (
          <TransferForm
            pockets={owned}
            initialSourceId={
              dialog.pocket?.id ??
              owned.find((pocket) => pocket.id === activeAccountId)?.id
            }
            onDone={() => finish("Transfer tercatat", true)}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <Modal
        open={dialog?.kind === "share"}
        onClose={close}
        title="Bagikan pocket"
        description={dialog?.pocket?.name}
      >
        {dialog?.kind === "share" ? <SharePanel pocket={dialog.pocket} /> : null}
      </Modal>
      <ConfirmDialog
        open={dialog?.kind === "archive"}
        title={`Arsipkan ${dialog?.pocket?.name ?? "pocket"}?`}
        description="Pocket disembunyikan dan tidak bisa dipakai mencatat lagi. Transaksinya tetap tersimpan."
        confirmLabel="Arsipkan"
        destructive
        onConfirm={() => {
          if (dialog?.kind === "archive")
            void attempt(() => accountsApi.archive(dialog.pocket.id), "Pocket diarsipkan");
        }}
        onClose={close}
      />
      <ConfirmDialog
        open={dialog?.kind === "leave"}
        title={`Tinggalkan ${dialog?.pocket?.name ?? "pocket"}?`}
        description="Kamu tidak bisa melihatnya lagi kecuali diundang kembali."
        confirmLabel="Tinggalkan"
        destructive
        onConfirm={() => {
          if (dialog?.kind === "leave" && dialog.pocket.shareId) {
            const shareId = dialog.pocket.shareId;
            void attempt(() => accountsApi.leave(shareId), "Kamu keluar dari pocket");
          }
        }}
        onClose={close}
      />
    </div>
  );
}
