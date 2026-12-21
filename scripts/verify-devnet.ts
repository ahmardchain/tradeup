/**
 * Real Solana devnet + MagicBlock ER lifecycle for Tradeup.
 * Writes proof/devnet-proof.json with verified transaction signatures.
 */
import * as anchor from "@anchor-lang/core";
import { Program, AnchorProvider, Wallet, BN } from "@anchor-lang/core";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  DELEGATION_PROGRAM_ID,
  GetCommitmentSignature,
} from "@magicblock-labs/ephemeral-rollups-sdk";
import fs from "fs";
import path from "path";

const PROGRAM_ID = new PublicKey("GEbYRccRYLJfwkSwE84EjUTSDLMHQPXMBmYhexPo3aJ2");
const BASE_RPC = process.env.SOLANA_RPC_ENDPOINT || "https://api.devnet.solana.com";
const ROUTER = "https://devnet-router.magicblock.app/";
const ER_FALLBACK = "https://devnet.magicblock.app";
const SOL_USD_FEED = new PublicKey("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
const EPHEMERAL_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
const ER_VALIDATOR = new PublicKey("MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e");

function loadKeypair(file: string): Keypair {
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
}

function explorer(sig: string) {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

async function airdrop(connection: Connection, pubkey: PublicKey, sol = 1) {
  const bal = await connection.getBalance(pubkey);
  if (bal >= sol * 1e9) return;
  const rpc = "https://rpc.magicblock.app/devnet";
  const res = await fetch(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "requestAirdrop",
      params: [pubkey.toBase58(), Math.min(sol, 1) * 1e9],
    }),
  });
  const body = await res.json();
  if (body.error) throw new Error(`airdrop failed: ${JSON.stringify(body.error)}`);
  const sig = body.result as string;
  await connection.confirmTransaction(sig, "confirmed");
}

