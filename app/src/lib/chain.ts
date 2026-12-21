import { AnchorProvider, BN, Program } from "@anchor-lang/core";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { GetCommitmentSignature } from "@magicblock-labs/ephemeral-rollups-sdk";
import idl from "@/idl/tradeup.json";
import {
  BASE_RPC,
  EPHEMERAL_QUEUE,
  ER_FALLBACK,
  ER_VALIDATOR,
  PROGRAM_ID,
  ROUTER_RPC,
  SOL_USD_FEED,
  explorerTx,
} from "./constants";

export type BinderCard = {
  index: number;
  occupied: boolean;
  catalogId: number;
  serial: number;
  rarity: number;
};

export type ChainStep = {
  label: string;
  signature: string;
  explorer?: string;
};

type FetchedAccount = Record<string, unknown> & {
  cards: { occupied: boolean; catalogId: number; serial: number; rarity: number }[];
  nextSerial: number;
  tradeCount: { toString(): string };
  status: number;
  outputCardId: number;
  outputCatalogId: number;
  computedTier: number;
  oraclePriceSnapshot: { toString(): string };
  inputCardIds: number[];
  inputCount: number;
  timestamp: { toString(): string };
};

type MethodBuilder = {
  accounts: (accounts: Record<string, PublicKey>) => MethodBuilder;
  remainingAccounts: (accounts: { pubkey: PublicKey; isSigner: boolean; isWritable: boolean }[]) => MethodBuilder;
  rpc: () => Promise<string>;
  instruction: () => Promise<TransactionInstruction>;
};

type AnyProgram = Program & {
  account: {
    binder: { fetch: (address: PublicKey) => Promise<FetchedAccount> };
    tradeSession: { fetch: (address: PublicKey) => Promise<FetchedAccount> };
    tradeReceipt: { fetch: (address: PublicKey) => Promise<FetchedAccount> };
  };
  methods: Record<string, (...args: unknown[]) => MethodBuilder>;
};

function nonceBytes(nonce: bigint) {
  const bytes = new Uint8Array(8);
  let rest = nonce;
  for (let i = 0; i < 8; i += 1) {
    bytes[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return bytes;
}

const BINDER_SEED = new TextEncoder().encode("binder");
const SESSION_SEED = new TextEncoder().encode("session");
const RECEIPT_SEED = new TextEncoder().encode("receipt");

export function pdas(player: PublicKey, nonce: bigint) {
  const owner = player.toBytes();
  const [binder] = PublicKey.findProgramAddressSync([BINDER_SEED, owner], PROGRAM_ID);
  const [session] = PublicKey.findProgramAddressSync([SESSION_SEED, owner], PROGRAM_ID);
  const [receipt] = PublicKey.findProgramAddressSync(
    [RECEIPT_SEED, owner, nonceBytes(nonce)],
    PROGRAM_ID,
  );
  return { binder, session, receipt };
}

function providerFor(connection: Connection, payer: Keypair) {
  const wallet = {
    publicKey: payer.publicKey,
    signTransaction: async <T extends { partialSign: (signer: Keypair) => void }>(tx: T) => {
      tx.partialSign(payer);
      return tx;
    },
    signAllTransactions: async <T extends { partialSign: (signer: Keypair) => void }>(txs: T[]) => {
      txs.forEach((tx) => tx.partialSign(payer));
      return txs;
    },
  };
  return new AnchorProvider(connection, wallet as never, {
    commitment: "confirmed",
    skipPreflight: false,
  });
}

function programFor(connection: Connection, payer: Keypair): AnyProgram {
  return new Program(idl as never, providerFor(connection, payer)) as AnyProgram;
}

export function baseConnection() {
  return new Connection(BASE_RPC, "confirmed");
}

export async function fundBurner(pubkey: PublicKey) {
  const res = await fetch("/api/faucet", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pubkey: pubkey.toBase58() }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Faucet failed");
  return body as { signature?: string; balance: number; source: string };
}

export async function delegationStatus(account: PublicKey) {
  const res = await fetch(ROUTER_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getDelegationStatus",
      params: [account.toBase58()],
    }),
  });
  const body = await res.json();
  return body.result as { isDelegated: boolean; fqdn?: string };
}

