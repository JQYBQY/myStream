/**
 * Shared signing-key helpers.
 *
 * The index carries one signature per algorithm: ed25519 in `index.json.sig`,
 * ML-DSA-65 in `index.json.mldsa65.sig`. A host that pins both needs both.
 *
 * The host pins public keys in the exact string form `<algorithm>:<base64>`,
 * where the base64 payload is the RAW public key -- NOT a DER/SPKI blob and NOT
 * a PEM. node:crypto only exports SPKI, so we slice the raw key out of it (and
 * splice it back in on the way in). The SPKI of either algorithm is a fixed
 * prefix followed by the raw key:
 *   ed25519   30 2a 30 05 06 03 2b 65 70 03 21 00 || <32 bytes>
 *   mldsa65   30 82 07 b2 30 0b 06 09 60 86 48 01 65 03 04 03 12 03 82 07 a1 00
 *             || <1952 bytes>
 */
import { createPublicKey, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";

export type Alg = "ed25519" | "mldsa65";

interface AlgInfo {
  /** The name node:crypto knows the algorithm by. */
  node: string;
  /** Fixed DER prefix of a SubjectPublicKeyInfo; the raw key follows it. */
  spkiPrefix: Buffer;
  keyBytes: number;
  sigBytes: number;
  /** Appended to the index path, it names the signature file. */
  sigSuffix: string;
}

export const ALGS: Record<Alg, AlgInfo> = {
  ed25519: {
    node: "ed25519",
    spkiPrefix: Buffer.from("302a300506032b6570032100", "hex"),
    keyBytes: 32,
    sigBytes: 64,
    sigSuffix: ".sig",
  },
  mldsa65: {
    node: "ml-dsa-65",
    spkiPrefix: Buffer.from("308207b2300b0609608648016503040312038207a100", "hex"),
    keyBytes: 1952,
    sigBytes: 3309,
    sigSuffix: ".mldsa65.sig",
  },
};

/** The algorithm of a node key, or undefined when the index is not signed with it. */
export function algOf(key: KeyObject): Alg | undefined {
  return (Object.keys(ALGS) as Alg[]).find(
    (alg) => ALGS[alg].node === key.asymmetricKeyType,
  );
}

/**
 * The public keys compiled into the Punktfunk host, one per algorithm. The
 * ML-DSA-65 key is too long for a line, so it lives in a file the host repo
 * holds a copy of. `verify` defaults to these, so a signed index can be
 * checked with no arguments.
 */
export const DEFAULT_PUBLIC_KEYS: string[] = [
  "ed25519:V7KKMg8sq2A2TW7D/GFWaM0ruAvigpld9r93JdWcQHw=",
  readFileSync(new URL("./official-mldsa65.pub", import.meta.url), "utf8").trim(),
];

/** Encode a node KeyObject public key as the host's `<algorithm>:<base64>` form. */
export function encodePublicKey(key: KeyObject): string {
  const alg = algOf(key);
  if (!alg) {
    throw new Error(`a ${key.asymmetricKeyType ?? "unknown"} key does not sign the index`);
  }
  const { spkiPrefix, keyBytes } = ALGS[alg];
  const spki = key.export({ type: "spki", format: "der" });
  if (
    spki.length !== spkiPrefix.length + keyBytes ||
    !spki.subarray(0, spkiPrefix.length).equals(spkiPrefix)
  ) {
    throw new Error(`not an ${alg} public key (unexpected SPKI: ${spki.length} bytes)`);
  }
  return `${alg}:${spki.subarray(spkiPrefix.length).toString("base64")}`;
}

/** Parse the host's `<algorithm>:<base64>` form into its algorithm and a usable KeyObject. */
export function decodePublicKey(text: string): { alg: Alg; key: KeyObject } {
  const trimmed = text.trim();
  const colon = trimmed.indexOf(":");
  const alg = trimmed.slice(0, colon) as Alg;
  if (colon < 0 || !Object.hasOwn(ALGS, alg)) {
    throw new Error('public key must start with "ed25519:" or "mldsa65:"');
  }
  const { spkiPrefix, keyBytes } = ALGS[alg];
  const b64 = trimmed.slice(colon + 1);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
    throw new Error("public key payload must be base64");
  }
  const raw = Buffer.from(b64, "base64");
  if (raw.length !== keyBytes) {
    throw new Error(`${alg} public key must be ${keyBytes} raw bytes, got ${raw.length}`);
  }
  const key = createPublicKey({
    key: Buffer.concat([spkiPrefix, raw]),
    format: "der",
    type: "spki",
  });
  return { alg, key };
}
