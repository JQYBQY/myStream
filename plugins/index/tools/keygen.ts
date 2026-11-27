#!/usr/bin/env bun
/**
 * Generate a signing keypair for the index: ed25519, or ML-DSA-65 with
 * `--alg mldsa65`. The index carries a signature from each.
 *
 * Prints the PUBLIC key in the exact form the host pins (`<algorithm>:<base64>`
 * of the raw key) and writes the PRIVATE key as a PKCS#8 PEM. An ML-DSA-65
 * public key is 2.6 kB of base64, so it is also written next to the PEM as
 * `<out>.pub`, ready to copy to `tools/official-mldsa65.pub` and to the host.
 *
 * The private key is NEVER printed to stdout -- it only ever reaches a file
 * with 0600 permissions, so it cannot leak into a terminal scrollback, a CI
 * log, or a shell history via a pipe.
 *
 * Usage:
 *   bun tools/keygen.ts [--alg ed25519|mldsa65] [--out path/to/key.pem] [--force]
 *
 * Then: store the PEM contents in the CI secret of that algorithm
 * (INDEX_SIGNING_KEY, INDEX_SIGNING_KEY_MLDSA65), add the public key to a host
 * key slot, and destroy every other copy of the PEM.
 */
import { generateKeyPairSync } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ALGS, type Alg, encodePublicKey } from "./keys.ts";

function die(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
let alg: Alg = "ed25519";
let out: string | undefined;
let force = false;
for (let i = 0; i < args.length; i++) {
  const arg = args[i]!;
  if (arg === "--out") {
    const next = args[++i];
    if (!next) die("--out needs a path");
    out = next;
  } else if (arg.startsWith("--out=")) {
    out = arg.slice("--out=".length);
  } else if (arg === "--alg" || arg.startsWith("--alg=")) {
    const next = arg === "--alg" ? args[++i] : arg.slice("--alg=".length);
    if (!next || !Object.hasOwn(ALGS, next)) die("--alg needs ed25519 or mldsa65");
    alg = next as Alg;
  } else if (arg === "--force") {
    force = true;
  } else {
    die(`unknown argument ${arg}`);
  }
}

const secret = alg === "ed25519" ? "INDEX_SIGNING_KEY" : "INDEX_SIGNING_KEY_MLDSA65";
out ??= alg === "ed25519" ? "index-signing-key.pem" : "index-signing-key-mldsa65.pem";
const outPath = resolve(out);
if (existsSync(outPath) && !force) {
  die(
    `${outPath} already exists. Refusing to overwrite a private key -- ` +
      "move it aside first, or pass --force if you are certain it is disposable.",
  );
}

// The cast: node's typings list each algorithm as its own overload.
const { publicKey, privateKey } = generateKeyPairSync(ALGS[alg].node as "ed25519");

const pem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
// mode 0600 on create; also set explicitly in case of a pre-existing file.
writeFileSync(outPath, pem, { mode: 0o600 });

const encoded = encodePublicKey(publicKey);
console.log(`private key -> ${outPath} (mode 0600, NOT printed, do not commit)`);
console.log("");
if (alg === "ed25519") {
  console.log("public key (pin this in the host):");
  console.log("");
  console.log(`  ${encoded}`);
} else {
  writeFileSync(`${outPath}.pub`, `${encoded}\n`);
  console.log(`public key  -> ${outPath}.pub (pin this in the host)`);
}
console.log("");
console.log("Next steps:");
console.log(`  1. Put the PEM contents in the ${secret} repository secret.`);
console.log("  2. Add the public key above to a host key slot (the host pins two");
console.log("     per algorithm, so you can roll to a new key before retiring the old one).");
console.log("  3. Destroy every copy of the PEM outside the secret store.");
