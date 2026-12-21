import { NextResponse } from "next/server";

export const runtime = "nodejs";

const FEED = "ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu";
const ER = "https://devnet-eu.magicblock.app/";

export async function GET() {
  try {
    const res = await fetch(ER, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [FEED, { encoding: "base64" }],
      }),
      cache: "no-store",
    });
    const body = await res.json();
    const encoded = body?.result?.value?.data?.[0] as string | undefined;
    if (!encoded) {
      return NextResponse.json({ error: "oracle account missing" }, { status: 502 });
    }
    const data = Buffer.from(encoded, "base64");
    const price = data.readBigInt64LE(73);
    const publishTime = Number(data.readBigInt64LE(93));
    const postedSlot = Number(data.readBigUInt64LE(125));
    return NextResponse.json({
      priceE8: price.toString(),
      priceUsd: Number(price) / 1e8,
      publishTime,
      postedSlot,
      source: ER,
      feed: FEED,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "oracle read failed" },
      { status: 502 },
    );
  }
}
