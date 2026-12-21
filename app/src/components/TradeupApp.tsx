"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Keypair } from "@solana/web3.js";
import { CardArt } from "@/components/CardArt";
import { loadOrCreateBurner } from "@/lib/burner";
import {
  catalogById,
  formatUsd,
  RARITY_LABEL,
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
};

const STEP_LABELS = [
  "Delegated on ER",
  "Oracle snapshot locked",
  "VRF requested",
  "VRF fulfilled",
  "Committed to Solana L1",
];

export function TradeupApp() {
  const [payer, setPayer] = useState<Keypair | null>(null);
  const [erUrl, setErUrl] = useState("");
  const [nonce, setNonce] = useState(0n);
  const [cards, setCards] = useState<BinderCard[]>([]);
  const [tray, setTray] = useState<number[]>([]);
  const [oracle, setOracle] = useState<OracleTick | null>(null);
  const [status, setStatus] = useState("Opening a burner session");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<ChainStep[]>([]);
  const [phase, setPhase] = useState(0);
  const [reveal, setReveal] = useState<Reveal | null>(null);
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
        setStatus("Binder is live on the MagicBlock Ephemeral Rollup. Click three matching cards.");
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
    const tick = async () => {
      try {
        const next = await fetchErOracle(endpoint);
        if (!cancelled) setOracle(next);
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
    tick();
    const id = window.setInterval(tick, 2500);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [erUrl]);


  const trayCards = tray
    .map((index) => cards.find((card) => card.index === index))
    .filter((card): card is BinderCard => Boolean(card));

  const quote = useMemo(() => {
    if (!oracle || trayCards.length < 3) return null;
    const first = catalogById(trayCards[0].catalogId);
    if (!first) return null;
    if (trayCards.some((card) => card.catalogId !== first.id)) return null;
    return quoteBundle(first.id, trayCards.length, oracle.priceE8);
  }, [oracle, trayCards]);

  const meterMax = quote ? Math.max(quote.shiftThreshold, quote.sumMicroUsd) : 5_200_000;
  const meterPct = quote ? Math.min(100, (quote.sumMicroUsd / meterMax) * 100) : trayCards.length * 12;

  async function onCardClick(card: BinderCard) {
    if (!payer || !ready || busy) return;
    if (reveal) return;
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
    if (!payer || !quote || tray.length < 3) return;
    setBusy(true);
    setError("");
    setReveal(null);
    setPhase(1);
    const localSteps: ChainStep[] = [...steps];
    try {
      setStatus("Locking the live ER oracle price and requesting MagicBlock VRF");
      const confirmed = await confirmTradeup(payer, erUrl, nonce);
      localSteps.push({
        label: "Confirm trade-up",
        signature: confirmed.signature,
      });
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
      });
      saveSessionReceipt({
        player: payer.publicKey.toBase58(),
        inputCatalogId: trayCards[0].catalogId,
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
    setPhase(0);
    setError("");
    try {
      const session = await bootstrapSession(payer, setStatus);
      setErUrl(session.erUrl);
      setNonce(session.nonce);
      setSteps(session.steps);
      await refreshBinder(payer, session.erUrl);
      setReady(true);
      setStatus("Binder is live again. Click three matching cards.");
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
            <strong>{ready ? "Live" : "Starting"}</strong> · Solana Devnet + MagicBlock ER
          </span>
          <span className="pill">
            SOL/USD {oracle ? `$${oracle.priceUsd.toFixed(2)}` : "—"} · ER oracle
          </span>
          <Link className="pill" href="/verify">
            Verify
          </Link>
        </div>
      </header>

      <p className="how">
        Click three Harbor Finch or Copper Moth cards, watch the live value meter, then confirm. The
        tier is locked by the on-chain formula. MagicBlock VRF only chooses which card in that tier
        you receive.
      </p>

      <div className="layout">
        <section className="panel">
          <h2>Your binder</h2>
          <div className="binder-grid">
            {cards.map((card) => {
              const meta = catalogById(card.catalogId);
              if (!meta) return null;
              const value =
                oracle != null ? formatUsd(liveValueMicroUsd(meta.baseMicroUsd, oracle.priceE8)) : "—";
              const selected = tray.includes(card.index);
              const blocked =
                !selected &&
                trayCards.length > 0 &&
                trayCards[0].catalogId !== card.catalogId;
              return (
                <CardArt
                  key={`${card.index}-${card.serial}`}
                  card={meta}
                  serial={card.serial}
                  valueLabel={value}
                  selected={selected}
                  disabled={!ready || busy || blocked}
                  onClick={() => onCardClick(card)}
                />
              );
            })}
          </div>
          {cards.length === 0 ? <p className="status-line">{status}</p> : null}
        </section>

        <aside className="panel">
          <h2>Trade-up tray</h2>
          <div className="tray">
            {trayCards.length === 0 ? (
              <p className="status-line">No cards slotted. Duplicates only.</p>
            ) : (
              trayCards.map((card) => {
                const meta = catalogById(card.catalogId);
                if (!meta) return null;
                return (
                  <CardArt
                    key={`tray-${card.serial}`}
                    card={meta}
                    serial={card.serial}
                    compact
                    selected
                  />
                );
              })
            )}
          </div>

          <div className="meter">
            <h2>Live value meter</h2>
            <div className="meter-track" aria-hidden="true">
              <div className="meter-fill" style={{ width: `${meterPct}%` }} />
            </div>
            <div className="meter-marks">
              <span>{quote ? formatUsd(quote.sumMicroUsd) : "$0.00"}</span>
              <span>
                {quote
                  ? `${RARITY_LABEL[quote.outputTier as 0 | 1 | 2 | 3 | 4]}${quote.shifted ? " shift" : ""}`
                  : "Add 3 cards"}
              </span>
            </div>
            <p className="status-line">
              {quote
                ? `Upgrade at ${formatUsd(quote.upgradeThreshold)}. Tier shift at ${formatUsd(quote.shiftThreshold)}. A SOL tick can move a borderline bundle.`
                : "Values index off the live MagicBlock ER SOL/USD feed."}
            </p>
          </div>

          <table className="odds">
            <thead>
              <tr>
                <th>Locked tier odds</th>
                <th>Chance</th>
              </tr>
            </thead>
            <tbody>
              {quote ? (
                oddsTable(quote.outputTier).map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.percent.toFixed(0)}%</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={2}>Shown before you confirm.</td>
                </tr>
              )}
            </tbody>
          </table>

          <button
            className="primary"
            type="button"
            disabled={!ready || busy || !quote || Boolean(reveal)}
            onClick={onConfirm}
          >
            Confirm trade-up
          </button>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button className="ghost" type="button" onClick={onClear} disabled={!ready || busy || tray.length === 0}>
              Clear tray
            </button>
            {reveal ? (
              <button className="ghost" type="button" onClick={onTradeAgain} disabled={busy}>
                Trade again
              </button>
            ) : null}
          </div>

          {phase > 0 ? (
            <ol className="steps">
              {STEP_LABELS.map((label, index) => (
                <li key={label}>
                  <span>{phase > index ? label : `Waiting · ${label}`}</span>
                </li>
              ))}
            </ol>
          ) : null}

          {steps.length > 0 ? (
            <ol className="steps">
              {steps.map((step) => (
                <li key={`${step.label}-${step.signature}`}>
                  <span>{step.label}</span>
                  {step.explorer ? (
                    <a href={step.explorer} target="_blank" rel="noreferrer">
                      Explorer
                    </a>
                  ) : (
                    <span className="mono">{step.signature.slice(0, 8)}…</span>
                  )}
                </li>
              ))}
            </ol>
          ) : null}

          {reveal ? (
            <div className="reveal">
              <h2>Revealed card</h2>
              <div className="reveal-card">
                <CardArt card={reveal.card} serial={reveal.serial} />
              </div>
              <p className="status-line">
                {RARITY_LABEL[reveal.tier as 0 | 1 | 2 | 3 | 4]} locked before the VRF draw.
              </p>
            </div>
          ) : null}

          <p className="status-line">{status}</p>
          {error ? <p className="status-line">{error}</p> : null}
          {payer ? (
            <p className="mono" style={{ marginTop: 8 }}>
              Burner {payer.publicKey.toBase58()}
            </p>
          ) : null}
        </aside>
      </div>

      <footer className="footer-note">
        Cards are devnet test collectibles running on Solana devnet and MagicBlock Ephemeral Rollups.
        They are not physical graded cards. Up to 98% of opened cards on on-chain gacha platforms are
        sold back immediately, a figure Collector Crypt’s CEO gave Barron’s. Tradeup replaces that
        instant dump with a provably fair trade-up.
      </footer>
    </main>
  );
}
