"use client";

import { Buffer } from "buffer";

const existing = (globalThis as { Buffer?: { alloc?: unknown } }).Buffer;
if (!existing || typeof existing.alloc !== "function") {
  (globalThis as { Buffer?: typeof Buffer }).Buffer = Buffer;
}

export function BufferPolyfill() {
  return null;
}
