"use client";

import type { ReactNode } from "react";
import { useAppState } from "@/lib/store";

/** N'affiche l'écran qu'une fois les données chargées côté client. */
export default function Ready({ children }: { children: ReactNode }) {
  const state = useAppState();
  if (!state || state.loading) {
    return (
      <div className="space-y-3 pt-4" aria-busy="true" aria-label="Chargement">
        <div className="h-28 animate-pulse rounded-[14px] bg-slab" />
        <div className="h-44 animate-pulse rounded-[14px] bg-slab" />
        <div className="h-44 animate-pulse rounded-[14px] bg-slab" />
      </div>
    );
  }
  return children;
}
