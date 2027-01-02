import { createElement } from "react";
import { categoryIcon } from "@/components/categories/categoryIcons";

/** A category's own icon and color, used wherever it stands for an entry. */
export function CategoryIcon({
  category,
}: {
  category?: { color: string; icon?: string | null };
}) {
  return (
    <span
      aria-hidden
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
      style={
        category
          ? { backgroundColor: `${category.color}1F`, color: category.color }
          : undefined
      }
    >
      {createElement(categoryIcon(category?.icon), { className: "h-[1.1rem] w-[1.1rem]" })}
    </span>
  );
}
