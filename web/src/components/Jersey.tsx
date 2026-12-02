import { inkOn } from "@/lib/format";

type Props = {
  primary: string;
  secondary: string;
  size?: number;
  label?: string;
  /** Texte imprimé sur le torse (sigle du club ou numéro). */
  print?: string;
};

/** Maillot SVG paramétrable (couleurs issues de teams.kit_*_color). */
export default function Jersey({ primary, secondary, size = 64, label, print }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label ?? "maillot"}
      className="shrink-0 drop-shadow-[0_6px_8px_rgb(0_0_0/0.45)]"
    >
      <path
        d="M21 5 9 12 2 27l11 5 1-4v29a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V28l1 4 11-5-7-15-12-7c-3 5-17 5-22 0Z"
        fill={primary}
        stroke="rgb(255 255 255 / 0.35)"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* manches et col */}
      <path d="m4.500 25.500 9 4M59.500 25.500l-9 4" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
      <path d="M21 5c5 5 17 5 22 0" fill="none" stroke={secondary} strokeWidth="4" strokeLinecap="round" />
      {/* volume : ombre à gauche, reflet en haut */}
      <path d="M14 28v29a2 2 0 0 0 2 2h8V12Z" fill="#000" opacity="0.14" />
      <path d="M40 12 50 28v6L40 20Z" fill="#fff" opacity="0.14" />
      {print && (
        <text
          x="32"
          y="42"
          textAnchor="middle"
          fontSize={print.length > 2 ? 13 : 17}
          fontWeight="800"
          fontFamily="var(--font-sans)"
          fill={inkOn(primary)}
        >
          {print}
        </text>
      )}
    </svg>
  );
}
