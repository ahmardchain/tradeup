"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Keypair } from "@solana/web3.js";
import { CardArt } from "@/components/CardArt";
import { loadOrCreateBurner } from "@/lib/burner";
import { catalogById, formatUsd, RARITY_LABEL } from "@/lib/catalog";
import { attemptDuplicateSlot, attemptVrfSpoof, bootstrapSession } from "@/lib/chain";
import { computeTradeupTier, liveValueMicroUsd } from "@/lib/math";
import { PROGRAM_ID, SPOOF_REJECTION, VERIFIED_RECEIPT, VERIFIED_STEPS } from "@/lib/proof-data";
import { loadSessionReceipts, type SessionReceipt } from "@/lib/receipts";

type ReceiptView = {
  title: string;
  inputCatalogId: number;
  inputSerials: number[];
  inputCount: number;
  oraclePriceSnapshot: string;
  computedTier: number;
  outputCatalogId: number;
  outputCardId: number;
};

function recompute(receipt: ReceiptView) {
  const card = catalogById(receipt.inputCatalogId);
  if (!card) throw new Error("Unknown input card");
  const price = BigInt(receipt.oraclePriceSnapshot);
  const unit = liveValueMicroUsd(card.baseMicroUsd, price);
  const values = Array.from({ length: receipt.inputCount }, () => unit);
  return computeTradeupTier(card.rarity, values);
}

const LIFECYCLE = ["Binder ready", "On rollup", "Tier locked", "VRF draw", "L1 commit"];

