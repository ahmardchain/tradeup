"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { GradedSlab } from "@/components/GradedSlab";
import { SealedPoster } from "@/components/CreaturePoster";
import { loadOrCreateBurner } from "@/lib/burner";
import {
  catalogById,
  formatSerial,
  formatUsd,
  RARITY_LABEL,
  RARITY_PALETTE,
  type CatalogCard,
} from "@/lib/catalog";
import {
  baseConnection,
  bootstrapSession,
  clearTray,
  commitAndUndelegate,
  confirmTradeup,
  pdas,
  readBinder,
  slotCard,
  unslotCard,
  type BinderCard,
  type ChainStep,
} from "@/lib/chain";
import { explorerTx } from "@/lib/constants";
import { liveValueMicroUsd, oddsTable, quoteBundle } from "@/lib/math";
import { fetchErOracle, type OracleTick } from "@/lib/oracle";
import { saveSessionReceipt } from "@/lib/receipts";
import { Connection } from "@solana/web3.js";

type Reveal = {
  card: CatalogCard;
  serial: number;
  tier: number;
  inputs: { card: CatalogCard; serial: number }[];
  inputValue: number;
};

type Flight = {
  card: CatalogCard;
  serial: number;
  valueLabel: string;
  from: DOMRect;
  to: DOMRect | null;
};

