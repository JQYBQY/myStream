import { createRootRoute, HeadContent, Scripts } from "@tanstack/react-router";
import "@fontsource/inter";
import Layout from "@/components/Layout";
import { type Footer, findFooter, hasPage } from "@/lib/cms";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";
import plausibleJs from "../../scripts/plausible/plausible.js?url";
import appCss from "../styles/globals.css?url";

const SITE_URL = "https://unom.io";

export const Route = createRootRoute({
	// Footer is global; fetch once at the root so every route inherits it.
	// `hasTerms` shows the terms link once that page exists. A CMS hiccup
	// leaves both empty so the rest of the page still renders.
	loader: async (): Promise<{ footer: Footer | null; hasTerms: boolean }> => {
		const [footer, hasTerms] = await Promise.all([
			findFooter().catch(() => null),
			hasPage("legal/terms").catch(() => false),
		]);
		return { footer, hasTerms };
	},
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ name: "description", content: m.site_description() },
			{ title: m.home_title() },
			{ property: "og:title", content: m.home_title() },
			{ property: "og:description", content: m.site_description() },
			{ property: "og:url", content: SITE_URL },
			{ property: "og:type", content: "website" },
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
		],
		scripts: [
			// Plausible, served from this origin without its localStorage read (scripts/plausible).
			{ async: true, src: plausibleJs },
			{
				children:
					"window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init()",
			},
		],
	}),
	shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
	return (
		<html lang={getLocale()} suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				<Layout>{children}</Layout>
				<Scripts />
			</body>
		</html>
	);
}