async function waitDelegated(account: PublicKey, delegated: boolean, timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const status = await delegationStatus(account);
    if (Boolean(status?.isDelegated) === delegated) return status;
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  throw new Error("Timed out waiting for MagicBlock delegation status");
}

export async function readBinder(connection: Connection, payer: Keypair, binder: PublicKey) {
  const program = programFor(connection, payer);
  const account = await program.account.binder.fetch(binder);
  const cards: BinderCard[] = account.cards.map(
    (card: { occupied: boolean; catalogId: number; serial: number; rarity: number }, index: number) => ({
      index,
      occupied: card.occupied,
      catalogId: card.catalogId,
      serial: card.serial,
      rarity: card.rarity,
    }),
  );
  return { cards, nextSerial: account.nextSerial as number };
}

export async function readSession(connection: Connection, payer: Keypair, session: PublicKey) {
  const program = programFor(connection, payer);
  return program.account.tradeSession.fetch(session);
}

export async function readReceipt(connection: Connection, payer: Keypair, receipt: PublicKey) {
  const program = programFor(connection, payer);
  return program.account.tradeReceipt.fetch(receipt);
}

export async function bootstrapSession(
  payer: Keypair,
  onStep: (label: string) => void,
): Promise<{ erUrl: string; nonce: bigint; steps: ChainStep[] }> {
  const base = baseConnection();
  const program = programFor(base, payer);
  const steps: ChainStep[] = [];
  const player = payer.publicKey;

  onStep("Funding the burner on Solana devnet");
  await fundBurner(player);

  const { binder, session } = pdas(player, 0n);
  const binderInfo = await base.getAccountInfo(binder);
  const status = binderInfo ? await delegationStatus(binder) : { isDelegated: false };

  if (!binderInfo && !status.isDelegated) {
    onStep("Seeding the starter binder on Solana devnet");
    const sig = await program.methods.initializePlayer().accounts({ player }).rpc();
    steps.push({ label: "Initialize binder", signature: sig, explorer: explorerTx(sig) });
  }

  const liveStatus = await delegationStatus(binder);
  const sessionStatus = await delegationStatus(session);
  if (liveStatus.isDelegated && sessionStatus.isDelegated) {
    const erUrl = liveStatus.fqdn || ER_FALLBACK;
    const er = new Connection(erUrl, "confirmed");
    const sessionAccount = await readSession(er, payer, session);
    const nonce = BigInt(sessionAccount.tradeCount.toString());
    const receiptPda = pdas(player, nonce).receipt;
    const receiptStatus = await delegationStatus(receiptPda);
    if (!receiptStatus.isDelegated) {
      const receiptInfo = await base.getAccountInfo(receiptPda);
      if (!receiptInfo) {
        const sig = await program.methods.prepareReceipt().accounts({ player }).rpc();
        steps.push({ label: "Prepare receipt", signature: sig, explorer: explorerTx(sig) });
      }
      const remaining = [{ pubkey: ER_VALIDATOR, isSigner: false, isWritable: false }];
      const delReceipt = await program.methods
        .delegateReceipt(new BN(nonce.toString()))
        .accounts({ payer: player, receipt: receiptPda })
        .remainingAccounts(remaining)
        .rpc();
      steps.push({ label: "Delegate receipt", signature: delReceipt, explorer: explorerTx(delReceipt) });
      await waitDelegated(receiptPda, true);
    }
    return { erUrl, nonce, steps };
  }
  if (liveStatus.isDelegated !== sessionStatus.isDelegated) {
    throw new Error("Binder and session delegation are out of sync. Reload and try again.");
  }

  // Binder is on L1. Read trade count, clear a fulfilled tray, prepare the next receipt, delegate.
  const l1SessionInfo = await base.getAccountInfo(session);
  let nonce = 0n;
  if (l1SessionInfo) {
    const sessionAccount = await readSession(base, payer, session);
    nonce = BigInt(sessionAccount.tradeCount.toString());
    if (sessionAccount.status === 2) {
      onStep("Clearing the previous tray");
      try {
        await program.methods.clearTray().accounts({ player }).rpc();
      } catch {
        // Tray may already be idle.
      }
    }
  }

  const receiptPda = pdas(player, nonce).receipt;
  const receiptInfo = await base.getAccountInfo(receiptPda);
  if (!receiptInfo) {
    onStep("Preparing the receipt account");
    const sig = await program.methods.prepareReceipt().accounts({ player }).rpc();
    steps.push({ label: "Prepare receipt", signature: sig, explorer: explorerTx(sig) });
  }

  const remaining = [{ pubkey: ER_VALIDATOR, isSigner: false, isWritable: false }];
  onStep("Delegating binder, session, and receipt to MagicBlock");
  const delBinder = await program.methods
    .delegateBinder()
    .accounts({ payer: player, binder })
    .remainingAccounts(remaining)
    .rpc();
  steps.push({ label: "Delegate binder", signature: delBinder, explorer: explorerTx(delBinder) });

  const delSession = await program.methods
    .delegateSession()
    .accounts({ payer: player, session })
    .remainingAccounts(remaining)
    .rpc();
  steps.push({ label: "Delegate session", signature: delSession, explorer: explorerTx(delSession) });

  const delReceipt = await program.methods
    .delegateReceipt(new BN(nonce.toString()))
    .accounts({ payer: player, receipt: receiptPda })
    .remainingAccounts(remaining)
    .rpc();
  steps.push({ label: "Delegate receipt", signature: delReceipt, explorer: explorerTx(delReceipt) });

  const delegated = await waitDelegated(binder, true);
  return { erUrl: delegated.fqdn || ER_FALLBACK, nonce, steps };
}

