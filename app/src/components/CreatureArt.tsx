import type { CatalogCard } from "@/lib/catalog";

const INK = "#141618";

export function CreatureArt({ kind }: { kind: CatalogCard["emblem"] }) {
  switch (kind) {
    case "finch":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <ellipse cx="58" cy="70" rx="28" ry="22" fill="#F4F5F6" stroke={INK} strokeWidth="4" />
          <path d="M40 62 C28 48 34 30 52 34 C48 48 46 56 40 62Z" fill="#7B8791" stroke={INK} strokeWidth="4" />
          <circle cx="74" cy="48" r="16" fill="#F4F5F6" stroke={INK} strokeWidth="4" />
          <path d="M88 48 L108 42 L90 56Z" fill={INK} />
          <circle cx="78" cy="46" r="3" fill={INK} />
          <path d="M48 90 L42 104 M66 90 L70 104" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M34 74 C22 78 20 90 32 92" fill="none" stroke={INK} strokeWidth="4" />
        </svg>
      );
    case "moth":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <ellipse cx="38" cy="58" rx="22" ry="30" fill="#9AA5AE" stroke={INK} strokeWidth="4" />
          <ellipse cx="82" cy="58" rx="22" ry="30" fill="#9AA5AE" stroke={INK} strokeWidth="4" />
          <ellipse cx="38" cy="58" rx="8" ry="12" fill="#DCE2E7" />
          <ellipse cx="82" cy="58" rx="8" ry="12" fill="#DCE2E7" />
          <rect x="52" y="36" width="16" height="48" rx="8" fill={INK} />
          <path d="M54 36 C48 22 40 20 36 28 M66 36 C72 22 80 20 84 28" fill="none" stroke={INK} strokeWidth="3" />
          <circle cx="56" cy="46" r="2.5" fill="#F4F5F6" />
          <circle cx="64" cy="46" r="2.5" fill="#F4F5F6" />
        </svg>
      );
    case "heron":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path d="M46 96 L52 70 L70 70 L78 96" fill="#1F9A55" stroke={INK} strokeWidth="4" />
          <path d="M58 72 C58 48 70 40 78 28" fill="none" stroke={INK} strokeWidth="5" />
          <circle cx="82" cy="26" r="10" fill="#CFEFDC" stroke={INK} strokeWidth="4" />
          <path d="M90 26 L112 22 L92 34Z" fill={INK} />
          <circle cx="84" cy="24" r="2.4" fill={INK} />
          <path d="M40 58 C28 62 30 78 46 74" fill="#49BF7A" stroke={INK} strokeWidth="4" />
          <path d="M54 96 L50 108 M72 96 L78 108" stroke={INK} strokeWidth="4" />
        </svg>
      );
    case "fox":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path d="M28 78 L38 36 L54 58 L66 36 L78 58 L92 78 L78 96 L42 96Z" fill="#1F9A55" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M46 78 L60 88 L74 78 L60 70Z" fill="#F4F5F6" stroke={INK} strokeWidth="3" />
          <circle cx="50" cy="68" r="3" fill={INK} />
          <circle cx="70" cy="68" r="3" fill={INK} />
          <path d="M88 84 C104 78 108 96 92 100" fill="#49BF7A" stroke={INK} strokeWidth="4" />
        </svg>
      );
    case "crane":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <ellipse cx="62" cy="78" rx="26" ry="16" fill="#F4F5F6" stroke={INK} strokeWidth="4" />
          <path d="M70 70 C78 48 74 34 68 22" fill="none" stroke={INK} strokeWidth="5" />
          <circle cx="66" cy="20" r="8" fill="#CFEFDC" stroke={INK} strokeWidth="4" />
          <path d="M72 20 L96 16" stroke={INK} strokeWidth="4" />
          <path d="M48 78 C30 70 28 92 46 90" fill="#1F9A55" stroke={INK} strokeWidth="4" />
          <path d="M54 92 L50 110 M70 92 L76 110" stroke={INK} strokeWidth="4" />
          <circle cx="64" cy="18" r="2" fill={INK} />
        </svg>
      );
    case "lynx":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path d="M30 86 L34 48 L46 28 L54 48 L66 48 L74 28 L86 48 L90 86 L74 100 L46 100Z" fill="#2451D6" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M46 70 L60 82 L74 70" fill="#D6E1FF" stroke={INK} strokeWidth="3" />
          <circle cx="50" cy="62" r="3.2" fill="#F4F5F6" />
          <circle cx="70" cy="62" r="3.2" fill="#F4F5F6" />
          <circle cx="50" cy="62" r="1.4" fill={INK} />
          <circle cx="70" cy="62" r="1.4" fill={INK} />
          <path d="M40 40 L46 28 M80 40 L74 28" stroke={INK} strokeWidth="3" />
        </svg>
      );
    case "kite":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path d="M60 14 L98 58 L60 78 L22 58Z" fill="#2451D6" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M60 14 L60 78 M22 58 H98" stroke="#D6E1FF" strokeWidth="3" />
          <path d="M60 78 C52 92 70 96 58 110" fill="none" stroke={INK} strokeWidth="4" />
          <path d="M58 110 L50 104 M58 110 L66 106" stroke="#5C82F0" strokeWidth="3" />
          <circle cx="60" cy="46" r="6" fill="#F4F5F6" stroke={INK} strokeWidth="3" />
        </svg>
      );
    case "owl":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <ellipse cx="60" cy="68" rx="32" ry="30" fill="#7B2FBE" stroke={INK} strokeWidth="4" />
          <path d="M34 46 L42 28 L52 46 M68 46 L78 28 L86 46" fill="#7B2FBE" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <circle cx="46" cy="64" r="12" fill="#F4F5F6" stroke={INK} strokeWidth="3" />
          <circle cx="74" cy="64" r="12" fill="#F4F5F6" stroke={INK} strokeWidth="3" />
          <circle cx="46" cy="64" r="5" fill={INK} />
          <circle cx="74" cy="64" r="5" fill={INK} />
          <path d="M54 78 L60 86 L66 78" fill="#E6C453" stroke={INK} strokeWidth="3" />
          <path d="M40 92 Q60 102 80 92" fill="none" stroke="#A45FDC" strokeWidth="4" />
        </svg>
      );
    case "orchid":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path d="M60 58 C40 28 28 40 36 58 C20 62 28 86 48 74 C52 96 68 96 72 74 C92 86 100 62 84 58 C92 40 80 28 60 58Z" fill="#7B2FBE" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <circle cx="60" cy="62" r="10" fill="#E7D6F8" stroke={INK} strokeWidth="3" />
          <circle cx="60" cy="62" r="4" fill="#A45FDC" />
          <path d="M60 78 V108" stroke={INK} strokeWidth="4" />
          <path d="M60 96 C48 92 44 100 52 106" fill="#1F9A55" stroke={INK} strokeWidth="3" />
        </svg>
      );
    case "stag":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <path d="M38 40 L30 18 M38 40 L48 22 M34 32 L24 28 M82 40 L90 18 M82 40 L72 22 M86 32 L96 28" fill="none" stroke="#E6C453" strokeWidth="4" strokeLinecap="round" />
          <path d="M40 52 L48 40 L72 40 L80 52 L76 92 L44 92Z" fill="#C9A227" stroke="#F0D77A" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="52" cy="62" r="3" fill="#1B1914" />
          <circle cx="68" cy="62" r="3" fill="#1B1914" />
          <path d="M54 76 H66" stroke="#1B1914" strokeWidth="3" />
          <path d="M48 92 L44 108 M72 92 L78 108" stroke="#E6C453" strokeWidth="4" />
        </svg>
      );
    case "glass":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <ellipse cx="40" cy="60" rx="20" ry="28" fill="#F4F5F6" stroke={INK} strokeWidth="4" />
          <ellipse cx="80" cy="60" rx="20" ry="28" fill="#F4F5F6" stroke={INK} strokeWidth="4" />
          <path d="M40 40 V80 M80 40 V80 M28 60 H52 M68 60 H92" stroke="#7B8791" strokeWidth="3" />
          <rect x="52" y="38" width="16" height="46" rx="8" fill="#4B5560" stroke={INK} strokeWidth="3" />
          <path d="M54 38 C50 24 42 22 38 30 M66 38 C70 24 78 22 82 30" fill="none" stroke={INK} strokeWidth="3" />
        </svg>
      );
    case "koi":
      return (
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <ellipse cx="56" cy="62" rx="32" ry="18" fill="#1F9A55" stroke={INK} strokeWidth="4" />
          <path d="M86 62 L110 46 V78Z" fill="#49BF7A" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M48 46 C44 32 58 30 62 44" fill="#CFEFDC" stroke={INK} strokeWidth="3" />
          <circle cx="36" cy="58" r="3" fill={INK} />
          <path d="M44 70 C52 78 68 78 76 70" fill="none" stroke="#F4F5F6" strokeWidth="3" />
        </svg>
      );
  }
}
