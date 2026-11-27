import { Link } from "@tanstack/react-router";
import { Button } from "@unom/ui/button";
import { InputText } from "@unom/ui/form/input-text";
import { Textarea } from "@unom/ui/form/textarea";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { MESSAGE_MAX, sendContact } from "@/lib/contact";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

const TURNSTILE =
	"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type Turnstile = {
	render(
		into: HTMLElement,
		options: {
			sitekey: string;
			theme: "dark";
			language: string;
			callback(proof: string): void;
			"expired-callback"(): void;
		},
	): string;
	reset(widget: string): void;
	remove(widget: string): void;
};

declare global {
	interface Window {
		turnstile?: Turnstile;
	}
}

type Problem = "failed" | "rejected" | "limit";

const PROBLEMS: Record<Problem, () => string> = {
	failed: m.contact_error_failed,
	rejected: m.contact_error_rejected,
	limit: m.contact_error_limit,
};

// Cloudflare's check loads when the visitor starts the form, so a visitor who only
// reads the page never reaches Cloudflare.
export default function ContactForm({ siteKey }: { siteKey: string }) {
	const box = useRef<HTMLDivElement>(null);
	const widget = useRef<string | null>(null);
	const [started, setStarted] = useState(false);
	const [proof, setProof] = useState("");
	const [sending, setSending] = useState(false);
	const [sent, setSent] = useState(false);
	const [problem, setProblem] = useState<Problem | null>(null);

	useEffect(() => {
		if (!started) return;
		const render = () => {
			if (!box.current || !window.turnstile || widget.current) return;
			widget.current = window.turnstile.render(box.current, {
				sitekey: siteKey,
				theme: "dark",
				language: getLocale(),
				callback: setProof,
				"expired-callback": () => setProof(""),
			});
		};
		if (window.turnstile) render();
		else {
			const script = document.createElement("script");
			script.src = TURNSTILE;
			script.async = true;
			script.onload = render;
			script.onerror = () => setProblem("failed");
			document.head.append(script);
		}
		return () => {
			if (widget.current) window.turnstile?.remove(widget.current);
			widget.current = null;
		};
	}, [started, siteKey]);

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = new FormData(event.currentTarget);
		setSending(true);
		setProblem(null);
		try {
			const result = await sendContact({
				data: {
					name: String(form.get("name")),
					email: String(form.get("email")),
					message: String(form.get("message")),
					homepage: String(form.get("homepage")),
					proof,
				},
			});
			if (result === "sent") {
				setSent(true);
				return;
			}
			setProblem(result === "unavailable" ? "failed" : result);
		} catch {
			setProblem("failed");
		} finally {
			setSending(false);
		}
		// A proof works once, so a retry needs a new one.
		setProof("");
		if (widget.current) window.turnstile?.reset(widget.current);
	}

	if (sent) {
		return (
			<p role="status" className="mt-6">
				{m.contact_sent()}
			</p>
		);
	}

	return (
		<form
			className="mt-6 flex max-w-xl flex-col gap-5"
			onSubmit={submit}
			onFocusCapture={() => setStarted(true)}
		>
			<label
				htmlFor="contact-name"
				className="flex flex-col gap-2 text-secondary"
			>
				{m.contact_name()}
				<InputText
					id="contact-name"
					name="name"
					autoComplete="name"
					maxLength={100}
					className="text-main"
				/>
			</label>
			<label
				htmlFor="contact-email"
				className="flex flex-col gap-2 text-secondary"
			>
				{m.contact_email()}
				<InputText
					id="contact-email"
					name="email"
					type="email"
					required
					autoComplete="email"
					maxLength={254}
					className="text-main"
				/>
			</label>
			<label
				htmlFor="contact-message"
				className="flex flex-col gap-2 text-secondary"
			>
				{m.contact_message()}
				<Textarea
					id="contact-message"
					name="message"
					rows={8}
					required
					maxLength={MESSAGE_MAX}
					className="text-main"
				/>
			</label>
			{/* The honeypot: out of sight and out of the tab order. */}
			<div aria-hidden className="absolute -left-[9999px]">
				<input name="homepage" tabIndex={-1} autoComplete="off" />
			</div>
			<div ref={box} />
			{problem && (
				<p role="alert" className="text-error">
					{PROBLEMS[problem]()}
				</p>
			)}
			<div>
				<Button type="submit" size="input" disabled={sending || !proof}>
					{sending ? m.contact_sending() : m.contact_submit()}
				</Button>
			</div>
			<p className="text-sm">
				{m.contact_privacy()}{" "}
				<Link to="/legal/privacy" hash="contact">
					{m.contact_privacy_link()}
				</Link>
				.
			</p>
		</form>
	);
}
