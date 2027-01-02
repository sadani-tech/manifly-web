"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ThumbsDown, ThumbsUp } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { feedbackApi, whatsappV2Api } from "@/lib/api";
import type { HelpArticle } from "@/lib/help-server";
import { showToast } from "@/store/toastStore";

export function HelpArticleView({ article }: { article: HelpArticle }) {
  const [sent, setSent] = useState(false);
  const [examples, setExamples] = useState<
    Array<{ name: string; title: string; examples: string[] }>
  >([]);

  useEffect(() => {
    if (!article.intents.length) return;
    whatsappV2Api
      .commands()
      .then((commands) =>
        setExamples(commands.filter((command) => article.intents.includes(command.name))),
      )
      .catch(() => undefined);
  }, [article.intents]);

  const vote = async (helpful: boolean) => {
    try {
      await feedbackApi.create({
        type: "help",
        area: "Help",
        message: helpful
          ? `Panduan ${article.slug} membantu pengguna.`
          : `Panduan ${article.slug} belum membantu pengguna.`,
        rating: helpful ? 5 : 2,
        source: "help",
        helpArticleSlug: article.slug,
        context: { route: `/help/${article.slug}`, appVersion: "2.0" },
      });
      setSent(true);
    } catch {
      showToast("Jawabanmu belum terkirim. Coba lagi.", { error: true });
    }
  };

  return (
    <article className="max-w-3xl space-y-4">
      <Link
        href="/help"
        className="focus-ring inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-semibold text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Semua panduan
      </Link>
      <PageHeader title={article.title} kicker={article.category} />
      <div className="mf-card rounded-2xl border border-border bg-card p-4 sm:p-6">
        <div className="prose-help [&>:first-child]:mt-0">
          {toBlocks(article.body).map((block, index) =>
            Array.isArray(block) ? (
              <ul key={index}>
                {block.map((item) => (
                  <li key={item}>{renderInline(item)}</li>
                ))}
              </ul>
            ) : block.startsWith("## ") ? (
              <h3 key={index}>{block.slice(3)}</h3>
            ) : (
              <p key={index}>{renderInline(block)}</p>
            ),
          )}
        </div>
        {examples.length > 0 ? (
          <section aria-label="Contoh di WhatsApp" className="mt-6 rounded-2xl bg-muted/60 p-4">
            <h3 className="font-bold">Lewat WhatsApp, kirim</h3>
            <dl className="mt-3 space-y-3">
              {examples.map((command) => (
                <div key={command.name}>
                  <dt className="text-sm text-muted-foreground">{command.title}</dt>
                  <dd className="mt-1 flex flex-wrap gap-2">
                    {command.examples.map((example) => (
                      <code key={example} className="whitespace-pre-line rounded-lg bg-card px-2.5 py-1.5 text-sm">
                        {example}
                      </code>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
        <div className="mt-6 flex min-h-11 flex-wrap items-center gap-3 border-t border-border/70 pt-5">
          {sent ? (
            <p role="status" className="text-sm">
              Terima kasih, jawabanmu membantu kami memperbaiki panduan ini.
            </p>
          ) : (
            <>
              <h3 className="text-sm font-semibold">Panduan ini membantu?</h3>
              <Button variant="outline" size="sm" onClick={() => void vote(true)}>
                <ThumbsUp className="h-4 w-4" /> Ya
              </Button>
              <Button variant="outline" size="sm" onClick={() => void vote(false)}>
                <ThumbsDown className="h-4 w-4" /> Belum
              </Button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

/** One entry per line; lines that start with "- " are collected into a list. */
function toBlocks(body: string): Array<string | string[]> {
  const blocks: Array<string | string[]> = [];
  for (const line of body.split(/\r?\n/)) {
    if (!line || line.startsWith("# ")) continue;
    const last = blocks[blocks.length - 1];
    if (!line.startsWith("- ")) blocks.push(line);
    else if (Array.isArray(last)) last.push(line.slice(2));
    else blocks.push([line.slice(2)]);
  }
  return blocks;
}

function renderInline(line: string) {
  return line.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g).map((part, index) => {
    const bold = part.match(/^\*\*(.+)\*\*$/);
    if (bold) return <strong key={index}>{bold[1]}</strong>;
    const code = part.match(/^`(.+)`$/);
    if (code) return <code key={index}>{code[1]}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link)
      return (
        <Link key={index} href={link[2]}>
          {link[1]}
        </Link>
      );
    return part;
  });
}
