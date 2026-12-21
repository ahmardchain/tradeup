import type { ReactNode } from "react";
import type { CatalogCard } from "@/lib/catalog";

const INK = "#141618";
const PAPER = "#F4F5F6";
const GOLD = "#E6C453";
const GOLD_DEEP = "#C9A227";
const GOLD_LIGHT = "#F0D77A";
const OBSIDIAN = "#1B1914";

function Mark({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      {children}
    </svg>
  );
}

export function CreatureArt({
  kind,
  accent,
}: {
  kind: CatalogCard["emblem"];
  accent: string;
}) {
  switch (kind) {
    case "finch":
      return (
        <Mark>
          <path d="M14 86 L46 22 L60 48 L74 22 L106 86 L60 104Z" fill={INK} />
          <path d="M46 22 L60 48 L34 58Z" fill={accent} />
          <path d="M74 22 L60 48 L86 58Z" fill={PAPER} />
          <rect x="56" y="54" width="8" height="28" fill={accent} />
          <path d="M28 86 H92" stroke={PAPER} strokeWidth="4" />
        </Mark>
      );
    case "moth":
      return (
        <Mark>
          <path d="M60 14 L106 60 L60 106 L14 60Z" fill={INK} />
          <path d="M60 30 L90 60 L60 90 L30 60Z" fill={accent} />
          <path d="M60 44 L76 60 L60 76 L44 60Z" fill={INK} />
          <path d="M60 14 V106" stroke={PAPER} strokeWidth="3" />
        </Mark>
      );
    case "heron":
      return (
        <Mark>
          <path d="M24 100 L60 12 L96 100Z" fill={INK} />
          <path d="M60 12 L78 54 L60 46 L42 54Z" fill={accent} />
          <rect x="54" y="58" width="12" height="30" fill={PAPER} />
          <path d="M36 100 H84" stroke={accent} strokeWidth="6" />
        </Mark>
      );
    case "fox":
      return (
        <Mark>
          <path d="M18 92 L36 24 L60 50 L84 24 L102 92 L60 108Z" fill={INK} />
          <path d="M36 24 L60 50 L44 68Z" fill={accent} />
          <path d="M84 24 L60 50 L76 68Z" fill={accent} />
          <path d="M46 78 H74 L60 94Z" fill={PAPER} />
          <path d="M60 50 V78" stroke={PAPER} strokeWidth="3" />
        </Mark>
      );
    case "crane":
      return (
        <Mark>
          <rect x="54" y="12" width="12" height="84" fill={INK} />
          <path d="M16 56 H104 L60 96Z" fill={accent} />
          <path d="M32 40 H88" stroke={INK} strokeWidth="6" />
          <rect x="50" y="20" width="20" height="12" fill={PAPER} />
        </Mark>
      );
    case "lynx":
      return (
        <Mark>
          <path d="M22 96 V38 L38 16 L54 38 H66 L82 16 L98 38 V96 L60 110Z" fill={INK} />
          <path d="M36 50 L52 66 L36 82Z" fill={accent} />
          <path d="M84 50 L68 66 L84 82Z" fill={accent} />
          <path d="M60 44 V92" stroke={PAPER} strokeWidth="4" />
          <path d="M44 92 H76" stroke={PAPER} strokeWidth="4" />
        </Mark>
      );
    case "kite":
      return (
        <Mark>
          <path d="M60 8 L108 60 L60 112 L12 60Z" fill={INK} />
          <path d="M60 26 L90 60 L60 94 L30 60Z" fill={accent} />
          <path d="M60 42 L74 60 L60 78 L46 60Z" fill={PAPER} />
          <path d="M60 8 V112 M12 60 H108" stroke={INK} strokeWidth="3" />
        </Mark>
      );
    case "owl":
      return (
        <Mark>
          <circle cx="60" cy="60" r="42" fill={INK} />
          <circle cx="60" cy="60" r="30" fill="none" stroke={accent} strokeWidth="6" />
          <circle cx="60" cy="60" r="16" fill="none" stroke={PAPER} strokeWidth="4" />
          <rect x="54" y="54" width="12" height="12" fill={accent} />
        </Mark>
      );
    case "orchid":
      return (
        <Mark>
          <path d="M60 10 L74 46 L112 46 L82 68 L94 106 L60 82 L26 106 L38 68 L8 46 L46 46Z" fill={INK} />
          <circle cx="60" cy="60" r="14" fill={accent} />
          <rect x="54" y="54" width="12" height="12" fill={PAPER} />
        </Mark>
      );
    case "stag":
      return (
        <Mark>
          <path
            d="M32 48 L18 16 M32 48 L46 18 M26 32 L12 28 M88 48 L102 16 M88 48 L74 18 M94 32 L108 28"
            stroke={GOLD}
            strokeWidth="5"
            fill="none"
          />
          <path d="M34 54 H86 L78 104 H42Z" fill={GOLD_DEEP} />
          <path d="M46 72 H74" stroke={OBSIDIAN} strokeWidth="5" />
          <rect x="52" y="80" width="16" height="12" fill={GOLD_LIGHT} />
        </Mark>
      );
    case "glass":
      return (
        <Mark>
          <rect x="18" y="18" width="84" height="84" fill="none" stroke={INK} strokeWidth="6" />
          <rect x="34" y="34" width="52" height="52" fill="none" stroke={accent} strokeWidth="5" />
          <path d="M18 60 H102 M60 18 V102" stroke={INK} strokeWidth="3" />
          <rect x="50" y="50" width="20" height="20" fill={INK} />
        </Mark>
      );
    case "koi":
      return (
        <Mark>
          <path d="M12 60 L46 28 H80 L108 60 L80 92 H46Z" fill={INK} />
          <path d="M46 28 L64 60 L46 92Z" fill={accent} />
          <path d="M80 40 L100 60 L80 80" fill="none" stroke={accent} strokeWidth="4" />
          <rect x="28" y="54" width="12" height="12" fill={PAPER} />
        </Mark>
      );
  }
}
