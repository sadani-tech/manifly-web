import type { Metadata } from 'next';
import { PricingGrid } from '@/components/public/PricingGrid';
import { PublicChrome } from '@/components/public/PublicChrome';
import { getPublicCatalog } from '@/lib/public-catalog';

export const metadata: Metadata = {
  title: 'Harga',
  description: 'Harga paket Manifly yang transparan.',
  alternates: { canonical: '/pricing' },
};

export default async function PricingPage() {
  const catalog = await getPublicCatalog();
  return (
    <PublicChrome>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto mb-12 max-w-3xl text-center">
          <p className="text-xs font-black uppercase tracking-[.18em] text-kicker">Harga</p>
          <h1 className="mt-3 text-4xl font-black tracking-[-.04em] sm:text-5xl">Mulai gratis. Tambah kapasitas saat perlu.</h1>
          <p className="mt-5 leading-7 opacity-65">Paket berbayar ditagih bulanan dan diperpanjang otomatis sampai dibatalkan. Totalnya selalu kamu lihat dulu sebelum membayar.</p>
        </div>
        <PricingGrid {...catalog} />
        <div className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-3">
          {[
            ['Aktivasi aman', 'Paket aktif setelah pembayaranmu terverifikasi.'],
            ['Ubah paket', 'Naik paket menagih total bulanan penuh tanpa kredit otomatis untuk sisa periode. Turun paket berlaku pada bulan berikutnya.'],
            ['Batalkan kapan saja', 'Perpanjangan berhenti, dan paketmu tetap aktif sampai akhir periode yang sudah dibayar.'],
          ].map(([title, body]) => <article key={title} className="rounded-2xl border border-black/10 p-5 dark:border-white/10"><h2 className="font-black">{title}</h2><p className="mt-2 text-sm leading-6 opacity-65">{body}</p></article>)}
        </div>
      </section>
    </PublicChrome>
  );
}
