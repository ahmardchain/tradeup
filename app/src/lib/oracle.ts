import { SOL_USD_FEED } from "./constants";

export type OracleTick = {
  priceE8: bigint;
  priceUsd: number;
  publishTime: number;
  postedSlot: number;
  source: string;
};

export function decodeSolUsd(data: Uint8Array, source: string): OracleTick {
  if (data.length < 133) throw new Error("Price feed account is too short");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const price = view.getBigInt64(73, true);
  const publishTime = Number(view.getBigInt64(93, true));
  const postedSlot = Number(view.getBigUint64(125, true));
  if (price <= 0n) throw new Error("Oracle price is not positive");
  return {
    priceE8: price,
    priceUsd: Number(price) / 1e8,
    publishTime,
    postedSlot,
    source,
  };
}

export async function fetchErOracle(erUrl: string): Promise<OracleTick> {
  const res = await fetch(erUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getAccountInfo",
      params: [SOL_USD_FEED.toBase58(), { encoding: "base64" }],
    }),
  });
  const body = await res.json();
  const encoded = body?.result?.value?.data?.[0];
  if (!encoded) throw new Error("ER oracle account missing");
  const raw = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  return decodeSolUsd(raw, erUrl);
}