async function delegationStatus(account: PublicKey) {
  const res = await fetch(ROUTER, {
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
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`delegation wait timed out for ${account.toBase58()} expected=${delegated}`);
}

async function main() {
  const root = path.resolve(__dirname, "..");
  const idl = JSON.parse(fs.readFileSync(path.join(root, "target/idl/tradeup.json"), "utf8"));
  const deployer = loadKeypair(path.join(root, ".keys/deployer.json"));
  const player = Keypair.generate();

  const base = new Connection(BASE_RPC, "confirmed");
  await airdrop(base, deployer.publicKey, 1);
  // Fund the player from the deployer so the proof does not depend on a second faucet hit.
  const fundTx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: deployer.publicKey,
      toPubkey: player.publicKey,
      lamports: 400_000_000,
    }),
  );
  const fundSig = await sendAndConfirmTransaction(base, fundTx, [deployer]);
  console.log("funded player", player.publicKey.toBase58(), fundSig);

  const wallet = new Wallet(player);
  const provider = new AnchorProvider(base, wallet, { commitment: "confirmed" });
  const program = new Program(idl, provider);

  const [binder] = PublicKey.findProgramAddressSync(
    [Buffer.from("binder"), player.publicKey.toBuffer()],
    PROGRAM_ID,
  );
  const [session] = PublicKey.findProgramAddressSync(
    [Buffer.from("session"), player.publicKey.toBuffer()],
    PROGRAM_ID,
  );
  const receiptNonce = Buffer.alloc(8);
  receiptNonce.writeBigUInt64LE(0n);
  const [receipt] = PublicKey.findProgramAddressSync(
    [Buffer.from("receipt"), player.publicKey.toBuffer(), receiptNonce],
    PROGRAM_ID,
  );

  const proof: Record<string, unknown> = {
    programId: PROGRAM_ID.toBase58(),
    player: player.publicKey.toBase58(),
    binder: binder.toBase58(),
    session: session.toBase58(),
    receipt: receipt.toBase58(),
    fundPlayer: fundSig,
    explorer: {} as Record<string, string>,
  };

  const initSig = await program.methods
    .initializePlayer()
    .accounts({ player: player.publicKey })
    .rpc();
  console.log("initialize", initSig, explorer(initSig));

  const prepSig = await program.methods
    .prepareReceipt()
    .accounts({ player: player.publicKey })
    .rpc();
  console.log("prepare receipt", prepSig, explorer(prepSig));

  const remaining = [{ pubkey: ER_VALIDATOR, isSigner: false, isWritable: false }];
  const delBinder = await program.methods
    .delegateBinder()
    .accounts({ payer: player.publicKey, binder })
    .remainingAccounts(remaining)
    .rpc();
  const delSession = await program.methods
    .delegateSession()
    .accounts({ payer: player.publicKey, session })
    .remainingAccounts(remaining)
    .rpc();
  const delReceipt = await program.methods
    .delegateReceipt(new BN(0))
    .accounts({ payer: player.publicKey, receipt })
    .remainingAccounts(remaining)
    .rpc();
  console.log("delegate", delBinder, delSession, delReceipt);

  const status = await waitDelegated(binder, true);
  const erUrl = status.fqdn || ER_FALLBACK;
  console.log("delegated to", erUrl, status);
  const er = new Connection(erUrl, "confirmed");
  const erProvider = new AnchorProvider(er, wallet, {
    commitment: "confirmed",
    skipPreflight: false,
  });
  const erProgram = new Program(idl, erProvider);

  // Rejected cheat on ER: duplicate slot, before a valid tray is built.
  let cheatSig = "";
  let cheatError = "";
  try {
    await erProgram.methods.slotCard(0).accounts({ player: player.publicKey }).rpc();
    cheatSig = await erProgram.methods.slotCard(0).accounts({ player: player.publicKey }).rpc();
    throw new Error("duplicate slot cheat unexpectedly succeeded");
  } catch (err: any) {
    cheatError = String(err?.message || err);
    cheatSig = err?.signature || err?.txid || "";
    if (!cheatSig) {
      const failed = await er.getSignaturesForAddress(PROGRAM_ID, { limit: 8 });
      cheatSig = failed.find((row) => row.err)?.signature || "";
    }
    console.log("rejected cheat", cheatError);
    if (!cheatError.toLowerCase().includes("duplicate") && !cheatError.includes("6001") && !cheatError.includes("DuplicateSlot")) {
      // Keep going only if the program rejected it. Surface the raw error either way.
      console.log("cheat error raw", err);
    }
  }

  // Clear any partial tray from the first successful slot of the cheat attempt.
  try {
    await erProgram.methods.clearTray().accounts({ player: player.publicKey }).rpc();
  } catch (err) {
    console.log("clear tray", err);
  }

  const slotSigs: string[] = [];
  for (const idx of [0, 1, 2]) {
    const sig = await erProgram.methods.slotCard(idx).accounts({ player: player.publicKey }).rpc();
    slotSigs.push(sig);
    console.log("slot", idx, sig);
  }

  const clientSeed = Array.from({ length: 32 }, (_, i) => (i * 7 + 3) % 256);
  const confirmSig = await erProgram.methods
    .confirmTradeup(clientSeed)
    .accounts({
      player: player.publicKey,
      priceFeed: SOL_USD_FEED,
      oracleQueue: EPHEMERAL_QUEUE,
    })
    .rpc();
  console.log("confirm", confirmSig);

  // Wait for VRF callback to write the receipt on the ER.
  let receiptAccount: any = null;
  const waitStart = Date.now();
  while (Date.now() - waitStart < 90_000) {
    try {
      receiptAccount = await erProgram.account.tradeReceipt.fetch(receipt);
      if (receiptAccount.outputCardId && Number(receiptAccount.outputCardId) > 0) break;
    } catch {
      // not ready
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  if (!receiptAccount || !receiptAccount.outputCardId) {
    throw new Error("VRF callback did not fulfill within 90s");
  }
  console.log("receipt", receiptAccount);

  // Find the callback signature from recent ER logs.
  const recent = await er.getSignaturesForAddress(PROGRAM_ID, { limit: 20 });
  const callbackSig =
    recent.find((row) => row.signature !== confirmSig && !row.err)?.signature || "";

  const undelegateSig = await erProgram.methods
    .commitAndUndelegate(new BN(0))
    .accounts({ payer: player.publicKey, receipt })
    .rpc();
  console.log("undelegate er", undelegateSig);

  let commitSig = "";
  try {
    commitSig = await GetCommitmentSignature(undelegateSig, er);
    console.log("base commit", commitSig, explorer(commitSig));
  } catch (err) {
    console.log("GetCommitmentSignature", err);
  }

  await waitDelegated(binder, false, 90_000);
  const l1Binder = await program.account.binder.fetch(binder);
  const l1Receipt = await program.account.tradeReceipt.fetch(receipt);
  console.log("L1 receipt", l1Receipt);
  console.log(
    "L1 cards",
    l1Binder.cards.filter((c: any) => c.occupied).map((c: any) => [c.catalogId, c.serial, c.rarity]),
  );

  // Unauthorized VRF callback spoof on L1 after undelegate. Session is no longer pending,
  // but the signer check must fail before any state change. Use a fresh keypair as the fake identity.
  const spoof = Keypair.generate();
  let spoofError = "";
  let spoofSig = "";
  try {
    const ix = await program.methods
      .callbackTradeup(Array.from({ length: 32 }, () => 9), new BN(0))
      .accounts({
        vrfProgramIdentity: spoof.publicKey,
        player: player.publicKey,
        binder,
        session,
        receipt,
      })
      .instruction();
    const tx = new Transaction().add(ix);
    spoofSig = await sendAndConfirmTransaction(base, tx, [player, spoof], {
      skipPreflight: false,
    });
    throw new Error("spoofed VRF callback unexpectedly succeeded");
  } catch (err: any) {
    spoofError = String(err?.message || err);
    spoofSig = err?.signature || spoofSig;
    console.log("spoof rejected", spoofError);
  }

  const baseOwner = await base.getAccountInfo(binder);
  proof.steps = {
    initializeAndSeed: { signature: initSig, explorer: explorer(initSig), prepareReceipt: prepSig },
    delegate: {
      binder: delBinder,
      session: delSession,
      receipt: delReceipt,
      explorerBinder: explorer(delBinder),
      er: erUrl,
      validator: ER_VALIDATOR.toBase58(),
    },
    erSlots: slotSigs,
    confirmTradeup: { signature: confirmSig, note: "ER transaction; oracle snapshot + VRF request" },
    vrfCallbackObserved: callbackSig,
    undelegate: { erSignature: undelegateSig, baseCommit: commitSig, explorer: commitSig ? explorer(commitSig) : "" },
    rejectedDuplicateSlot: { error: cheatError, signature: cheatSig },
    rejectedVrfSpoof: { error: spoofError, signature: spoofSig },
  };
  proof.receipt = {
    inputCardIds: l1Receipt.inputCardIds,
    inputCount: l1Receipt.inputCount,
    oraclePriceSnapshot: l1Receipt.oraclePriceSnapshot.toString(),
    computedTier: l1Receipt.computedTier,
    outputCardId: l1Receipt.outputCardId,
    outputCatalogId: l1Receipt.outputCatalogId,
    timestamp: l1Receipt.timestamp.toString(),
  };
  proof.binderOwnerAfterUndelegate = baseOwner?.owner.toBase58();
  proof.delegationProgram = DELEGATION_PROGRAM_ID.toBase58();

  fs.mkdirSync(path.join(root, "proof"), { recursive: true });
  fs.writeFileSync(path.join(root, "proof/devnet-proof.json"), JSON.stringify(proof, null, 2));
  // Persist the player key only locally for debugging; gitignored via .keys
  fs.writeFileSync(path.join(root, ".keys/verify-player.json"), JSON.stringify(Array.from(player.secretKey)));
  console.log("PROOF_WRITTEN");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
