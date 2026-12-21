"use client";

import { GradedSlab, type SlabSize } from "@/components/GradedSlab";
import type { CatalogCard } from "@/lib/catalog";

export type CardSize = SlabSize;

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
  if (faceDown) {
    return (
      <article className={`gs sealed gs-${size}`} aria-hidden="true">
        <div className="inner">
          <div className="cert">
            <span className="bl">
              TRADEUP <span>· S01</span>
            </span>
            <span className="sn mono">#???</span>
            <span className="rp" style={{ background: "#0F9D58", color: "#fff" }}>
              NEXT TIER
            </span>
          </div>
          <div className="win sealed-win">
            <span className="sealed-q">?</span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <GradedSlab
      card={card}
      serial={serial}
      valueLabel={valueLabel}
      tick={tick}
      selected={selected}
      dimmed={dimmed}
      disabled={disabled}
      onClick={onClick}
      size={size}
    />
  );
}
