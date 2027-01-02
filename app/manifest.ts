import type { MetadataRoute } from "next";

/**
 * Web App Manifest for Manifly.
 *
 * Served at `/manifest.webmanifest` by Next.js (App Router metadata convention).
 * The browser uses this file to enable "Add to Home Screen" / installability.
 *
 * Notes:
 * - `theme_color` matches the primary brand color (light mode). The actual
 *   address-bar tint can also be controlled per color-scheme via the
 *   `<meta name="theme-color">` tags in `app/layout.tsx`.
 * - `start_url` lands users on the dashboard (not the redirect at `/`).
 * - Both regular and `maskable` icons are provided so Android can render
 *   adaptive icons without an awkward letterboxed background.
 * - `share_target` registers the installed PWA as a system share target so
 *   users can share a receipt photo / PDF from any other app and have it
 *   land on `/import`. The action route accepts multipart/form-data and
 *   redirects to the import page with a session id.
 */

// `share_target` is a valid manifest member but not yet in Next.js'
// `MetadataRoute.Manifest` typings. We extend the return type locally so we
// keep type-safety on the rest of the manifest fields.
type ShareTarget = {
  action: string;
  method: "GET" | "POST";
  enctype?: string;
  params: {
    title?: string;
    text?: string;
    url?: string;
    files?: { name: string; accept: string[] }[];
  };
};

type ManifestWithShareTarget = MetadataRoute.Manifest & {
  share_target?: ShareTarget;
};

export default function manifest(): ManifestWithShareTarget {
  return {
    name: "Manifly",
    short_name: "Manifly",
    description: "Pelacak keuangan pribadi",
    // A stable id prevents the browser from treating a changed start URL as
    // a second installed app after a future PWA launch-route update.
    id: "/",
    start_url: "/dashboard",
    scope: "/",
    display_override: ["window-controls-overlay", "standalone"],
    display: "standalone",
    prefer_related_applications: false,
    orientation: "portrait-primary",
    background_color: "#f6f6f0",
    theme_color: "#C9F45A",
    categories: ["finance"],
    lang: "id-ID",
    dir: "ltr",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Catat cepat",
        short_name: "Catat",
        description: "Ketik, bicara, atau foto struk untuk mencatat transaksi",
        url: "/dashboard?catat=1&from=link",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        ],
      },
      {
        name: "Pindai struk",
        short_name: "Pindai",
        description: "Ubah foto struk menjadi catatan transaksi",
        url: "/import",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        ],
      },
      {
        name: "Analitik",
        short_name: "Analitik",
        description: "Lihat arah pengeluaran dan tren uangmu",
        url: "/analytics",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        ],
      },
    ],
    share_target: {
      action: "/api/share",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [
          {
            name: "file",
            accept: ["image/*", "application/pdf"],
          },
        ],
      },
    },
  };
}
