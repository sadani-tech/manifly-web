import * as XLSX from "xlsx";
import { entryTitle } from "@/hooks/useTransactions";
import type { Category, Transaction } from "@/lib/types";
import { tagLabel } from "@/lib/listing";
import { todayISO } from "@/lib/utils";

const COLUMNS = ["Tanggal", "Jenis", "Kategori", "Nominal", "Catatan", "Tag"] as const;

function buildRows(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
): (string | number)[][] {
  return transactions.map((tx) => {
    const category = categoriesById.get(tx.categoryId ?? "")?.name;
    return [
      tx.date,
      tx.type === "income" ? "Pemasukan" : "Pengeluaran",
      category ?? "Tanpa kategori",
      tx.type === "expense" ? -tx.amount : tx.amount,
      tx.notes ? entryTitle(tx, category) : "",
      (tx.tags ?? []).map(tagLabel).join(" "),
    ];
  });
}

const fileName = (extension: string) => `manifly-transaksi-${todayISO()}.${extension}`;

/** Trigger an .xlsx download of the supplied transactions. */
export function exportTransactionsToXLSX(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
): void {
  const total = (type: Transaction["type"]) =>
    transactions.reduce((sum, tx) => (tx.type === type ? sum + tx.amount : sum), 0);
  const income = total("income");
  const expense = total("expense");

  const ws = XLSX.utils.aoa_to_sheet([
    [...COLUMNS],
    ...buildRows(transactions, categoriesById),
    [],
    ["", "", "Total pemasukan", income],
    ["", "", "Total pengeluaran", -expense],
    ["", "", "Selisih", income - expense],
    ["", "", "Jumlah transaksi", transactions.length],
  ]);
  ws["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 14 }, { wch: 40 }, { wch: 24 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Transaksi");
  XLSX.writeFile(wb, fileName("xlsx"));
}

/** Trigger a CSV download of the supplied transactions. */
export function exportTransactionsToCSV(
  transactions: Transaction[],
  categoriesById: Map<string, Category>,
): void {
  const ws = XLSX.utils.aoa_to_sheet([[...COLUMNS], ...buildRows(transactions, categoriesById)]);
  const blob = new Blob([XLSX.utils.sheet_to_csv(ws)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName("csv");
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
