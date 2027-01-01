"use client";

import { useState } from "react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { smartRulesApi, type ApiSmartRule } from "@/lib/api";
import type { Category } from "@/lib/types";

interface RuleFormProps {
  initial?: ApiSmartRule;
  categories: Category[];
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}

/** "If the note contains X, use category Y", read as one sentence. */
export function RuleForm({ initial, categories, onDone, onCancel }: RuleFormProps) {
  const [keyword, setKeyword] = useState(initial?.conditions.descriptionContains ?? "");
  const [categoryId, setCategoryId] = useState(initial?.actions.categoryId ?? "");
  const [errors, setErrors] = useState<{ keyword?: string; category?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const word = keyword.trim();
    const next = {
      ...(word ? {} : { keyword: "Isi kata yang dicari." }),
      ...(categoryId ? {} : { category: "Pilih kategori." }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const category = categories.find((option) => option.id === categoryId)?.name ?? "";
    // Keep a name the person chose; names made here follow the rule.
    const named = initial && !initial.name.includes(" → ");
    const data = {
      name: named ? initial.name : `${word} → ${category}`.slice(0, 100),
      conditions: { ...initial?.conditions, descriptionContains: word },
      actions: { ...initial?.actions, categoryId },
    };
    try {
      if (initial) await smartRulesApi.update(initial.id, data);
      else
        await smartRulesApi.create({ ...data, priority: 100, active: true, stopOnMatch: true });
      await onDone(initial ? "Aturan diperbarui" : "Aturan dibuat");
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : "Aturan gagal disimpan." });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Field
        label="Kalau catatan mengandung"
        htmlFor="rule-keyword"
        error={errors.keyword}
        hint="Huruf besar dan kecil dianggap sama."
      >
        <Input
          id="rule-keyword"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="Mis. gojek"
          maxLength={80}
          aria-invalid={!!errors.keyword}
        />
      </Field>
      <Field label="Masukkan ke kategori" htmlFor="rule-category" error={errors.category}>
        <Select
          id="rule-category"
          value={categoryId}
          onValueChange={setCategoryId}
          placeholder="Pilih kategori"
          options={categories.map((category) => ({
            value: category.id,
            label: category.name,
          }))}
        />
      </Field>
      {errors.form ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.form}
        </p>
      ) : null}
      <FormActions
        onCancel={onCancel}
        submitting={saving}
        submitLabel={initial ? "Simpan" : "Buat aturan"}
      />
    </form>
  );
}
