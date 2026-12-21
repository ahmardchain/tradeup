"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Keypair } from "@solana/web3.js";
import { loadOrCreateBurner } from "@/lib/burner";
import { catalogById, formatUsd, RARITY_LABEL } from "@/lib/catalog";
import {
  attemptDuplicateSlot,
  attemptVrfSpoof,
  bootstrapSession,
} from "@/lib/chain";
import { computeTradeupTier, liveValueMicroUsd } from "@/lib/math";
import {
  PROGRAM_ID,
  SPOOF_REJECTION,
  VERIFIED_RECEIPT,
  VERIFIED_STEPS,
} from "@/lib/proof-data";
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

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <p className="pitch">
            <Link href="/">Tradeup</Link>
          </p>
          <h1 className="wordmark">Verify</h1>
          <p className="pitch">Proof beats claims. Recompute a receipt, or try to break the program.</p>
        </div>
        <div className="meta-row">
          <span className="pill mono">{PROGRAM_ID}</span>
          <Link className="pill" href="/">
            Play
          </Link>
        </div>
      </header>

      <div className="stack" style={{ marginTop: 22 }}>
        <section className="panel">
          <h2>Verified devnet lifecycle</h2>
          <ol className="steps">
            {VERIFIED_STEPS.map((step) => (
              <li key={step.signature}>
                <span>
                  {step.label}
                  {step.note ? <span className="status-line"> {step.note}</span> : null}
                </span>
                {step.explorer ? (
                  <a href={step.explorer} target="_blank" rel="noreferrer">
                    Explorer
                  </a>
                ) : (
                  <span className="mono">{step.signature.slice(0, 10)}…</span>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="panel">
          <h2>Receipts</h2>
          <div className="stack">
            {receipts.map((receipt, index) => {
              const output = catalogById(receipt.outputCatalogId);
              return (
                <article className="receipt" key={`${receipt.title}-${receipt.outputCardId}`}>
                  <h3>{receipt.title}</h3>
                  <p>
                    Inputs {receipt.inputSerials.slice(0, receipt.inputCount).join(", ")} · oracle{" "}
                    {receipt.oraclePriceSnapshot} · locked{" "}
                    {RARITY_LABEL[receipt.computedTier as 0 | 1 | 2 | 3 | 4]} · output{" "}
                    {output?.name ?? receipt.outputCatalogId} #{String(receipt.outputCardId).padStart(3, "0")}
                  </p>
                  <button className="ghost" type="button" onClick={() => setSelected(index)}>
                    Select for recompute
                  </button>
                </article>
              );
            })}
          </div>
          <button className="primary" type="button" onClick={onRecompute}>
            Recompute tier
          </button>
          {recomputed ? <p className="status-line">{recomputed}</p> : null}
        </section>

        <section className="panel">
          <h2>Try to break it</h2>
          <p className="status-line">
            These buttons send real transactions. The program must reject a duplicate slot and a VRF
            callback signed by anyone other than the MagicBlock identity PDA.
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button className="ghost" type="button" disabled={busy} onClick={() => runCheat("duplicate")}>
              Submit the same slot twice
            </button>
            <button className="ghost" type="button" disabled={busy} onClick={() => runCheat("spoof")}>
              Spoof the VRF callback
            </button>
          </div>
          {cheat ? <p className="status-line">{cheat}</p> : null}
          <p className="status-line">
            Recorded spoof rejection: {SPOOF_REJECTION.errorName} {SPOOF_REJECTION.errorNumber}. Expected
            identity {SPOOF_REJECTION.expectedIdentity}.
          </p>
        </section>
      </div>

      <footer className="footer-note">
        Cards are devnet test collectibles on Solana devnet and MagicBlock Ephemeral Rollups, not
        physical graded cards. Ephemeral Rollup signatures are real MagicBlock transactions; Solana
        Explorer links use cluster=devnet for base-layer signatures.
      </footer>
    </main>
  );
}
