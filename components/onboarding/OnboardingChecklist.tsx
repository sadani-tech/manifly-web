"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, Circle } from "lucide-react";
import { experienceApi, type OnboardingChecklist as Checklist } from "@/lib/api";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { cn } from "@/lib/utils";

const hrefOf = (href: string) => (href === "/settings/accounts" ? "/pockets" : href);

/** One line with the next step; the full list opens on request. */
export function OnboardingChecklist() {
  const [data, setData] = useState<Checklist | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    experienceApi
      .checklist()
      .then(setData)
      .catch(() => setData(null));
  }, []);
  if (!data || data.completed) return null;
  const next = data.steps.find((step) => !step.completed);

  return (
    <section
      aria-label="Langkah awal"
      className="rounded-2xl border border-border bg-card px-4 py-3"
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">
            <span className="text-muted-foreground">
              Langkah awal {data.completedCount}/{data.steps.length}
            </span>
            {next ? (
              <>
                <span className="text-muted-foreground"> · </span>
                <Link
                  href={hrefOf(next.href)}
                  className="focus-ring rounded font-bold underline-offset-4 hover:underline"
                >
                  {next.label} <ChevronRight className="-mt-0.5 inline h-4 w-4" />
                </Link>
              </>
            ) : null}
          </p>
          <ProgressBar
            ratio={data.completedCount / data.steps.length}
            label="Langkah awal yang selesai"
            className="mt-2 h-1.5"
          />
        </div>
        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-label={open ? "Sembunyikan semua langkah" : "Lihat semua langkah"}
          className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent"
        >
          <ChevronDown className={cn("h-5 w-5 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {open ? (
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-5">
          {data.steps.map((step) => (
            <li key={step.key}>
              <Link
                href={hrefOf(step.href)}
                className={cn(
                  "focus-ring flex min-h-11 items-center gap-2 rounded-xl bg-muted/60 px-3 text-sm font-semibold hover:bg-accent",
                  step.completed && "text-muted-foreground",
                )}
              >
                {step.completed ? (
                  <Check className="h-4 w-4 shrink-0 text-success" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                {step.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
