"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { SearchField } from "@/components/shared/ListControls";
import { buttonVariants } from "@/components/ui/button-variants";
import type { HelpArticle } from "@/lib/help-server";
import { matchesQuery } from "@/lib/listing";

const summaryOf = (article: HelpArticle) =>
  article.body
    .split("\n")
    .find((line) => line && !line.startsWith("#"))
    ?.replace(/`/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

export function HelpCenterClient({ articles }: { articles: HelpArticle[] }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(
    () =>
      articles.filter((article) =>
        matchesQuery(query, [
          article.title,
          article.category,
          article.keywords.join(" "),
          article.body,
        ]),
      ),
    [articles, query],
  );
  const categories = [...new Set(shown.map((article) => article.category))];

  return (
    <div className="space-y-5">
      <div className="max-w-xl">
        <SearchField
          label="Cari panduan"
          placeholder="Cari panduan"
          value={query}
          onChange={setQuery}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState
          title="Panduannya belum ada"
          description="Coba kata lain, atau tanyakan langsung ke kami."
          action={
            <Link href="/feedback" className={buttonVariants()}>
              Kirim pertanyaan
            </Link>
          }
        />
      ) : (
        <div className="gap-5 lg:columns-2">
          {categories.map((category) => (
            <section key={category} aria-label={category} className="mb-5 break-inside-avoid">
              <h3 className="mb-2 text-sm font-bold text-muted-foreground">{category}</h3>
              <ul className="mf-card divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card">
                {shown
                  .filter((article) => article.category === category)
                  .map((article) => (
                    <li key={article.slug}>
                      <Link
                        href={`/help/${article.slug}`}
                        className="focus-ring flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{article.title}</span>
                          <span className="line-clamp-1 text-sm text-muted-foreground">
                            {summaryOf(article)}
                          </span>
                        </span>
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-muted-foreground"
                          aria-hidden
                        />
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
