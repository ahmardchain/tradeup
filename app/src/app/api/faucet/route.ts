import { NextResponse } from "next/server";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import fs from "fs";
import path from "path";

export const runtime = "nodejs";

const BASE_RPC = "https://api.devnet.solana.com";
const MIN_BALANCE = 0.08 * LAMPORTS_PER_SOL;
const FUND_LAMPORTS = 0.35 * LAMPORTS_PER_SOL;

function loadFaucet(): Keypair | null {
  const fromEnv = process.env.FAUCET_SECRET;
  if (fromEnv) {
    try {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fromEnv)));
    } catch {
      return null;
    }
  }
  const candidates = [
    path.join(process.cwd(), "..", ".keys", "faucet.json"),
    path.join(process.cwd(), ".keys", "faucet.json"),
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) {
      return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
    }
  }
  return null;
}

async function magicblockAirdrop(pubkey: string) {
  const res = await fetch("https://rpc.magicblock.app/devnet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "requestAirdrop",
      params: [pubkey, LAMPORTS_PER_SOL],
    }),
  });
  const body = await res.json();
  if (body.error) throw new Error(JSON.stringify(body.error));
  return body.result as string;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { pubkey?: string };
    if (!body.pubkey) {
      return NextResponse.json({ error: "pubkey required" }, { status: 400 });
    }
    const pubkey = new PublicKey(body.pubkey);
    const connection = new Connection(BASE_RPC, "confirmed");
    const balance = await connection.getBalance(pubkey);
    if (balance >= MIN_BALANCE) {
      return NextResponse.json({ balance, source: "existing" });
    }

    const faucet = loadFaucet();
    if (faucet) {
      const faucetBalance = await connection.getBalance(faucet.publicKey);
      if (faucetBalance > FUND_LAMPORTS + 5_000_000) {
        const tx = new Transaction().add(
          SystemProgram.transfer({
            fromPubkey: faucet.publicKey,
            toPubkey: pubkey,
            lamports: FUND_LAMPORTS,
          }),
        );
        const signature = await sendAndConfirmTransaction(connection, tx, [faucet]);
        const next = await connection.getBalance(pubkey);
        return NextResponse.json({ signature, balance: next, source: "faucet" });
      }
    }

    try {
      const signature = await magicblockAirdrop(pubkey.toBase58());
      await connection.confirmTransaction(signature, "confirmed");
      const next = await connection.getBalance(pubkey);
      return NextResponse.json({ signature, balance: next, source: "magicblock-airdrop" });
    } catch (airdropError) {
      const signature = await connection.requestAirdrop(pubkey, LAMPORTS_PER_SOL);
      await connection.confirmTransaction(signature, "confirmed");
      const next = await connection.getBalance(pubkey);
      return NextResponse.json({
        signature,
        balance: next,
        source: "devnet-airdrop",
        fallbackError: airdropError instanceof Error ? airdropError.message : String(airdropError),
      });
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "faucet failed" },
      { status: 500 },
    );
  }
}
