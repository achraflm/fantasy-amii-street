import { inkOn } from "@/lib/format";
import type { Team } from "@/lib/types";

/**
 * Écusson d'une équipe. Affiche le logo importé (`logo_url`) quand il existe ;
 * sinon un blason provisoire aux couleurs du club avec son sigle.
 */
export default function Crest({ team, size = 40 }: { team: Team; size?: number }) {
  if (team.logo_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- logos importés par les organisateurs
      <img
        src={team.logo_url}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="shrink-0 object-contain drop-shadow-[0_4px_6px_rgb(0_0_0/0.4)]"
      />
    );
  }
  const short = team.short_name;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="shrink-0 drop-shadow-[0_4px_6px_rgb(0_0_0/0.4)]">
      <path
        d="M24 3 6 8v15c0 11 7.500 17.500 18 22 10.500-4.500 18-11 18-22V8L24 3Z"
        fill={team.kit_primary_color}
        stroke="rgb(255 255 255 / 0.4)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path d="M24 3 6 8v6l18-5 18 5V8L24 3Z" fill={team.kit_secondary_color} />
      <path d="M24 3 6 8v15c0 11 7.500 17.500 18 22V3Z" fill="#000" opacity="0.1" />
      <text
        x="24"
        y="31"
        textAnchor="middle"
        fontSize={short.length > 3 ? 10 : 12.500}
        fontWeight="800"
        fontFamily="var(--font-sans)"
        fill={inkOn(team.kit_primary_color)}
      >
        {short}
      </text>
    </svg>
  );
}
