// Fetches the site's Plausible script into upstream.js, byte for byte, and writes it to
// plausible.js without its one read of localStorage.plausible_ignore. Exits non-zero when that
// read is not there exactly once or any other storage access is left, so a refresh after a
// Plausible upgrade cannot quietly bring a device read back.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const SOURCE = "https://analytics.unom.io/js/pa-uggaN2_4A7M2qevKgcnE0.js";
const READ =
	/try\{if\("true"===window\.localStorage\.plausible_ignore\)return \w+\(\w+,\w+,"localStorage flag"\)\}catch\(\w+\)\{\}/g;

const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`fetch ${SOURCE}: HTTP ${res.status}`);
const upstream = Buffer.from(await res.arrayBuffer());
const text = upstream.toString("utf8");

const found = text.match(READ)?.length ?? 0;
if (found !== 1) throw new Error(`plausible_ignore read found ${found} times, expected 1`);
const body = text.replace(READ, "");
const left = body.match(/localStorage|sessionStorage|indexedDB|cookie/);
if (left) throw new Error(`storage access left in the copy: ${left[0]}`);

const sha = createHash("sha256").update(upstream).digest("hex");
const day = new Date().toISOString().slice(0, 10);
const dir = new URL(".", import.meta.url);
writeFileSync(new URL("upstream.js", dir), upstream);
writeFileSync(
	new URL("plausible.js", dir),
	`/* ${SOURCE}, fetched ${day}, sha256 ${sha}, without its localStorage read. Refresh: bun scripts/plausible/refresh.ts */\n${body}`,
);
console.log(`plausible.js written from ${SOURCE} (sha256 ${sha})`);
