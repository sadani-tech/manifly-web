"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, Loader2 } from "lucide-react";
import { Chip, ChipRow } from "@/components/shared/ListControls";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { planningAssistantApi, type PlanningAssistantAnswer } from "@/lib/api";

const EXAMPLES = [
  "Apa risiko terbesar 30 hari ke depan?",
  "Target mana yang paling realistis dikejar dulu?",
  "Langganan mana yang paling membebani?",
];

/** Ask a question about goals, forecast and subscriptions. */
export function AssistantCard({ available }: { available: boolean }) {
  const [question, setQuestion] = useState("");
  const [consent, setConsent] = useState(false);
  const [answer, setAnswer] = useState<PlanningAssistantAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const ask = async (event: React.FormEvent) => {
    event.preventDefault();
    setAsking(true);
    setError(null);
    try {
      setAnswer(await planningAssistantApi.ask(question.trim(), consent));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Asisten AI sedang tidak tersedia.");
    } finally {
      setAsking(false);
    }
  };

  return (
    <section
      aria-label="Asisten AI"
      className="mf-card min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"
    >
      <h3 className="flex items-center gap-2 text-lg font-bold tracking-[-0.015em]">
        <Bot className="h-5 w-5" aria-hidden /> Tanya asisten AI
        <span className="rounded-full bg-brand-lime px-2 py-0.5 text-xs font-bold text-brand-navy">
          Pro
        </span>
      </h3>
      {!available ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Tersedia di paket Pro. Fitur lain di halaman ini tetap bisa dipakai.{" "}
          <Link
            href="/settings/membership"
            className="font-semibold text-foreground underline underline-offset-4"
          >
            Lihat membership
          </Link>
        </p>
      ) : (
        <form onSubmit={ask} className="mt-3 space-y-3">
          <Textarea
            aria-label="Pertanyaan"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Tanyakan soal rencana keuanganmu"
          />
          {question ? null : (
            <ChipRow label="Contoh pertanyaan">
              {EXAMPLES.map((example) => (
                <Chip key={example} active={false} onClick={() => setQuestion(example)}>
                  {example}
                </Chip>
              ))}
            </ChipRow>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
            />
            Saya setuju ringkasan target, perkiraan saldo, langganan, dan kekayaan bersih dikirim ke
            penyedia AI untuk menjawab pertanyaan ini.
          </label>
          <Button type="submit" disabled={asking || !consent || !question.trim()}>
            {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bot className="h-4 w-4" />}
            Tanyakan
          </Button>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          {answer ? (
            <div aria-live="polite" className="rounded-xl bg-muted/50 p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{answer.answer}</p>
              <p className="mt-3 text-xs text-muted-foreground">{answer.disclosure}</p>
            </div>
          ) : null}
        </form>
      )}
    </section>
  );
}
