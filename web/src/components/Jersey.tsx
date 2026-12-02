"use client";

import { useId } from "react";
import { inkOn } from "@/lib/format";

type Props = {
  primary: string;
  secondary: string;
  size?: number;
  label?: string;
  /** Texte imprimé sur le torse (sigle du club ou numéro). */
  print?: string;
  /** Logo du club, brodé sur le cœur. */
  logo?: string | null;
};

const BODY = "M21 5 9 12 2 27l11 5 1-4v29a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V28l1 4 11-5-7-15-12-7c-3 5-17 5-22 0Z";

/** Maillot SVG paramétrable (couleurs issues de teams.kit_*_color) : col en V, coutures, bandes latérales, volume. */
export default function Jersey({ primary, secondary, size = 64, label, print, logo }: Props) {
  const id = useId().replace(/:/g, "");
  const ink = inkOn(primary);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label ?? "maillot"}
      className="shrink-0 drop-shadow-[0_6px_8px_rgb(0_0_0/0.45)]"
    >
      <defs>
        <clipPath id={`${id}-body`}>
          <path d={BODY} />
        </clipPath>
        {/* Volume du tissu : flancs dans l'ombre, torse éclairé */}
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.32" />
          <stop offset="0.22" stopColor="#000" stopOpacity="0.08" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="0.7" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id={`${id}-fall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      <path d={BODY} fill={primary} />

      <g clipPath={`url(#${id}-body)`}>
        {/* Bandes latérales et bas de manches à la couleur secondaire */}
        <path d="M14.6 31 15 60M49.4 31 49 60" stroke={secondary} strokeWidth="2.4" />
        <path d="m2.5 25.8 11.2 5M61.5 25.8l-11.2 5" stroke={secondary} strokeWidth="3.6" />
        {/* Coutures raglan */}
        <path d="M22.5 6.5 14.2 29M41.5 6.5l8.3 22.5" stroke="#fff" strokeOpacity="0.22" strokeWidth="0.8" strokeDasharray="1.6 1.2" />
        {/* Plis légers du tissu */}
        <path d="M20 47c3-2 6-2 9 0M36 52c3-2 6-2 8 0" fill="none" stroke="#000" strokeOpacity="0.16" strokeWidth="1" strokeLinecap="round" />
        {/* Ourlet */}
        <path d="M14 56.5h36" stroke="#000" strokeOpacity="0.18" strokeWidth="2" />
        <rect width="64" height="64" fill={`url(#${id}-shade)`} />
        <rect width="64" height="64" fill={`url(#${id}-fall)`} />
      </g>

      {/* Col en V : intérieur du maillot puis liseré */}
      <path d="M23.2 5.6 32 15.5l8.8-9.9c-2.6 1.6-5.6 2.3-8.8 2.3s-6.2-.7-8.8-2.3Z" fill="#000" opacity="0.35" />
      <path d="M21.6 5.2 32 16.6 42.4 5.2" fill="none" stroke={secondary} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />

      <path d={BODY} fill="none" stroke="rgb(255 255 255 / 0.38)" strokeWidth="1" strokeLinejoin="round" />

      {/* Écusson sur le cœur (à droite pour qui regarde le maillot) */}
      {logo && <image href={logo} x="37.5" y="18" width="9" height="9" preserveAspectRatio="xMidYMid meet" />}

      {print && (
        <text
          x="32"
          y={logo ? 44 : 42}
          textAnchor="middle"
          fontSize={print.length > 2 ? (logo ? 11 : 13) : logo ? 14 : 17}
          fontWeight="800"
          fontFamily="var(--font-sans)"
          fill={ink}
          fillOpacity="0.92"
        >
          {print}
        </text>
      )}
    </svg>
  );
}
