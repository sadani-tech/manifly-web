import type { CSSProperties } from "react";

export interface CardColor {
  value: string;
  label: string;
  /** The text color that reads on it. */
  ink: "#ffffff" | "#151515";
}

/** Card surfaces from the Manifly palette. */
export const CARD_COLORS: readonly CardColor[] = [
  { value: "#006ee9", label: "Biru", ink: "#ffffff" },
  { value: "#c9f45a", label: "Lime", ink: "#151515" },
  { value: "#e8a0ff", label: "Ungu", ink: "#151515" },
  { value: "#416d19", label: "Hijau", ink: "#ffffff" },
  { value: "#83e7ff", label: "Biru muda", ink: "#151515" },
  { value: "#151515", label: "Hitam", ink: "#ffffff" },
];

export const NAVY_CARD: CardColor = CARD_COLORS[5];
/** Without black, for lists where black already means "done". */
export const BRIGHT_COLORS = CARD_COLORS.slice(0, 5);

/** What pockets were saved with before colors could be chosen. */
const UNCHOSEN = "#84cc16";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The chosen color with a readable ink, or null when it is automatic. */
export function cardColor(value: string | null | undefined): CardColor | null {
  const hex = value?.toLowerCase();
  if (!hex || hex === UNCHOSEN || !/^#[0-9a-f]{6}$/.test(hex)) return null;
  const known = CARD_COLORS.find((color) => color.value === hex);
  if (known) return known;
  const light = luminance(hex);
  const onWhite = 1.05 / (light + 0.05);
  const onNavy = (light + 0.05) / (luminance("#151515") + 0.05);
  return { value: hex, label: "Warna sendiri", ink: onWhite > onNavy ? "#ffffff" : "#151515" };
}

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
      cardColor(item.color) ?? palette[index % palette.length],
    ]),
  );
}

/** Flat color with a soft light from the top, as on a printed card. */
export const cardSurface = ({ value, ink }: CardColor): CSSProperties => ({
  color: ink,
  backgroundColor: value,
  backgroundImage:
    ink === "#ffffff"
      ? // Light on top would wash out white text on a color of one's own.
        !CARD_COLORS.some((color) => color.value === value)
        ? "linear-gradient(160deg, rgba(0,0,0,0) 45%, rgba(0,0,0,.16))"
        : "linear-gradient(160deg, rgba(255,255,255,.16), rgba(255,255,255,0) 45%, rgba(0,0,0,.16))"
      : "linear-gradient(160deg, rgba(255,255,255,.4), rgba(255,255,255,0) 55%)",
});
