/** Plan limits in the order and words people see them. */
export const CAPABILITIES = [
  { key: "budgets.active", label: "Budget per bulan" },
  { key: "categories.custom_active", label: "Kategori buatan sendiri" },
  { key: "accounts.owned_active", label: "Pocket" },
  { key: "ai.assistant", label: "Asisten AI" },
  { key: "whatsapp.numbers", label: "Nomor WhatsApp" },
  { key: "whatsapp.chat_actions", label: "Catatan lewat WhatsApp" },
  { key: "whatsapp.voice_seconds", label: "Pesan suara" },
  { key: "whatsapp.proactive_deliveries", label: "Pesan otomatis" },
] as const;

export const capabilityLabel = (key: string) =>
  CAPABILITIES.find((capability) => capability.key === key)?.label ?? key.replace(/[._]/g, " ");

/** "20", "10 menit", "Tanpa batas", or whether the feature is included. */
export function capabilityValue(key: string, value: number): string {
  if (key === "ai.assistant") return value > 0 ? "Termasuk" : "Tidak ada";
  if (value < 0) return "Tanpa batas";
  if (key === "whatsapp.voice_seconds") return `${Math.floor(value / 60)} menit`;
  return value.toLocaleString("id-ID");
}
