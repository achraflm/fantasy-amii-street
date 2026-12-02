"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "./Icons";

/** Panneau modal en verre : feuille qui monte du bas sur mobile, fenêtre centrée sur grand écran. */
export default function Sheet({
  title,
  onClose,
  children,
  tall = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  tall?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  // Rendu directement dans <body> : la feuille passe ainsi au-dessus de l'en-tête et de la barre d'onglets,
  // quel que soit l'endroit de l'écran qui l'ouvre.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal aria-label={title}>
      <button aria-label="Fermer" className="fade-in absolute inset-0 bg-black/55 backdrop-blur-[3px]" onClick={onClose} />
      <div
        className={`sheet-panel sheet-glass relative flex w-full max-w-lg flex-col rounded-t-[30px] md:rounded-[30px] ${
          tall ? "h-[90dvh] md:h-[80dvh]" : "max-h-[90dvh]"
        }`}
        style={{ paddingBottom: "var(--safe-bottom)" }}
      >
        <span aria-hidden className="mx-auto mt-2.5 h-[5px] w-10 rounded-full bg-white/25 md:hidden" />
        <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-3 md:pt-5">
          <h2 className="truncate text-[19px] font-bold tracking-tight">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/12 transition-transform active:scale-90"
          >
            <CloseIcon size={18} strokeWidth={2.4} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
