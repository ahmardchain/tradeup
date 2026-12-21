"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Keypair } from "@solana/web3.js";
import { CardArt } from "@/components/CardArt";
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
import { liveValueMicroUsd, oddsTable, quoteBundle, THRESHOLDS } from "@/lib/math";
import { fetchErOracle, type OracleTick } from "@/lib/oracle";
import { saveSessionReceipt } from "@/lib/receipts";
import { Connection } from "@solana/web3.js";

type Reveal = {
  card: CatalogCard;
  serial: number;
  tier: number;
  inputs: { card: CatalogCard; serial: number }[];
};

const STEPPER = ["Binder ready", "On rollup", "Tier locked", "VRF draw", "L1 commit"];

function shortKey(value: string) {
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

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
  const [phase, setPhase] = useState(0);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [drawInputs, setDrawInputs] = useState<{ card: CatalogCard; serial: number }[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState("");

  const refreshBinder = useCallback(async (wallet: Keypair, url: string) => {
    const { binder } = pdas(wallet.publicKey, 0n);
    const binderState = await readBinder(new Connection(url, "confirmed"), wallet, binder);
    setCards(binderState.cards.filter((card) => card.occupied));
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
  }, [refreshBinder]);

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
    const id = window.setTimeout(() => setFlipped(true), 900);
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

  const thresholds = lead ? THRESHOLDS[lead.rarity] : THRESHOLDS[0];
  const meterMax = Math.max(thresholds.shift * 1.25, bundleSum, 1);
  const needlePct = Math.min(100, (bundleSum / meterMax) * 100);
  const upgradePct = Math.min(100, (thresholds.upgrade / meterMax) * 100);
  const shiftPct = Math.min(100, (thresholds.shift / meterMax) * 100);

  const meterStatus = (() => {
    if (!lead || trayCards.length === 0) return "Slot 3 duplicate cards.";
    if (trayCards.length < 3) return `Add ${3 - trayCards.length} more card${trayCards.length === 2 ? "" : "s"} to lock a tier.`;
    if (!quote) return "Bundle is below the upgrade threshold.";
    if (!quote.shifted && quote.shiftThreshold !== quote.upgradeThreshold) {
      return `Locked tier: ${RARITY_LABEL[quote.outputTier as 0 | 1 | 2 | 3 | 4]}. Shift at ${formatUsd(quote.shiftThreshold)}.`;
    }
    return `Locked tier: ${RARITY_LABEL[quote.outputTier as 0 | 1 | 2 | 3 | 4]}.`;
  })();

  function stepperClass(index: number) {
    const done = [
      ready,
      ready,
      phase >= 1,
      phase >= 4,
      phase >= 5,
    ];
    const active = [
      !ready,
      ready && phase === 0,
      phase === 1,
      phase >= 1 && phase < 4,
      phase === 4,
    ];
    if (done[index]) return "done";
    if (active[index]) return "active";
    return "";
  }

  async function onCardClick(card: BinderCard) {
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
        await slotCard(payer, erUrl, card.index);
        setTray((current) => [...current, card.index]);
      }
    } catch (err) {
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
    setDrawing(true);
    setDrawInputs(inputs);
    setPhase(1);
    const localSteps: ChainStep[] = [...steps];
    try {
      setStatus("Locking the live ER oracle price and requesting MagicBlock VRF");
      const confirmed = await confirmTradeup(payer, erUrl, nonce);
      localSteps.push({ label: "Confirm trade-up", signature: confirmed.signature });
      setPhase(3);
      if (confirmed.callback) {
        localSteps.push({ label: "VRF callback", signature: confirmed.callback });
      }
      setPhase(4);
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
      setPhase(5);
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
      });
      setDrawing(false);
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
      setStatus("Trade-up committed. The new card is owned on Solana devnet.");
    } catch (err) {
      setDrawing(false);
      setError(err instanceof Error ? err.message : String(err));
      setStatus("Trade-up stopped");
    } finally {
      setBusy(false);
    }
  }

  async function onTradeAgain() {
    if (!payer) return;
    setBusy(true);
    setReveal(null);
    setDrawing(false);
    setPhase(0);
    setError("");
    try {
      const session = await bootstrapSession(payer, setStatus);
      setErUrl(session.erUrl);
      setNonce(session.nonce);
      setSteps(session.steps);
      await refreshBinder(payer, session.erUrl);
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

  const odds = quote ? oddsTable(quote.outputTier) : [];
  const vrfStep = steps.find((step) => step.label === "VRF callback");
  const commitStep = steps.find((step) => step.label === "Commit on Solana L1");
  const nextTier = thresholds.next as 0 | 1 | 2 | 3 | 4;
  const shiftTier = Math.min(4, thresholds.next + (thresholds.next < 4 ? 1 : 0)) as 0 | 1 | 2 | 3 | 4;

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <h1 className="wordmark">Tradeup</h1>
          <p className="pitch">
            Trade in 3–5 duplicate collectible cards for one rarer card you actually own on Solana.
          </p>
        </div>
        <div className="meta-row">
          <span className="pill">
            <span className="live-dot" />
            {ready ? "Live" : "Starting"} · Solana Devnet + MagicBlock ER
          </span>
          <span className="pill mono">
            SOL/USD {oracle ? `$${oracle.priceUsd.toFixed(2)}` : "—"} · ER oracle
          </span>
          {payer ? <span className="pill mono">{shortKey(payer.publicKey.toBase58())}</span> : null}
          <Link className="pill" href="/verify">
            Verify
          </Link>
        </div>
      </header>

      <div className="layout">
        <section className="binder-panel">
          <div className="binder-head">
            <h2>Your binder</h2>
            <p className="hint">Pick 3–5 duplicate cards</p>
          </div>
          <div className="binder-grid">
            {cards.map((card) => {
              const meta = catalogById(card.catalogId);
              if (!meta) return null;
              const value =
                oracle != null ? formatUsd(liveValueMicroUsd(meta.baseMicroUsd, oracle.priceE8)) : "—";
              const selected = tray.includes(card.index);
              const blocked = !selected && Boolean(lead) && lead?.id !== card.catalogId;
              return (
                <CardArt
                  key={`${card.index}-${card.serial}`}
                  card={meta}
                  serial={card.serial}
                  valueLabel={value}
                  tick={tick}
                  selected={selected}
                  dimmed={blocked}
                  disabled={!ready || busy || blocked}
                  onClick={() => onCardClick(card)}
                />
              );
            })}
          </div>
          {cards.length === 0 ? <p className="hint">{status}</p> : null}
        </section>

        <aside className="machine">
          <div className="machine-kicker">
            <span>Trade-up machine</span>
            <span>Duplicates only · 3–5 cards</span>
          </div>

          <div className="slots">
            {Array.from({ length: 5 }, (_, index) => {
              const slotted = trayCards[index];
              const meta = slotted ? catalogById(slotted.catalogId) : undefined;
              return (
                <div className="slot" key={`slot-${index}`}>
                  {slotted && meta ? (
                    <CardArt
                      card={meta}
                      serial={slotted.serial}
                      size="slot"
                      onClick={() => onCardClick(slotted)}
                    />
                  ) : (
                    <span>{index >= 3 ? "optional +boost" : "slot"}</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bundle-value">
            <strong>{formatUsd(bundleSum)}</strong>
            {tick ? <span className={`tick-arrow ${tick}`}>{tick === "up" ? "▲" : "▼"}</span> : null}
          </div>

          <div className="meter-track" aria-hidden="true">
            <div className="meter-zone" style={{ width: `${upgradePct}%`, background: "#4A5056" }} />
            <div
              className="meter-zone"
              style={{ width: `${Math.max(0, shiftPct - upgradePct)}%`, background: RARITY_PALETTE[nextTier].frame }}
            />
            <div
              className="meter-zone"
              style={{ width: `${Math.max(0, 100 - shiftPct)}%`, background: RARITY_PALETTE[shiftTier].frame }}
            />
            <div className={`meter-needle ${tick ? "pulse" : ""}`} style={{ left: `${needlePct}%` }} />
          </div>
          <div className="meter-labels">
            <span>{formatUsd(thresholds.upgrade)} {RARITY_LABEL[nextTier]}</span>
            <span>
              {thresholds.shift !== thresholds.upgrade
                ? `${formatUsd(thresholds.shift)} ${RARITY_LABEL[shiftTier]}`
                : "Mythic cap"}
            </span>
          </div>
          <p className="status-line">{meterStatus}</p>

          <p className="odds-label">Locked tier odds</p>
          {odds.length > 0 ? (
            <>
              <div className="odds-bar">
                {odds.map((row) => {
                  const meta = catalogById(row.id);
                  return (
                    <div
                      key={row.id}
                      className="odds-seg"
                      style={{
                        width: `${100 / odds.length}%`,
                        background: meta ? RARITY_PALETTE[meta.rarity].frame : "#4A5056",
                      }}
                    />
                  );
                })}
              </div>
              <div className="odds-legend">
                {odds.map((row) => {
                  const meta = catalogById(row.id);
                  if (!meta) return null;
                  return (
                    <div className="odds-item" key={row.id}>
                      <CardArt card={meta} serial={0} size="thumb" />
                      <span>
                        {row.name} {row.percent.toFixed(0)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="odds-note">Odds appear once 3 duplicates are slotted.</p>
          )}
          <p className="odds-note">Tier is locked by the formula. VRF picks which card in that tier.</p>

          <button
            className="keycap"
            type="button"
            disabled={!ready || busy || !quote || Boolean(reveal) || drawing}
            onClick={onConfirm}
          >
            Confirm trade-up
          </button>
          <button className="text-btn" type="button" onClick={onClear} disabled={!ready || busy || tray.length === 0}>
            Clear tray
          </button>
          {!quote ? <p className="status-line">Confirm unlocks at 3 duplicate cards.</p> : null}

          <ol className="stepper">
            {STEPPER.map((label, index) => (
              <li key={label} className={stepperClass(index)}>
                {label}
              </li>
            ))}
          </ol>

          <details className="trail">
            <summary>On-chain trail ({steps.length} txs)</summary>
            <ol>
              {steps.map((step) => (
                <li key={`${step.label}-${step.signature}`}>
                  <span>{step.label}</span>
                  {step.explorer ? (
                    <a href={step.explorer} target="_blank" rel="noreferrer">
                      {shortSig(step.signature)}
                    </a>
                  ) : (
                    <span className="mono">{shortSig(step.signature)}</span>
                  )}
                </li>
              ))}
            </ol>
          </details>

          <p className="status-line">{status}</p>
          {error ? <p className="status-line">{error}</p> : null}
        </aside>
      </div>

      <footer className="footer-note">
        Cards are devnet test collectibles running on Solana devnet and MagicBlock Ephemeral Rollups.
        They are not physical graded cards. Up to 98% of opened cards on on-chain gacha platforms are
        sold back immediately, a figure Collector Crypt’s CEO gave Barron’s. Tradeup replaces that
        instant dump with a provably fair trade-up.
      </footer>

      {drawing || reveal ? (
        <div className="reveal-stage" role="dialog" aria-modal="true" aria-label="Trade-up reveal">
          {reveal && flipped ? (
            <button className="skip" type="button" onClick={() => setFlipped(true)}>
              Skip
            </button>
          ) : null}
          <div className="reveal-inner">
            {reveal && flipped ? (
              <div
                className={`burst ${reveal.tier >= 4 ? "mythic" : reveal.tier >= 3 ? "epic" : ""}`}
                style={{ ["--burst" as string]: RARITY_PALETTE[reveal.card.rarity].frame }}
              />
            ) : null}
            {!reveal ? (
              <>
                <div className="draw-row">
                  {drawInputs.map((input) => (
                    <CardArt key={input.serial} card={input.card} serial={input.serial} size="mini" />
                  ))}
                </div>
                <div className="reveal-card-wrap">
                  <div className="wobble">
                    <CardArt
                      card={drawInputs[0]?.card ?? catalogById(1)!}
                      serial={0}
                      size="reveal"
                      faceDown
                    />
                  </div>
                </div>
                <div className="reveal-dock">
                  <p className="reveal-title">VRF drawing…</p>
                </div>
              </>
            ) : (
              <>
                <div className="reveal-card-wrap">
                  <div className={flipped ? "flip-in" : "wobble"}>
                    {flipped ? (
                      <CardArt
                        card={reveal.card}
                        serial={reveal.serial}
                        size="reveal"
                        valueLabel={
                          oracle ? formatUsd(liveValueMicroUsd(reveal.card.baseMicroUsd, oracle.priceE8)) : undefined
                        }
                      />
                    ) : (
                      <CardArt card={reveal.card} serial={reveal.serial} size="reveal" faceDown />
                    )}
                  </div>
                </div>
                {flipped ? (
                  <div className="reveal-dock">
                    <h2 className="reveal-title">
                      {RARITY_LABEL[reveal.tier as 0 | 1 | 2 | 3 | 4]} · {reveal.card.name} {formatSerial(reveal.serial)}
                    </h2>
                    <div className="reveal-chips">
                      <span className="chip">Tier locked: {RARITY_LABEL[reveal.tier as 0 | 1 | 2 | 3 | 4]}</span>
                      <span className="chip">Committed to Solana L1 ✓</span>
                    </div>
                    <div className="reveal-actions">
                      {vrfStep ? (
                        <span className="chip mono">VRF {shortSig(vrfStep.signature)}</span>
                      ) : null}
                      {commitStep?.explorer ? (
                        <a href={commitStep.explorer} target="_blank" rel="noreferrer">
                          Explorer proof
                        </a>
                      ) : null}
                      <Link href="/verify">Verify this trade-up</Link>
                      <button className="dock-primary" type="button" onClick={() => setReveal(null)}>
                        Add to binder
                      </button>
                      <button className="dock-primary" type="button" onClick={onTradeAgain} disabled={busy}>
                        Trade again
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="reveal-dock">
                    <p className="reveal-title">VRF drawing…</p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : null}
    </main>
  );
}
