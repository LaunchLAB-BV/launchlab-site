import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Frendie – Leuke plannen. Nieuwe vrienden.",
    short_name: "Frendie",
    description: "Vind mensen die zin hebben om samen iets te doen.",
    start_url: "/ontdekken",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8fc",
    theme_color: "#6542d9",
    lang: "nl",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
