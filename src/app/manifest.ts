import type { MetadataRoute } from "next";

/** PWA manifesti. Android uygulaması (TWA) da bu bilgileri ve ikonları kullanır. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lonca Online",
    short_name: "Lonca",
    description: "MMORPG klanları için lonca yönetim paneli",
    id: "/",
    start_url: "/loncalar",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0d12",
    theme_color: "#0b0d12",
    lang: "tr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