function shortSig(value: string) {
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function TradeupApp() {
  const [payer, setPayer] = useState<Keypair | null>(null);
  const [erUrl, setErUrl] = useState("");
  const [nonce, setNonce] = useState(0n);
  const [cards, setCards] = useState<BinderCard[]>([]);
  const [tray, setTray] = useState<number[]>([]);
  const [oracle, setOracle] = useState<OracleTick | null>(null);
  const [tick, setTick] = useState<"up" | "down" | null>(null);
  const [status, setStatus] = useState("Opening a burner session");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<ChainStep[]>([]);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [merging, setMerging] = useState(false);
  const [drawInputs, setDrawInputs] = useState<{ card: CatalogCard; serial: number }[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState("");
  const [burnerSol, setBurnerSol] = useState<number | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [popIndex, setPopIndex] = useState<number | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const binderRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const refreshBinder = useCallback(async (wallet: Keypair, url: string) => {
    const { binder } = pdas(wallet.publicKey, 0n);
    const binderState = await readBinder(new Connection(url, "confirmed"), wallet, binder);
    setCards(binderState.cards.filter((card) => card.occupied));
  }, []);

  const refreshBalance = useCallback(async (wallet: Keypair) => {
    try {
      const lamports = await baseConnection().getBalance(wallet.publicKey);
      setBurnerSol(lamports / LAMPORTS_PER_SOL);
    } catch {
      // Keep the last known balance.
    }
  }, []);

  useEffect(() => {
    const wallet = loadOrCreateBurner();
    setPayer(wallet);
    let cancelled = false;
    (async () => {
      try {
        const session = await bootstrapSession(wallet, (label) => {
          if (!cancelled) setStatus(label);
        });
        if (cancelled) return;
        setErUrl(session.erUrl);
        setNonce(session.nonce);
        setSteps(session.steps);
        await refreshBinder(wallet, session.erUrl);
        await refreshBalance(wallet);
        setReady(true);
        setStatus("Binder is live on the MagicBlock Ephemeral Rollup.");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err));
          setStatus("Session could not start");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshBinder, refreshBalance]);

  useEffect(() => {
    let cancelled = false;
    const endpoint = erUrl || "https://devnet-eu.magicblock.app/";
    const tickPrice = async () => {
      try {
        const next = await fetchErOracle(endpoint);
        if (cancelled) return;
        setOracle((prev) => {
          if (prev && next.priceE8 !== prev.priceE8) {
            setTick(next.priceE8 > prev.priceE8 ? "up" : "down");
          }
          return next;
        });
      } catch {
        try {
          const res = await fetch("/api/oracle", { cache: "no-store" });
          const body = await res.json();
          if (!cancelled && body.priceE8) {
            setOracle({
              priceE8: BigInt(body.priceE8),
              priceUsd: body.priceUsd,
              publishTime: body.publishTime,
              postedSlot: body.postedSlot,
              source: body.source,
            });
          }
        } catch {
          // Keep the last good tick.
        }
      }
    };
    tickPrice();
    const id = window.setInterval(tickPrice, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [erUrl]);

  useEffect(() => {
    if (!tick) return;
    const id = window.setTimeout(() => setTick(null), 400);
    return () => window.clearTimeout(id);
  }, [tick]);

  useEffect(() => {
    if (!reveal) {
      setFlipped(false);
      return;
    }
    const id = window.setTimeout(() => setFlipped(true), 420);
    return () => window.clearTimeout(id);
  }, [reveal]);

  const trayCards = tray
    .map((index) => cards.find((card) => card.index === index))
    .filter((card): card is BinderCard => Boolean(card));

  const lead = trayCards[0] ? catalogById(trayCards[0].catalogId) : undefined;

  const bundleSum = useMemo(() => {
    if (!oracle || !lead) return 0;
    return trayCards.length * liveValueMicroUsd(lead.baseMicroUsd, oracle.priceE8);
  }, [oracle, lead, trayCards.length]);

  const quote = useMemo(() => {
    if (!oracle || !lead || trayCards.length < 3) return null;
    if (trayCards.some((card) => card.catalogId !== lead.id)) return null;
    return quoteBundle(lead.id, trayCards.length, oracle.priceE8);
  }, [oracle, lead, trayCards]);

  const visibleSlots = Math.min(5, Math.max(3, tray.length >= 3 ? tray.length + (tray.length < 5 ? 1 : 0) : 3));
  const binderCards = cards.filter((card) => !tray.includes(card.index));

  const odds = quote ? oddsTable(quote.outputTier) : [];
  const rarityOdds = useMemo(() => {
    if (!quote) return [] as { rarity: 0 | 1 | 2 | 3 | 4; percent: number }[];
    return [{ rarity: quote.outputTier as 0 | 1 | 2 | 3 | 4, percent: 100 }];
  }, [quote]);

  async function onCardClick(card: BinderCard, source?: HTMLElement | null) {
    if (!payer || !ready || busy || reveal || drawing) return;
    const trayIndex = tray.indexOf(card.index);
    setBusy(true);
    setError("");
    try {
      if (trayIndex >= 0) {
        await unslotCard(payer, erUrl, trayIndex);
        setTray((current) => current.filter((index) => index !== card.index));
      } else {
        if (tray.length >= 5) throw new Error("The tray holds five cards");
        if (trayCards[0] && trayCards[0].catalogId !== card.catalogId) {
          throw new Error("Trade-up cards must be duplicates of the same catalog card");
        }
        const meta = catalogById(card.catalogId);
        const fromEl = source ?? binderRefs.current[card.index];
        const from = fromEl?.getBoundingClientRect();
        const dest = slotRefs.current[tray.length]?.getBoundingClientRect() ?? null;
        if (meta && from) {
          setFlight({
            card: meta,
            serial: card.serial,
            valueLabel: oracle ? formatUsd(liveValueMicroUsd(meta.baseMicroUsd, oracle.priceE8)) : "—",
            from,
            to: null,
          });
          window.requestAnimationFrame(() => {
            setFlight((current) => (current ? { ...current, to: dest } : current));
          });
        }
        await slotCard(payer, erUrl, card.index);
        setTray((current) => [...current, card.index]);
        setPopIndex(card.index);
        window.setTimeout(() => {
          setFlight(null);
          setPopIndex(null);
        }, 260);
      }
    } catch (err) {
      setFlight(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm() {
    if (!payer || !quote || tray.length < 3 || !lead) return;
    const inputs = trayCards.map((card) => ({
      card: catalogById(card.catalogId)!,
      serial: card.serial,
    }));
    setBusy(true);
    setError("");
    setReveal(null);
    setMerging(true);
    setDrawing(true);
    setDrawInputs(inputs);
    const localSteps: ChainStep[] = [...steps];
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 600));
      setStatus("Locking the live ER oracle price and requesting MagicBlock VRF");
      const confirmed = await confirmTradeup(payer, erUrl, nonce);
      localSteps.push({ label: "Confirm trade-up", signature: confirmed.signature });
      if (confirmed.callback) {
        localSteps.push({ label: "VRF callback", signature: confirmed.callback });
      }
      setStatus("VRF fulfilled. Committing the binder back to Solana devnet");
      const committed = await commitAndUndelegate(payer, erUrl, nonce);
      localSteps.push({ label: "Undelegate on ER", signature: committed.erSignature });
      if (committed.baseCommit) {
        localSteps.push({
          label: "Commit on Solana L1",
          signature: committed.baseCommit,
          explorer: explorerTx(committed.baseCommit),
        });
      }
      try {
        const base = baseConnection();
        const { binder } = pdas(payer.publicKey, nonce);
        const refreshed = await readBinder(base, payer, binder);
        setCards(refreshed.cards.filter((card) => card.occupied));
      } catch {
        // The reveal still stands if the L1 read lags the commit.
      }
      const output = catalogById(confirmed.receipt.outputCatalogId);
      if (!output) throw new Error("Unknown output card");
      setReveal({
        card: output,
        serial: confirmed.receipt.outputCardId,
        tier: confirmed.receipt.computedTier,
        inputs,
        inputValue: bundleSum,
      });
      setDrawing(false);
      setMerging(false);
      saveSessionReceipt({
        player: payer.publicKey.toBase58(),
        inputCatalogId: lead.id,
        inputSerials: confirmed.receipt.inputCardIds.slice(0, confirmed.receipt.inputCount),
        inputCount: confirmed.receipt.inputCount,
        oraclePriceSnapshot: confirmed.receipt.oraclePriceSnapshot.toString(),
        computedTier: confirmed.receipt.computedTier,
        outputCardId: confirmed.receipt.outputCardId,
        outputCatalogId: confirmed.receipt.outputCatalogId,
        timestamp: confirmed.receipt.timestamp.toString(),
        steps: localSteps,
      });
      setSteps(localSteps);
      setTray([]);
      setReady(false);
      setStatus("Trade-up committed. The new card is owned on Solana devnet.");
      if (payer) await refreshBalance(payer);
    } catch (err) {
      setDrawing(false);
      setMerging(false);
      setError(err instanceof Error ? err.message : String(err));
      setStatus("Trade-up stopped");
    } finally {
      setBusy(false);
    }
  }

  async function onTradeAgain() {
    if (!payer) return;
    setBusy(true);
    setReady(false);
    setReveal(null);
    setDrawing(false);
    setMerging(false);
    setError("");
    try {
      const session = await bootstrapSession(payer, setStatus);
      setErUrl(session.erUrl);
      setNonce(session.nonce);
      setSteps(session.steps);
      await refreshBinder(payer, session.erUrl);
      await refreshBalance(payer);
      setReady(true);
      setStatus("Binder is live again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  async function onClear() {
    if (!payer || !erUrl) return;
    setBusy(true);
    try {
      await clearTray(payer, erUrl);
      setTray([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const vrfStep = steps.find((step) => step.label === "VRF callback");
  const commitStep = steps.find((step) => step.label === "Commit on Solana L1");
  const nextTierLabel = quote ? RARITY_LABEL[quote.outputTier as 0 | 1 | 2 | 3 | 4] : "Next tier";

  return (
    <main className="page">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="bars" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          TRADEUP
        </Link>
        <div className="top-center">
          <div className="pill">
            <span className={`live-dot ${tick ? "tick" : ""}`} />
            <span className="mono" style={{ fontWeight: 600 }}>
              SOL {oracle ? `$${oracle.priceUsd.toFixed(2)}` : "—"}
            </span>
            <span className="sep">·</span>
            <span className="muted">Live ER Odds</span>
          </div>
        </div>
        <div className="top-right">
          <Link className="verify-link" href="/verify">
            Verify
          </Link>
          <div className="pill">
            <span className="muted">Burner</span>
            <span className="sep">·</span>
            <span className="mono" style={{ fontWeight: 600 }}>
              {burnerSol != null ? `${burnerSol.toFixed(2)} SOL` : "—"}
            </span>
          </div>
        </div>
      </header>

      <section className="tray">
        <div className="trayhead">
          <h1>Drop 3 cards in. Trade up for 1 better card.</h1>
          <div className="tray-meta">
            <strong>
              {tray.length} of {Math.max(3, tray.length)} slotted
            </strong>
            {" · "}
            <span className="mono">{formatUsd(bundleSum)}</span> total
          </div>
        </div>

        <div className={`eq ${merging ? "merging" : ""}`}>
          {Array.from({ length: visibleSlots }, (_, index) => {
            const slotted = trayCards[index];
            const meta = slotted ? catalogById(slotted.catalogId) : undefined;
            const mergeClass =
              merging && slotted
                ? index === 0
                  ? "merge-left"
                  : index === trayCards.length - 1
                    ? "merge-right"
                    : "merge-mid"
                : "";
            return (
              <div
                className={`slotwrap ${slotted ? "slot-card" : ""} ${mergeClass}`}
                key={`slot-${index}`}
                ref={(node) => {
                  slotRefs.current[index] = node;
                }}
              >
                <div className="slot-tag">{index >= 3 ? `Boost ${index - 2}` : `Slot ${index + 1}`}</div>
                {slotted && meta ? (
                  <GradedSlab
                    card={meta}
                    serial={slotted.serial}
                    size="slot"
                    valueLabel={
                      oracle ? formatUsd(liveValueMicroUsd(meta.baseMicroUsd, oracle.priceE8)) : "—"
                    }
                    tick={tick}
                    popping={popIndex === slotted.index}
                    onRemove={() => onCardClick(slotted)}
                    disabled={!ready || busy || drawing}
                  />
                ) : (
                  <div className="empty-slot">{index >= 3 ? "Optional" : "Empty"}</div>
                )}
              </div>
            );
          })}

          <div className="conn">
            <div className="conn-eq mono">{Math.max(tray.length, 3)} → 1</div>
            <svg width="60" height="20" viewBox="0 0 60 20" aria-hidden="true">
              <path
                d="M2 10 H52 M44 3 L52 10 L44 17"
                stroke="#111315"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="slotwrap">
            <div className="slot-tag">Outcome</div>
            <article className={`gs outcome-slab ${drawing ? "pulse" : ""}`}>
              <div className="inner">
                <div className="cert">
                  <span className="bl">
                    TRADEUP <span>· S01</span>
                  </span>
                  <span className="sn mono">#???</span>
                  <span className="rp" style={{ background: "#0F9D58", color: "#fff" }}>
                    {nextTierLabel.toUpperCase()}
                  </span>
                </div>
                <div className="win">
                  <SealedPoster uid="outcome-seal" />
                </div>
                <div className="outcome-odds">
                  {drawing ? (
                    <div className="draw-copy">
                      <span className="live-dot" />
                      MagicBlock VRF · Drawing…
                    </div>
                  ) : odds.length > 0 ? (
                    odds.map((row) => {
                      const meta = catalogById(row.id);
                      if (!meta) return null;
                      return (
                        <div className="row" key={row.id}>
                          <span style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 550 }}>
                            <b
                              className="swatch"
                              style={{ background: RARITY_PALETTE[meta.rarity].frame }}
                            />
                            {row.name}
                          </span>
                          <span className="mono" style={{ fontWeight: 650 }}>
                            {row.percent.toFixed(0)}%
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="row">
                      <span className="muted">Slot 3 duplicates</span>
                      <span className="mono">—</span>
                    </div>
                  )}
                </div>
              </div>
            </article>
          </div>
        </div>

        <div className="tray-bottom">
          <div className="odds-block">
            <div className="odds-kicker">Live odds</div>
            <div className="odds-bar">
              {rarityOdds.length > 0 ? (
                rarityOdds.map((row) => (
                  <div
                    key={row.rarity}
                    className="odds-seg"
                    style={{
                      width: `${row.percent}%`,
                      background: RARITY_PALETTE[row.rarity].frame,
                    }}
                  />
                ))
              ) : (
                <div className="odds-seg" style={{ width: "100%", background: "#E2E6EA" }} />
              )}
            </div>
            <div className="odds-legend">
              {odds.length > 0
                ? odds.map((row) => {
                    const meta = catalogById(row.id);
                    if (!meta) return null;
                    return (
                      <span className="item" key={row.id}>
                        <b className="swatch" style={{ background: RARITY_PALETTE[meta.rarity].frame }} />
                        <span className="muted">{row.name}</span>
                        <span className="mono" style={{ fontWeight: 600 }}>
                          {row.percent.toFixed(0)}%
                        </span>
                      </span>
                    );
                  })
                : (
                  <span className="muted">Odds appear once 3 duplicate cards are slotted.</span>
                )}
            </div>
            <div className="odds-note">Odds shift live with MagicBlock ER SOL/USD</div>
          </div>
          <button
            className={`trade-btn ${quote ? "ready" : ""}`}
            type="button"
            disabled={!ready || busy || !quote || Boolean(reveal) || drawing}
            onClick={onConfirm}
          >
            Trade Up Now <span style={{ fontSize: 20 }}>→</span>
          </button>
        </div>
      </section>

      {tray.length > 0 ? (
        <p className="status-line">
          <button className="outline-btn" type="button" onClick={onClear} disabled={!ready || busy || drawing}>
            Clear tray
          </button>
        </p>
      ) : null}
      <p className="status-line">{status}</p>
      {error ? <p className="status-line error">{error}</p> : null}

      <section className="binder">
        <div className="bhead">
          <div className="title">
            YOUR BINDER <span className="muted" style={{ fontWeight: 500 }}>({binderCards.length} CARDS)</span>
          </div>
          <div className="muted" style={{ fontSize: 13 }}>
            Click any card to slot it
          </div>
        </div>
        <div className="brow">
          {binderCards.map((card) => {
            const meta = catalogById(card.catalogId);
            if (!meta) return null;
            const value =
              oracle != null ? formatUsd(liveValueMicroUsd(meta.baseMicroUsd, oracle.priceE8)) : "—";
            return (
              <div
                key={`${card.index}-${card.serial}`}
                ref={(node) => {
                  binderRefs.current[card.index] = node;
                }}
              >
                <GradedSlab
                  card={meta}
                  serial={card.serial}
                  valueLabel={value}
                  tick={tick}
                  disabled={!ready || busy || drawing}
                  onClick={() => onCardClick(card, binderRefs.current[card.index])}
                  size="binder"
                />
              </div>
            );
          })}
        </div>
        {cards.length === 0 ? <p className="hint">{status}</p> : null}
      </section>

      <footer className="footer-note">
        Cards are devnet test collectibles running on Solana devnet and MagicBlock Ephemeral Rollups.
        They are not physical graded cards. Trade in 3–5 duplicates for one rarer card you own on-chain.
      </footer>

      {flight ? (
        <div
          className="fly-card"
          style={{
            left: (flight.to ?? flight.from).left,
            top: (flight.to ?? flight.from).top,
            width: (flight.to ?? flight.from).width,
            height: (flight.to ?? flight.from).height,
            transform: flight.to ? "scale(1.04)" : "scale(1.02)",
          }}
        >
          <GradedSlab
            card={flight.card}
            serial={flight.serial}
            valueLabel={flight.valueLabel}
            size="slot"
          />
        </div>
      ) : null}

      {drawing || reveal ? (
        <div className="reveal-stage" role="dialog" aria-modal="true" aria-label="Trade-up reveal">
          <div className="reveal-panel">
            <div className="flip-scene">
              <div className={`flip-card ${reveal && flipped ? "flipped" : ""}`}>
                <div className="flip-face">
                  <article className={`gs outcome-slab ${drawing ? "pulse" : ""}`} style={{ width: "100%", height: "100%" }}>
                    <div className="inner">
                      <div className="cert">
                        <span className="bl">
                          TRADEUP <span>· S01</span>
                        </span>
                        <span className="sn mono">#???</span>
                        <span className="rp" style={{ background: "#0F9D58", color: "#fff" }}>
                          SEALED
                        </span>
                      </div>
                      <div className="win">
                        <SealedPoster uid="reveal-seal" />
                      </div>
                    </div>
                  </article>
                </div>
                <div className="flip-face back">
                  {reveal ? (
                    <GradedSlab
                      card={reveal.card}
                      serial={reveal.serial}
                      size="reveal"
                      valueLabel={
                        oracle ? formatUsd(liveValueMicroUsd(reveal.card.baseMicroUsd, oracle.priceE8)) : undefined
                      }
                    />
                  ) : null}
                </div>
              </div>
            </div>
            <div className="reveal-copy">
              {!reveal ? (
                <>
                  <div className="kicker">VRF DRAW</div>
                  <h2>Drawing your next card</h2>
                  <p className="reveal-value muted">
                    {drawInputs.length} cards sliding in · MagicBlock VRF · Drawing…
                  </p>
                </>
              ) : (
                <>
                  <div
                    className="kicker"
                    style={{ color: RARITY_PALETTE[reveal.tier as 0 | 1 | 2 | 3 | 4].frame }}
                  >
                    {RARITY_LABEL[reveal.tier as 0 | 1 | 2 | 3 | 4].toUpperCase()}
                  </div>
                  <h2>
                    {reveal.card.name} <span className="mono">{formatSerial(reveal.serial)}</span>
                  </h2>
                  <div className="reveal-value">
                    <span className="mono" style={{ fontWeight: 650 }}>
                      {oracle ? formatUsd(liveValueMicroUsd(reveal.card.baseMicroUsd, oracle.priceE8)) : "—"}
                    </span>{" "}
                    <span className="muted">· was {formatUsd(reveal.inputValue)} in</span>
                  </div>
                  <div className="commit-pill">
                    <b>✓</b> Committed to Solana L1
                  </div>
                  <div className="reveal-actions">
                    <button className="btn-primary" type="button" onClick={() => void onTradeAgain()} disabled={busy}>
                      Add to Binder
                    </button>
                    <Link className="btn-ghost" href="/verify">
                      Verify Proof
                    </Link>
                    {commitStep?.explorer ? (
                      <a className="btn-ghost" href={commitStep.explorer} target="_blank" rel="noreferrer">
                        Explorer
                      </a>
                    ) : vrfStep ? (
                      <span className="btn-ghost">VRF {shortSig(vrfStep.signature)}</span>
                    ) : null}
                    <button className="btn-ghost" type="button" onClick={onTradeAgain} disabled={busy}>
                      Trade again
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
