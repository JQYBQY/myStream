import { paraglideVitePlugin } from "@inlang/paraglide-js";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
	resolve: {
		tsconfigPaths: true,
		dedupe: ["react", "react-dom"],
	},
	plugins: [
		paraglideVitePlugin({
			project: "./project.inlang",
			outdir: "./src/paraglide",
			// The URL prefix decides (so /en/* loads English). No "cookie" or
			// "localStorage" here: the URL already carries the language, and
			// storing it on the device would need consent (§ 25 TDDDG).
			strategy: ["url", "preferredLanguage", "baseLocale"],
			// German lives at /:path (unprefixed), English under /en/:path.
			urlPatterns: [
				{
					pattern: "/:path(.*)?",
					localized: [
						["en", "/en/:path(.*)?"],
						["de", "/:path(.*)?"],
					],
				},
			],
		}),
		tailwindcss(),
		tanstackStart(),
		nitro({ preset: "bun", plugins: ["./src/server/startup.ts"] }),
		viteReact(),
	],
});
