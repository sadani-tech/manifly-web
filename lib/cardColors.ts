import type { CSSProperties } from "react";

/** Card surfaces from the Manifly palette, each with the ink that reads on it. */
export const CARD_COLORS = [
  { value: "#006ee9", label: "Biru", ink: "#ffffff" },
  { value: "#c9f45a", label: "Lime", ink: "#151515" },
  { value: "#e8a0ff", label: "Ungu", ink: "#151515" },
  { value: "#416d19", label: "Hijau", ink: "#ffffff" },
  { value: "#83e7ff", label: "Biru muda", ink: "#151515" },
  { value: "#151515", label: "Hitam", ink: "#ffffff" },
] as const;

export type CardColor = (typeof CARD_COLORS)[number];

export const NAVY_CARD: CardColor = CARD_COLORS[5];
/** Without black, for lists where black already means "done". */
export const BRIGHT_COLORS = CARD_COLORS.slice(0, 5);

/**
 * A color per id: the chosen one, or else the next of the palette. Pass the
 * items in an order of their own, such as by date, so that the colors do not
 * move when the list is sorted or filtered.
 */
export function assignColors(
  items: ReadonlyArray<{ id: string; color?: string | null }>,
  palette: readonly CardColor[] = CARD_COLORS,
): Map<string, CardColor> {
  const unique = [...new Map(items.map((item) => [item.id, item])).values()];
  return new Map(
    unique.map((item, index) => [
      item.id,
      CARD_COLORS.find((color) => color.value === item.color) ?? palette[index % palette.length],
    ]),
  );
}

/** Flat color with a soft light from the top, as on a printed card. */
export const cardSurface = ({ value, ink }: CardColor): CSSProperties => ({
  color: ink,
  backgroundColor: value,
  backgroundImage:
    ink === "#ffffff"
      ? "linear-gradient(160deg, rgba(255,255,255,.16), rgba(255,255,255,0) 45%, rgba(0,0,0,.16))"
      : "linear-gradient(160deg, rgba(255,255,255,.4), rgba(255,255,255,0) 55%)",
});
