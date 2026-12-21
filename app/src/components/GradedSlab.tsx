"use client";

import { CreaturePoster } from "@/components/CreaturePoster";
import {
  CatalogCard,
  RARITY_LABEL,
  RARITY_PALETTE,
  formatSerial,
} from "@/lib/catalog";

export type SlabSize = "binder" | "slot" | "thumb" | "reveal" | "mini";

export function GradedSlab({
  card,
  serial,
  valueLabel,
  tick,
  selected,
  dimmed,
  disabled,
  onClick,
  onRemove,
  size = "binder",
  popping,
}: {
  card: CatalogCard;
  serial: number;
  valueLabel?: string;
  tick?: "up" | "down" | null;
  selected?: boolean;
  dimmed?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  size?: SlabSize;
  popping?: boolean;
}) {
  const palette = RARITY_PALETTE[card.rarity];
  const legendary = card.rarity === 4;
  const className = [
    "gs",
    size === "binder" || size === "slot" || size === "mini" ? "cmp sm" : "",
    size === "thumb" ? "thumb" : "",
    size === "reveal" ? "reveal" : "",
    `gs-${size}`,
    legendary ? "leg" : "",
    selected ? "selected" : "",
    dimmed ? "dimmed" : "",
    popping ? "pop" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const inner = (
    <>
      <div className="inner">
        <div className="cert">
          <span className="bl">
            TRADEUP <span>· S01</span>
          </span>
          {serial > 0 ? <span className="sn mono">{formatSerial(serial)}</span> : <span className="sn mono">#—</span>}
          <span className="rp" style={{ background: palette.badge, color: palette.badgeText }}>
            {RARITY_LABEL[card.rarity].toUpperCase()}
          </span>
        </div>
        <div className="win">
          <CreaturePoster emblem={card.emblem} />
        </div>
        <div className="plate">
          <div className="plate-copy">
            <div className="nm">{card.name}</div>
            <div className="st">S01 · {RARITY_LABEL[card.rarity]}</div>
          </div>
          {valueLabel ? (
            <div className={`val mono ${tick === "up" ? "tick-up" : ""} ${tick === "down" ? "tick-down" : ""}`}>
              {valueLabel}
            </div>
          ) : null}
        </div>
      </div>
      {onRemove ? (
        <span
          className="rm"
          role="button"
          tabIndex={0}
          aria-label={`Remove ${card.name} from tray`}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRemove();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              event.stopPropagation();
              onRemove();
            }
          }}
        >
          ×
        </span>
      ) : null}
    </>
  );

  if (!onClick) {
    return (
      <article className={className} aria-label={`${card.name} ${formatSerial(serial)}`}>
        {inner}
      </article>
    );
  }

  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`${card.name} ${formatSerial(serial)}`}
    >
      {inner}
    </button>
  );
}
