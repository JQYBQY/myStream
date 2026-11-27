// What the contact form calls. The mail and the spam checks run on the server only.
import { createServerFn } from "@tanstack/react-start";
import { getRequestIP, setResponseStatus } from "@tanstack/react-start/server";
import { z } from "zod";

export const MESSAGE_MAX = 5000;

// The Turnstile site key when the form is on, else null.
export const contactSetup = createServerFn({ method: "GET" }).handler(
	async () => {
		const { config, missing } = await import("@/server/contact");
		return { siteKey: missing.length ? null : (config.siteKey ?? null) };
	},
);

export const sendContact = createServerFn({ method: "POST" })
	.inputValidator(
		z.object({
			name: z.string().trim().max(100),
			email: z.email().max(254),
			message: z.string().trim().min(1).max(MESSAGE_MAX),
			homepage: z.string().max(500),
			proof: z.string().max(4096),
		}),
	)
	.handler(async ({ data }) => {
		const { submit } = await import("@/server/contact");
		const result = await submit(data, getRequestIP({ xForwardedFor: true }));
		if (result === "unavailable") setResponseStatus(503);
		return result;
	});
