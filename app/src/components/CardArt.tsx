import { CatalogCard, RARITY_ACCENT, RARITY_LABEL, formatSerial } from "@/lib/catalog";

function Emblem({ kind, accent }: { kind: CatalogCard["emblem"]; accent: string }) {
  const stroke = accent;
  switch (kind) {
    case "finch":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="22" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M28 44 L40 24 L52 44 Z" fill="none" stroke={stroke} strokeWidth="1.2" />
          <circle cx="40" cy="40" r="3" fill={stroke} />
        </svg>
      );
    case "moth":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <ellipse cx="28" cy="40" rx="12" ry="18" fill="none" stroke={stroke} strokeWidth="1.2" />
          <ellipse cx="52" cy="40" rx="12" ry="18" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M40 22 V58" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case "heron":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <path d="M24 54 L40 20 L56 54" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M32 42 H48" stroke={stroke} strokeWidth="1.2" />
          <circle cx="40" cy="28" r="2.5" fill={stroke} />
        </svg>
      );
    case "fox":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <path d="M22 50 L30 24 L40 40 L50 24 L58 50 Z" fill="none" stroke={stroke} strokeWidth="1.2" />
          <circle cx="34" cy="42" r="1.6" fill={stroke} />
          <circle cx="46" cy="42" r="1.6" fill={stroke} />
        </svg>
      );
    case "crane":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <path d="M40 18 V58 M28 30 L40 18 L52 30 M26 58 H54" fill="none" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case "lynx":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <rect x="24" y="28" width="32" height="28" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M24 28 L32 18 L40 28 L48 18 L56 28" fill="none" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case "kite":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <path d="M40 16 L60 40 L40 64 L20 40 Z" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M40 16 V64 M20 40 H60" stroke={stroke} strokeWidth="1" />
        </svg>
      );
    case "owl":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="32" cy="38" r="8" fill="none" stroke={stroke} strokeWidth="1.2" />
          <circle cx="48" cy="38" r="8" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M24 52 Q40 62 56 52" fill="none" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case "orchid":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle cx="40" cy="40" r="6" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M40 18 C52 28 52 36 40 40 C28 36 28 28 40 18" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M40 62 C52 52 52 44 40 40 C28 44 28 52 40 62" fill="none" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case "stag":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <path d="M28 58 V36 L22 22 M28 36 L34 24 M52 58 V36 L58 22 M52 36 L46 24" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M28 46 H52" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case "glass":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <rect x="26" y="22" width="28" height="36" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M26 34 H54 M40 22 V58" stroke={stroke} strokeWidth="1" />
        </svg>
      );
    case "koi":
      return (
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <ellipse cx="38" cy="40" rx="18" ry="10" fill="none" stroke={stroke} strokeWidth="1.2" />
          <path d="M56 40 L66 32 V48 Z" fill="none" stroke={stroke} strokeWidth="1.2" />
          <circle cx="28" cy="38" r="1.5" fill={stroke} />
        </svg>
      );
  }
}

export function CardArt({
  card,
  serial,
  valueLabel,
  selected,
  disabled,
  onClick,
  compact,
}: {
  card: CatalogCard;
  serial: number;
  valueLabel?: string;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  compact?: boolean;
}) {
  const accent = RARITY_ACCENT[card.rarity];
  const body = (
    <>
      <div className="card-topline">
        <span>{formatSerial(serial)}</span>
        <span style={{ color: accent }}>{RARITY_LABEL[card.rarity]}</span>
      </div>
      <div className="card-emblem">
        <Emblem kind={card.emblem} accent={accent} />
      </div>
      <div className="card-name">{card.name}</div>
      {valueLabel ? <div className="card-value">{valueLabel}</div> : null}
      <div className="card-rule" style={{ background: accent }} />
    </>
  );

  if (!onClick) {
    return <article className={`collectible ${compact ? "compact" : ""} ${selected ? "selected" : ""}`}>{body}</article>;
  }

  return (
    <button
      type="button"
      className={`collectible ${compact ? "compact" : ""} ${selected ? "selected" : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
    >
      {body}
    </button>
  );
}
