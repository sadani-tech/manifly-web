"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { CATEGORY_ICONS } from "@/components/categories/categoryIcons";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { CATEGORY_COLORS } from "@/lib/constants";
import type { Category, CategoryScope } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CategoryFormProps {
  initial?: Category;
  onSubmit: (values: {
    name: string;
    color: string;
    type: CategoryScope;
    icon: string;
  }) => Promise<void>;
  onCancel: () => void;
}

export const CategoryForm: React.FC<CategoryFormProps> = ({ initial, onSubmit, onCancel }) => {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[0]);
  const [type, setType] = useState<CategoryScope>(initial?.type ?? "expense");
  const [icon, setIcon] = useState(initial?.icon ?? "Tag");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Isi nama kategori.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), color, type, icon });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Gagal menyimpan kategori.");
      setSaving(false);
    }
  };

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      <Field label="Nama" htmlFor="cat-name" error={error}>
        <div className="flex items-center gap-3">
          <CategoryIcon category={{ color, icon }} />
          <Input
            id="cat-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            placeholder="Mis. belanja dapur"
            aria-invalid={!!error}
            autoFocus
          />
        </div>
      </Field>

      <Field label="Dipakai untuk">
        <Segmented
          label="Dipakai untuk"
          value={type}
          onChange={setType}
          options={[
            { value: "expense", label: "Pengeluaran" },
            { value: "income", label: "Pemasukan" },
            { value: "both", label: "Keduanya" },
          ]}
        />
      </Field>

      <Field label="Ikon">
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
          {CATEGORY_ICONS.map(({ name: iconName, label, icon: Icon }) => (
            <button
              key={iconName}
              type="button"
              onClick={() => setIcon(iconName)}
              aria-label={label}
              aria-pressed={icon === iconName}
              title={label}
              className={cn(
                "focus-ring flex h-11 items-center justify-center rounded-xl border-2 transition-colors",
                icon === iconName
                  ? "border-foreground bg-card text-foreground"
                  : "border-transparent bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4.5 w-4.5" />
            </button>
          ))}
        </div>
      </Field>

      <Field label="Warna">
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((option, index) => (
            <button
              key={option}
              type="button"
              onClick={() => setColor(option)}
              aria-label={`Warna ${index + 1}`}
              aria-pressed={color === option}
              className={cn(
                "focus-ring flex h-10 w-10 items-center justify-center rounded-full text-white transition-transform",
                color === option && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
              )}
              style={{ backgroundColor: option }}
            >
              {color === option ? <Check className="h-4 w-4" aria-hidden /> : null}
            </button>
          ))}
        </div>
      </Field>

      <FormActions
        onCancel={onCancel}
        submitting={saving}
        submitLabel={initial ? "Simpan" : "Tambah kategori"}
      />
    </form>
  );
};
