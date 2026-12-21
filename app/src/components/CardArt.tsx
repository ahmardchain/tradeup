"use client";

import { CreatureArt } from "@/components/CreatureArt";
import {
  CatalogCard,
  RARITY_LABEL,
  RARITY_PALETTE,
  RARITY_SYMBOL,
  formatSerial,
} from "@/lib/catalog";

export type CardSize = "binder" | "slot" | "thumb" | "reveal" | "mini";

export function CardArt({
  card,
  serial,
  valueLabel,
  tick,
  selected,
  dimmed,
  disabled,
  onClick,
  size = "binder",
  faceDown = false,
}: {
  card: CatalogCard;
  serial: number;
  valueLabel?: string;
  tick?: "up" | "down" | null;
  selected?: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  size?: CardSize;
  faceDown?: boolean;
}) {
  const palette = RARITY_PALETTE[card.rarity];
  const className = [
    "slab",
    `slab-${size}`,
    `rarity-${card.rarity}`,
    selected ? "selected" : "",
    dimmed ? "dimmed" : "",
    faceDown ? "face-down" : "",
    card.rarity >= 2 ? "foil" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const compact = size === "slot" || size === "thumb" || size === "mini";
  const body = faceDown ? (
    <div className="slab-back" aria-hidden="true">
      <span>TRADEUP</span>
    </div>
  ) : compact ? (
    <>
      <div className="slab-label compact-label" style={{ background: palette.frame, color: card.rarity === 4 ? "#1B1914" : "#FFFFFF" }}>
        <span>{RARITY_SYMBOL[card.rarity]}</span>
        {serial > 0 ? <span className="mono">{formatSerial(serial)}</span> : null}
      </div>
      <div className="slab-art" style={{ background: palette.art }}>
        <div className={`slab-pattern pattern-${card.rarity}`} />
        <CreatureArt kind={card.emblem} accent={palette.accent} />
      </div>
      <div className="slab-bar" style={{ background: palette.frame }} />
    </>
  ) : (
    <>
      <div className="slab-label" style={{ background: palette.frame, color: card.rarity === 4 ? "#1B1914" : "#FFFFFF" }}>
        <span>TRADEUP</span>
        <strong>{card.name}</strong>
        <span className="mono">{formatSerial(serial)}</span>
      </div>
      <div className="slab-rarity" style={{ color: palette.badge }}>
        <span>{RARITY_SYMBOL[card.rarity]}</span>
        <span>{RARITY_LABEL[card.rarity]}</span>
      </div>
      <div className="slab-art" style={{ background: palette.art }}>
        <div className={`slab-pattern pattern-${card.rarity}`} />
        {card.rarity >= 2 ? <div className="slab-sheen" /> : null}
        <CreatureArt kind={card.emblem} accent={palette.accent} />
      </div>
      <div className="slab-plate">
        <span>{card.name}</span>
        {valueLabel ? (
          <span className={`price-pill ${tick === "up" ? "tick-up" : ""} ${tick === "down" ? "tick-down" : ""}`}>
            {valueLabel}
          </span>
        ) : null}
      </div>
      <div className="slab-bar" style={{ background: palette.frame }} />
      {selected ? (
        <span className="slab-check" style={{ background: palette.frame }}>
          ✓
        </span>
      ) : null}
    </>
  );

  if (!onClick) {
    return (
      <article className={className} style={{ borderColor: faceDown ? "#1E2124" : palette.frame }}>
        {body}
      </article>
    );
  }

  return (
    <button
      type="button"
      className={className}
      style={{ borderColor: palette.frame }}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`${card.name} ${formatSerial(serial)}`}
    >
      {body}
    </button>
  );
}
