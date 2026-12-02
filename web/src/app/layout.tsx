import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import AppShell from "@/components/AppShell";
import "./globals.css";

// Inter sert de repli hors Apple ; sur iPhone, iPad et Mac l'app utilise la police système.
const inter = Inter({ variable: "--ff-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Fantasy Arti Street", template: "%s · Fantasy Arti Street" },
  description: "Compose ton équipe de 5 + 1 remplaçant et marque des points à chaque match de l'Arti Street League.",
  applicationName: "Fantasy Arti Street",
  appleWebApp: { capable: true, title: "Arti Street", statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0c0a12",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <div className="ambient" aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
