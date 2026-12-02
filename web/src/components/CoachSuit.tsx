"use client";

import { useId } from "react";
import { inkOn } from "@/lib/format";
import type { Team } from "@/lib/types";

const JACKET =
  "M20 6 10.5 9.8C7.6 11 5.9 13.4 5.4 16.6L3 56.5Q3 59.5 6 59.5h52q3 0 3-3L58.6 16.6c-.5-3.2-2.2-5.6-5.1-6.8L44 6Z";

/**
 * Tenue de l'entraîneur : costume sombre, chemise blanche, cravate aux couleurs du club
 * et écusson de l'équipe sur la poitrine. Même cadre 64 × 64 que le maillot des joueurs.
 */
export default function CoachSuit({ team, size = 64 }: { team: Team; size?: number }) {
  const id = useId().replace(/:/g, "");
  const tie = team.kit_primary_color;
  const square = team.kit_secondary_color;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={`Costume d'entraîneur, ${team.name}`}
      className="shrink-0 drop-shadow-[0_6px_8px_rgb(0_0_0/0.45)]"
    >
      <defs>
        <clipPath id={`${id}-jacket`}>
          <path d={JACKET} />
        </clipPath>
        <linearGradient id={`${id}-cloth`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.45" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.1" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* Veste */}
      <path d={JACKET} fill="#23212d" />
      <g clipPath={`url(#${id}-jacket)`}>
        {/* Manches */}
        <path d="M14.5 21c-1 12-1.2 25-.8 39M49.5 21c1 12 1.2 25 .8 39" fill="none" stroke="#000" strokeOpacity="0.45" strokeWidth="1" />
        {/* Fente et boutons */}
        <path d="M32.6 36v24" stroke="#000" strokeOpacity="0.5" strokeWidth="1" />
        <rect width="64" height="64" fill={`url(#${id}-cloth)`} />
      </g>

      {/* Chemise */}
      <path d="M23.5 6 32 31.5 40.5 6Z" fill="#f2f2f5" />
      {/* Cravate : nœud puis pan */}
      <path d="m30.3 10.2 1.7-1.2 1.7 1.2-.6 3.2h-2.2Z" fill={tie} />
      <path d="m30.3 10.2 1.7-1.2 1.7 1.2-.6 3.2h-2.2Z" fill="#000" opacity="0.22" />
      <path d="M30.8 13.4h2.4l1 14.6L32 31.2 29.8 28Z" fill={tie} />
      <path d="M32 13.4h1.2l1 14.6L32 31.2Z" fill="#000" opacity="0.15" />
      {/* Col de chemise */}
      <path d="m23.5 6 5 6.4L32 9.2Z M40.5 6l-5 6.4L32 9.2Z" fill="#fff" stroke="#c9c9d2" strokeWidth="0.5" strokeLinejoin="round" />

      {/* Revers */}
      <path d="M23.5 6 19.6 7.4l3.3 11.8-2.6 3.2L31 37.5l1-6Z" fill="#17161e" stroke="rgb(255 255 255 / 0.14)" strokeWidth="0.6" strokeLinejoin="round" />
      <path d="m40.5 6 3.9 1.4-3.3 11.8 2.6 3.2L33 37.5l-1-6Z" fill="#17161e" stroke="rgb(255 255 255 / 0.14)" strokeWidth="0.6" strokeLinejoin="round" />

      {/* Boutons */}
      <circle cx="34.4" cy="44" r="1.3" fill="#0d0c12" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.5" />
      <circle cx="34.4" cy="51" r="1.3" fill="#0d0c12" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.5" />

      {/* Poche de poitrine, liseré à la couleur secondaire du club */}
      <path d="M38 36.6h13" stroke={square} strokeOpacity="0.9" strokeWidth="1.1" strokeLinecap="round" />

      {/* Écusson du club sur la poitrine */}
      {team.logo_url ? (
        <image href={team.logo_url} x="37.5" y="22" width="14.5" height="14.5" preserveAspectRatio="xMidYMid meet" />
      ) : (
        <g>
          <path d="M44.5 24 40 25.5v4.3c0 3 2 4.8 4.5 6 2.5-1.2 4.5-3 4.5-6v-4.3Z" fill={tie} stroke="#fff" strokeOpacity="0.5" strokeWidth="0.5" />
          <text x="44.5" y="31.4" textAnchor="middle" fontSize="3.6" fontWeight="800" fill={inkOn(tie)} fontFamily="var(--font-sans)">
            {team.short_name}
          </text>
        </g>
      )}

      <path d={JACKET} fill="none" stroke="rgb(255 255 255 / 0.3)" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}
