"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CheckIcon, ChevronIcon } from "./Icons";

export interface SelectOption {
  value: string;
  label: string;
  /** Petit visuel à gauche du libellé (écusson d'équipe, par exemple). */
  icon?: ReactNode;
}

interface Place {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

const GAP = 6;
const MARGIN = 12;

/**
 * Menu déroulant en verre, à la place du <select> natif dont la liste ne se stylise pas.
 * La liste est rendue dans <body> en position fixe : elle passe au-dessus des feuilles et n'est pas rognée par leur défilement.
 */
export default function Select({
  value,
  onChange,
  options,
  label,
  className = "",
  size = "md",
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** Nom accessible du menu (lu par les lecteurs d'écran). */
  label: string;
  className?: string;
  /** « sm » : pastille compacte pour une barre de filtres ; « md » : champ de formulaire. */
  size?: "sm" | "md";
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [active, setActive] = useState(0);
  const open = place !== null;
  const selected = options.find((o) => o.value === value) ?? options[0];

  const measure = (): Place | null => {
    const box = trigger.current?.getBoundingClientRect();
    if (!box) return null;
    const width = Math.max(box.width, 240);
    const left = Math.min(Math.max(MARGIN, box.left), window.innerWidth - width - MARGIN);
    const below = window.innerHeight - box.bottom - GAP - MARGIN;
    const above = box.top - GAP - MARGIN;
    // Vers le bas par défaut, vers le haut s'il y a nettement plus de place au-dessus.
    return below >= 240 || below >= above
      ? { left, width, top: box.bottom + GAP, maxHeight: Math.min(360, below) }
      : { left, width, bottom: window.innerHeight - box.top + GAP, maxHeight: Math.min(360, above) };
  };

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setPlace(measure());
  };
  const hide = (refocus = true) => {
    setPlace(null);
    if (refocus) trigger.current?.focus();
  };
  const pick = (i: number) => {
    const option = options[i];
    if (option) onChange(option.value);
    hide();
  };

  // Ouvert : focus sur la liste, option choisie visible, fermeture au clic dehors et au redimensionnement.
  useEffect(() => {
    if (!open) return;
    list.current?.focus({ preventScroll: true });
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "center" });
    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!list.current?.contains(target) && !trigger.current?.contains(target)) setPlace(null);
    };
    const reflow = () => setPlace(measure());
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", reflow);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", reflow);
    };
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    // Échap ferme le menu sans fermer la feuille qui le contient.
    e.stopPropagation();
    if (e.key === "Escape") return hide();
    if (e.key === "Tab") return hide(false);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      return pick(active);
    }
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
      PageDown: Math.min(last, active + 8),
      PageUp: Math.max(0, active - 8),
    };
    if (e.key in moves) {
      e.preventDefault();
      return setActive(moves[e.key]);
    }
    // Saisie d'une lettre : saute à la prochaine option qui commence par elle.
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const letter = e.key.toLowerCase();
      const order = [...options.slice(active + 1), ...options.slice(0, active + 1)];
      const hit = order.find((o) => o.label.toLowerCase().startsWith(letter));
      if (hit) setActive(options.indexOf(hit));
    }
  };

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      show();
    }
  };

  const sm = size === "sm";

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${label} : ${selected?.label ?? ""}`}
        onClick={() => (open ? hide() : show())}
        onKeyDown={onTriggerKey}
        className={`flex items-center gap-2 text-left text-chalk transition-[box-shadow,transform] active:scale-[0.98] ${
          sm
            ? "h-9 rounded-full bg-white/10 pr-2.5 pl-3 text-xs font-semibold"
            : "min-h-[48px] w-full rounded-[16px] bg-black/28 px-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]"
        } ${open ? "shadow-[inset_0_0_0_1.5px_var(--color-marker)]" : ""} ${className}`}
      >
        {selected?.icon && !sm && <span className="shrink-0">{selected.icon}</span>}
        <span className="min-w-0 flex-1 truncate">{selected?.label}</span>
        <ChevronIcon size={sm ? 14 : 17} className={`shrink-0 text-dust transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`} />
      </button>

      {open &&
        createPortal(
          <ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${id}-${active}`}
            onKeyDown={onListKey}
            className="sheet-glass menu-in no-scrollbar fixed z-[60] overflow-y-auto rounded-[20px] p-1.5 outline-none"
            style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }}
          >
            {options.map((option, i) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  id={`${id}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => pick(i)}
                  className={`flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-[14px] px-3 text-sm transition-colors ${
                    i === active ? "bg-white/12" : ""
                  } ${isSelected ? "font-semibold text-chalk" : "text-chalk/85"}`}
                >
                  {option.icon && <span className="shrink-0">{option.icon}</span>}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {isSelected && <CheckIcon size={16} strokeWidth={3} className="shrink-0 text-marker" />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