export async function slotCard(payer: Keypair, erUrl: string, index: number) {
  const er = new Connection(erUrl, "confirmed");
  const program = programFor(er, payer);
  return program.methods.slotCard(index).accounts({ player: payer.publicKey }).rpc();
}

export async function unslotCard(payer: Keypair, erUrl: string, trayIndex: number) {
  const er = new Connection(erUrl, "confirmed");
  const program = programFor(er, payer);
  return program.methods.unslotCard(trayIndex).accounts({ player: payer.publicKey }).rpc();
}

export async function clearTray(payer: Keypair, erUrl: string) {
  const er = new Connection(erUrl, "confirmed");
  const program = programFor(er, payer);
  return program.methods.clearTray().accounts({ player: payer.publicKey }).rpc();
}

export async function confirmTradeup(payer: Keypair, erUrl: string, nonce: bigint) {
  const er = new Connection(erUrl, "confirmed");
  const program = programFor(er, payer);
  const seed = Array.from(crypto.getRandomValues(new Uint8Array(32)));
  const { receipt } = pdas(payer.publicKey, nonce);
  const signature = await program.methods
    .confirmTradeup(seed)
    .accounts({
      player: payer.publicKey,
      priceFeed: SOL_USD_FEED,
      oracleQueue: EPHEMERAL_QUEUE,
    })
    .rpc();

  const started = Date.now();
  let receiptAccount: FetchedAccount | null = null;
  while (Date.now() - started < 90_000) {
    try {
      const fetched = await program.account.tradeReceipt.fetch(receipt);
      if (fetched.outputCardId && Number(fetched.outputCardId) > 0) {
        receiptAccount = fetched;
        break;
      }
    } catch {
      // VRF has not written the receipt yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  if (!receiptAccount) throw new Error("MagicBlock VRF did not fulfill within 90 seconds");

  const recent = await er.getSignaturesForAddress(PROGRAM_ID, { limit: 12 });
  const callback = recent.find((row) => row.signature !== signature && !row.err)?.signature ?? "";

  return { signature, callback, receipt: receiptAccount };
}

export async function commitAndUndelegate(payer: Keypair, erUrl: string, nonce: bigint) {
  const er = new Connection(erUrl, "confirmed");
  const program = programFor(er, payer);
  const { binder, receipt } = pdas(payer.publicKey, nonce);
  const erSignature = await program.methods
    .commitAndUndelegate(new BN(nonce.toString()))
    .accounts({ payer: payer.publicKey, receipt })
    .rpc();
  let baseCommit = "";
  try {
    baseCommit = await GetCommitmentSignature(erSignature, er as never);
  } catch {
    baseCommit = "";
  }
  await waitDelegated(binder, false, 90_000);
  return { erSignature, baseCommit };
}

async function rejectionText(connection: Connection, error: unknown) {
  const err = error as {
    message?: string;
    logs?: string[];
    getLogs?: (connection: Connection) => Promise<string[]>;
  };
  let logs = err.logs ?? [];
  if ((!logs || logs.length === 0) && typeof err.getLogs === "function") {
    try {
      logs = await err.getLogs(connection);
    } catch {
      logs = [];
    }
  }
  const anchor = logs.find((line) => line.includes("Error Code:") || line.includes("Error Message:"));
  if (anchor) return anchor;
  if (logs.length > 0) return logs.slice(-4).join(" ");
  return err.message || String(error);
}

export async function attemptDuplicateSlot(payer: Keypair, erUrl: string) {
  const { session } = pdas(payer.publicKey, 0n);
  const sessionStatus = await delegationStatus(session);
  if (!sessionStatus.isDelegated) {
    throw new Error("Session is not delegated, so the duplicate-slot check cannot run on the ER");
  }
  const target = sessionStatus.fqdn || erUrl;
  const live = new Connection(target, "confirmed");
  const liveProgram = programFor(live, payer);
  try {
    await liveProgram.methods.clearTray().accounts({ player: payer.publicKey }).rpc();
  } catch {
    // Tray may already be empty.
  }
  try {
    await liveProgram.methods.slotCard(0).accounts({ player: payer.publicKey }).rpc();
    await liveProgram.methods.slotCard(0).accounts({ player: payer.publicKey }).rpc();
    throw new Error("Duplicate slot unexpectedly succeeded");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("unexpectedly succeeded")) throw error;
    return rejectionText(live, error);
  } finally {
    try {
      await liveProgram.methods.clearTray().accounts({ player: payer.publicKey }).rpc();
    } catch {
      // Leave the tray as-is if the session is busy.
    }
  }
}

export async function attemptVrfSpoof(payer: Keypair, nonce: bigint, rpcUrl = BASE_RPC) {
  const base = new Connection(rpcUrl, "confirmed");
  const program = programFor(base, payer);
  const spoof = Keypair.generate();
  const { binder, session, receipt } = pdas(payer.publicKey, nonce);
  const ix = await program.methods
    .callbackTradeup(Array.from({ length: 32 }, () => 7), new BN(nonce.toString()))
    .accounts({
      vrfProgramIdentity: spoof.publicKey,
      player: payer.publicKey,
      binder,
      session,
      receipt,
    })
    .instruction();
  const tx = new Transaction().add(ix as TransactionInstruction);
  try {
    await base.sendTransaction(tx, [payer, spoof], { skipPreflight: false });
    throw new Error("Spoofed VRF callback unexpectedly succeeded");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("unexpectedly succeeded")) throw error;
    const detail = await rejectionText(base, error);
    if (detail.includes("0x7dc") || detail.includes("2012") || detail.includes("ConstraintAddress")) {
      return `ConstraintAddress 2012: VRF callback signer is not the MagicBlock identity PDA. ${detail}`;
    }
    return detail;
  }
}