export default function VerifyPage() {
  const [sessionReceipts, setSessionReceipts] = useState<SessionReceipt[]>([]);
  const [selected, setSelected] = useState(0);
  const [recomputed, setRecomputed] = useState<string>("");
  const [cheat, setCheat] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSessionReceipts(loadSessionReceipts());
  }, []);

  const receipts: ReceiptView[] = useMemo(() => {
    const verified: ReceiptView = {
      title: "Pre-verified devnet receipt",
      inputCatalogId: VERIFIED_RECEIPT.inputCatalogId,
      inputSerials: VERIFIED_RECEIPT.inputSerials,
      inputCount: VERIFIED_RECEIPT.inputCount,
      oraclePriceSnapshot: VERIFIED_RECEIPT.oraclePriceSnapshot,
      computedTier: VERIFIED_RECEIPT.computedTier,
      outputCatalogId: VERIFIED_RECEIPT.outputCatalogId,
      outputCardId: VERIFIED_RECEIPT.outputCardId,
    };
    const live = sessionReceipts.map((receipt, index) => ({
      title: `This session · receipt ${index + 1}`,
      inputCatalogId: receipt.inputCatalogId,
      inputSerials: receipt.inputSerials,
      inputCount: receipt.inputCount,
      oraclePriceSnapshot: receipt.oraclePriceSnapshot,
      computedTier: receipt.computedTier,
      outputCatalogId: receipt.outputCatalogId,
      outputCardId: receipt.outputCardId,
    }));
    return [...live, verified];
  }, [sessionReceipts]);

  const current = receipts[selected] ?? receipts[0];

  function onRecompute() {
    if (!current) return;
    try {
      const quote = recompute(current);
      const match = quote.outputTier === current.computedTier;
      setRecomputed(
        `${match ? "Match" : "Mismatch"}: formula locks ${RARITY_LABEL[quote.outputTier as 0 | 1 | 2 | 3 | 4]} from ${formatUsd(quote.sumMicroUsd)} at oracle snapshot ${current.oraclePriceSnapshot}. Receipt tier is ${RARITY_LABEL[current.computedTier as 0 | 1 | 2 | 3 | 4]}.`,
      );
    } catch (error) {
      setRecomputed(error instanceof Error ? error.message : String(error));
    }
  }

  async function runCheat(kind: "duplicate" | "spoof") {
    setBusy(true);
    setCheat("Preparing a live devnet session");
    try {
      const wallet: Keypair = loadOrCreateBurner();
      const session = await bootstrapSession(wallet, setCheat);
      if (kind === "duplicate") {
        const message = await attemptDuplicateSlot(wallet, session.erUrl);
        setCheat(`Rejected on-chain: ${message}`);
      } else {
        const message = await attemptVrfSpoof(wallet, session.nonce, session.erUrl);
        setCheat(`Rejected on-chain: ${message}`);
      }
    } catch (error) {
      setCheat(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  const cheatRejected = cheat.toLowerCase().includes("rejected");

  return (
    <main className="page verify-page">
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
            <span className="mono" style={{ fontWeight: 600 }}>
              {PROGRAM_ID.slice(0, 4)}…{PROGRAM_ID.slice(-4)}
            </span>
            <span className="sep">·</span>
            <span className="muted">Verify</span>
          </div>
        </div>
        <div className="top-right">
          <Link className="verify-link" href="/">
            Play
          </Link>
        </div>
      </header>

      <div className="verify-wrap">
        <h1 style={{ margin: "8px 0 0", fontSize: 30, letterSpacing: "-0.02em" }}>Verify a trade-up</h1>
        <p className="hint" style={{ marginTop: 8 }}>
          Proof beats claims. Recompute a receipt, or try to break the program.
        </p>

        <section className="verify-panel">
          <h2>Verified devnet lifecycle</h2>
          <ol className="stepper">
            {LIFECYCLE.map((label) => (
              <li key={label} className="done">
                {label}
              </li>
            ))}
          </ol>
          <details className="trail">
            <summary>On-chain trail ({VERIFIED_STEPS.length} txs)</summary>
            <ol>
              {VERIFIED_STEPS.map((step) => (
                <li key={step.signature}>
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
          </details>
        </section>

        <section className="verify-panel">
          <h2>Receipts</h2>
          {receipts.map((receipt, index) => {
            const input = catalogById(receipt.inputCatalogId);
            const output = catalogById(receipt.outputCatalogId);
            return (
              <article key={`${receipt.title}-${receipt.outputCardId}`} style={{ marginTop: 14 }}>
                <strong>{receipt.title}</strong>
                <div className="receipt-slabs">
                  {input
                    ? receipt.inputSerials.slice(0, receipt.inputCount).map((serial) => (
                        <CardArt key={`${receipt.title}-${serial}`} card={input} serial={serial} size="mini" />
                      ))
                    : null}
                  <span>→</span>
                  {output ? <CardArt card={output} serial={receipt.outputCardId} size="mini" /> : null}
                </div>
                <p className="hint">
                  Oracle {receipt.oraclePriceSnapshot} · locked {RARITY_LABEL[receipt.computedTier as 0 | 1 | 2 | 3 | 4]}
                </p>
                <button className="outline-btn" type="button" onClick={() => setSelected(index)}>
                  Select for recompute
                </button>
              </article>
            );
          })}
          <button className="keycap" type="button" onClick={onRecompute}>
            Recompute tier
          </button>
          {recomputed ? (
            <p className={`result-chip ${recomputed.startsWith("Match") ? "ok" : "bad"}`}>{recomputed}</p>
          ) : null}
        </section>

        <section className="verify-panel">
          <h2>Try to break it</h2>
          <p className="hint">
            These buttons send real transactions. The program must reject a duplicate slot and a VRF
            callback signed by anyone other than the MagicBlock identity PDA.
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button className="outline-btn" type="button" disabled={busy} onClick={() => runCheat("duplicate")}>
              Submit the same slot twice
            </button>
            <button className="outline-btn" type="button" disabled={busy} onClick={() => runCheat("spoof")}>
              Spoof the VRF callback
            </button>
          </div>
          {cheat ? <p className={`result-chip ${cheatRejected ? "ok" : "bad"}`}>{cheat}</p> : null}
          <p className="hint" style={{ marginTop: 10 }}>
            Recorded spoof rejection: {SPOOF_REJECTION.errorName} {SPOOF_REJECTION.errorNumber}. Expected
            identity {SPOOF_REJECTION.expectedIdentity}.
          </p>
        </section>

        <footer className="footer-note" style={{ marginLeft: 0, marginRight: 0 }}>
          Cards are devnet test collectibles on Solana devnet and MagicBlock Ephemeral Rollups, not
          physical graded cards. Ephemeral Rollup signatures are real MagicBlock transactions; Solana
          Explorer links use cluster=devnet for base-layer signatures.
        </footer>
      </div>
    </main>
  );
}
