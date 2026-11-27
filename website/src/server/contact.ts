// The contact form's server side: settings, spam checks and the one mail it sends.
// Nothing is stored. Without all three required variables the form stays off.
import { createTransport } from "nodemailer";

const env = (name: string) => process.env[name]?.trim() || undefined;

export const config = {
	smtpUrl: env("CONTACT_SMTP_URL"),
	siteKey: env("CONTACT_TURNSTILE_SITE_KEY"),
	secretKey: env("CONTACT_TURNSTILE_SECRET_KEY"),
	to: env("CONTACT_TO") ?? "enrico.buehler@unom.io",
	mailFrom: env("CONTACT_MAIL_FROM") ?? "no-reply@unom.io",
};

const REQUIRED = {
	CONTACT_SMTP_URL: config.smtpUrl,
	CONTACT_TURNSTILE_SITE_KEY: config.siteKey,
	CONTACT_TURNSTILE_SECRET_KEY: config.secretKey,
};

// Names only: the values are secrets.
export const missing = Object.entries(REQUIRED)
	.filter(([, value]) => !value)
	.map(([name]) => name);

export function logStartup() {
	console.log(
		missing.length
			? `contact form off, missing ${missing.join(", ")}`
			: "contact form on",
	);
}

const PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;
const hits = new Map<string, number[]>();

// In memory and per process: a restart clears it, which one container can live with.
function allow(ip: string, now: number) {
	const recent = (hits.get(ip) ?? []).filter((at) => now - at < HOUR_MS);
	const ok = recent.length < PER_HOUR;
	if (ok) recent.push(now);
	hits.set(ip, recent);
	if (hits.size > 1000) {
		for (const [key, times] of hits) {
			if (now - (times.at(-1) ?? 0) >= HOUR_MS) hits.delete(key);
		}
	}
	return ok;
}

async function human(proof: string, ip: string | undefined, secret: string) {
	const body = new URLSearchParams({ secret, response: proof });
	if (ip) body.set("remoteip", ip);
	const res = await fetch(
		"https://challenges.cloudflare.com/turnstile/v0/siteverify",
		{ method: "POST", body, signal: AbortSignal.timeout(10_000) },
	);
	if (!res.ok) throw new Error(`turnstile siteverify: ${res.status}`);
	const verdict: { success?: boolean } = await res.json();
	return verdict.success === true;
}

let transport: ReturnType<typeof createTransport> | undefined;

export type Input = {
	name: string;
	email: string;
	message: string;
	homepage: string; // the honeypot: people never see it
	proof: string;
};

export type Result = "sent" | "rejected" | "limit" | "unavailable";

export async function submit(
	input: Input,
	ip: string | undefined,
): Promise<Result> {
	const { smtpUrl, siteKey, secretKey } = config;
	if (!smtpUrl || !siteKey || !secretKey) return "unavailable";
	// A bot that fills the hidden field is told it worked.
	if (input.homepage) return "sent";
	if (!allow(ip ?? "unknown", Date.now())) return "limit";
	if (!(await human(input.proof, ip, secretKey))) return "rejected";

	const glimpse = (input.message || input.name).replace(/\s+/g, " ");
	transport ??= createTransport(smtpUrl);
	try {
		await transport.sendMail({
			from: `unom.io <${config.mailFrom}>`,
			to: config.to,
			replyTo: input.email,
			subject: `Kontakt über unom.io: ${Array.from(glimpse).slice(0, 60).join("")}`,
			text: `Name: ${input.name || "-"}\nE-Mail: ${input.email}\n\n${input.message}\n`,
		});
	} catch (error) {
		console.error("contact mail did not send:", (error as Error).message);
		throw error;
	}
	return "sent";
}
