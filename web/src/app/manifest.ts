import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fantasy Arti Street",
    short_name: "Arti Street",
    description: "Le fantasy football de l'Arti Street League, tournoi 5 contre 5.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1c1c1f",
    theme_color: "#1c1c1f",
    categories: ["sports", "games"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Mon équipe", url: "/equipe" },
      { name: "Matchs", url: "/matchs" },
      { name: "Classement", url: "/classement" },
    ],
  };
}
