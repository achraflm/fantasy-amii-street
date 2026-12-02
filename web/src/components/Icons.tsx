import type { SVGProps } from "react";

type Props = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 22, children, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

export const HomeIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M3 11.5 12 4l9 7.5" />
    <path d="M5.5 10v9.5h13V10" />
  </Icon>
);
export const ShirtIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M8 3.5 3 6.5l1.8 4L7 9.6V20h10V9.6l2.2.9 1.8-4-5-3c-.6 1.6-2.2 2.4-4 2.4S8.600 5.100 8 3.500Z" />
  </Icon>
);
export const CalendarIcon = (p: Props) => (
  <Icon {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.500 10h17M8 3v4M16 3v4" />
  </Icon>
);
export const TrophyIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
    <path d="M7 6H4c0 3 1.500 4.500 3.500 4.500M17 6h3c0 3-1.500 4.500-3.500 4.500M12 14v4M8.500 20h7" />
  </Icon>
);
export const UserIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.500 20c1-3.500 4-5 7.500-5s6.500 1.500 7.500 5" />
  </Icon>
);
export const LockIcon = (p: Props) => (
  <Icon {...p}>
    <rect x="5" y="10.500" width="14" height="9.500" rx="2" />
    <path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" />
  </Icon>
);
export const SearchIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="11" cy="11" r="6.500" />
    <path d="m16 16 4.500 4.500" />
  </Icon>
);
export const PlusIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
export const CloseIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Icon>
);
export const BellIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2H4.500Z" />
    <path d="M10 20.500a2.200 2.200 0 0 0 4 0" />
  </Icon>
);
export const CheckIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m5 12.500 4.500 4.500L19 7.500" />
  </Icon>
);
export const SwapIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M7 4v15m0 0-3.500-3.500M7 19l3.500-3.500M17 20V5m0 0-3.500 3.500M17 5l3.500 3.500" />
  </Icon>
);
export const UploadIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 16V4m0 0L7.500 8.500M12 4l4.500 4.500M4 16v3.500h16V16" />
  </Icon>
);
export const UndoIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M8 5 4 9l4 4" />
    <path d="M4 9h10a5.500 5.500 0 0 1 0 11h-3" />
  </Icon>
);
export const ChevronIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m9 5 7 7-7 7" />
  </Icon>
);
export const DownloadIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 4v12m0 0-4.500-4.500M12 16l4.500-4.500M4 16v3.500h16V16" />
  </Icon>
);
export const ShieldIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M12 3.500 5 6v6c0 4.200 3 7 7 8.500 4-1.500 7-4.300 7-8.500V6l-7-2.500Z" />
  </Icon>
);
export const MinusIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M5 12h14" />
  </Icon>
);
export const ImageIcon = (p: Props) => (
  <Icon {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="3" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="m4.500 17 4.500-4 3.500 3 2.500-2 4.500 4" />
  </Icon>
);
export const GridIcon = (p: Props) => (
  <Icon {...p}>
    <rect x="4" y="4" width="7" height="7" rx="2" />
    <rect x="13" y="4" width="7" height="7" rx="2" />
    <rect x="4" y="13" width="7" height="7" rx="2" />
    <rect x="13" y="13" width="7" height="7" rx="2" />
  </Icon>
);
export const PulseIcon = (p: Props) => (
  <Icon {...p}>
    <path d="M3 12h4l2.500-6 4 12 2.500-6h5" />
  </Icon>
);
export const UsersIcon = (p: Props) => (
  <Icon {...p}>
    <circle cx="9" cy="8.500" r="3.500" />
    <path d="M2.500 19.500c.8-3 3.200-4.500 6.500-4.500s5.700 1.500 6.500 4.500M16 5.200a3.500 3.500 0 0 1 0 6.600M18.500 15.300c1.600.7 2.600 2 3 4.200" />
  </Icon>
);
export const StarIcon = (p: Props) => (
  <Icon {...p}>
    <path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8L12 3.500Z" />
  </Icon>
);
