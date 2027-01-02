import Link from "next/link";
import { ArrowRight, Wallet } from "lucide-react";
import { TiltSurface } from "@/components/motion/TiltSurface";

interface BalanceHeroProps {
  balance: string;
  pocketName: string;
  transactionCount: number;
  loading?: boolean;
}

const Placeholder = ({ className }: { className: string }) => (
  <span className={`block animate-pulse rounded-lg bg-white/15 ${className}`}>
    <span className="sr-only">Memuat…</span>
  </span>
);

export const BalanceHero: React.FC<BalanceHeroProps> = ({
  balance,
  pocketName,
  transactionCount,
  loading,
}) => (
  <TiltSurface
    maxTilt={2.5}
    className="hero-vault h-full rounded-[1.75rem] border border-white/15 p-5 text-white sm:p-7"
  >
    <div className="finance-card-grid" />
    <div className="hero-vault-content flex h-full min-h-36 flex-col justify-between gap-5 sm:min-h-44">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-brand-navy">
          <Wallet className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs text-white/60">Saldo</p>
          <p className="truncate text-sm font-bold text-brand-lime">{pocketName}</p>
        </div>
      </div>
      <p
        data-numeric
        className="display-number break-words text-[clamp(2rem,8vw,3.5rem)] font-black leading-none"
      >
        {loading ? <Placeholder className="h-[1em] w-3/5" /> : balance}
      </p>
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-white/60">
          {loading ? <Placeholder className="h-4 w-20" /> : `${transactionCount} transaksi`}
        </span>
        <Link
          href="/analytics"
          className="focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-brand-navy transition-transform hover:-translate-y-0.5"
        >
          Lihat analitik <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  </TiltSurface>
);
